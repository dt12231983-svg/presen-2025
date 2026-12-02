// ゲームの進行（ラウンド・じゃらし・猫・興奮度）。描画は ui.js
import { CONFIG } from './config.js';
import { evaluateMotion, createExcitement, updateExcitement, catSpeed } from './excitement.js';
import { createCat, updateCat } from './cat.js';
import { createScore, updateScore, finalizeRound } from './score.js';

/** 得意な動かし方を1〜2個抽選 */
export function pickFavorites(rng = Math.random, cfg = CONFIG) {
  const pool = [...cfg.availablePatterns];
  const count = rng() < cfg.round.twoFavoritesChance ? 2 : 1;
  const out = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

export function createGame(rng = Math.random) {
  const game = { rng, round: 0, time: 0, totalScore: 0, lastResult: null };
  startRound(game);
  return game;
}

export function startRound(game, cfg = CONFIG) {
  game.round++;
  game.phase = 'ready';
  game.phaseTime = 0;
  game.age = cfg.ages[cfg.defaultAge];
  game.cat = createCat(game.rng, cfg.cat);
  game.toy = { x: cfg.toy.startX, y: cfg.toy.startY, tx: cfg.toy.startX, ty: cfg.toy.startY, speed: cfg.toy.tapSpeed };
  game.samples = [];
  game.excitement = createExcitement(cfg.excitement);
  game.favorites = pickFavorites(game.rng, cfg);
  game.eval = null;
  game.score = createScore();
  game.lastResult = null;
  game.speed = game.cat.baseSpeed;
}

function moveToy(toy, dt, cfg) {
  const dx = toy.tx - toy.x;
  const dy = toy.ty - toy.y;
  const dist = Math.hypot(dx, dy);
  const step = toy.speed * dt;
  if (dist <= Math.max(step, cfg.toy.arriveEpsilon)) {
    toy.x = toy.tx;
    toy.y = toy.ty;
  } else {
    toy.x += (dx / dist) * step;
    toy.y += (dy / dist) * step;
  }
}

/**
 * 1フレーム進める。
 * input: { target: {x,y}|null, dragging: boolean, tapped: boolean }
 */
export function update(game, dt, input, cfg = CONFIG) {
  game.time += dt;
  game.phaseTime += dt;

  if (game.phase === 'caught') {
    if (input.tapped && game.phaseTime >= cfg.round.restartDelaySec) startRound(game, cfg);
    return;
  }

  const toy = game.toy;
  if (input.target) {
    toy.tx = input.target.x;
    toy.ty = input.target.y;
    toy.speed = input.dragging ? cfg.toy.dragSpeed : cfg.toy.tapSpeed;
  }
  moveToy(toy, dt, cfg);

  game.samples.push({ t: game.time, x: toy.x, y: toy.y });
  const cutoff = game.time - cfg.motion.historySec;
  while (game.samples.length && game.samples[0].t < cutoff) game.samples.shift();

  if (game.phase === 'ready') {
    if (game.phaseTime >= cfg.round.readySec) {
      game.phase = 'play';
      game.phaseTime = 0;
    }
    return;
  }

  game.eval = evaluateMotion(game.samples, game.time, game.favorites, cfg);
  game.excitement = updateExcitement(
    game.excitement,
    {
      moving: game.eval.moving,
      match: game.eval.match,
      dominant: game.eval.dominant,
      favoriteToy: false, // おもちゃの抽選はステップ5
      ageMul: game.age.excitementMul,
      nearObstacle: false, // 障害物はステップ4
    },
    dt,
    cfg.excitement,
  );
  game.speed = catSpeed(game.cat.baseSpeed, game.excitement.value, cfg.excitement);
  game.score = updateScore(
    game.score,
    {
      excitement: game.excitement.value,
      matched: game.eval.moving && game.eval.match >= cfg.excitement.matchThreshold,
      placeMul: 1, // 場所倍率はステップ4
      favoriteToy: false, // おもちゃの抽選はステップ5
      basePointCap: game.age.basePointCap,
    },
    dt,
    cfg.score,
  );

  if (updateCat(game.cat, toy, game.speed, dt, cfg.cat, cfg.world)) {
    game.phase = 'caught';
    game.phaseTime = 0;
    game.lastResult = finalizeRound(game.score, game.age.scoreMul);
    game.totalScore += game.lastResult.roundScore;
  }
}
