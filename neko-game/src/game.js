// ゲームの進行（ラウンド・じゃらし・猫・興奮度・スコア・アイテム）。描画は ui.js
import { CONFIG } from './config.js';
import { evaluateMotion, createExcitement, updateExcitement, catSpeed } from './excitement.js';
import { createCat, updateCat, catches } from './cat.js';
import { createScore, updateScore, finalizeRound } from './score.js';
import { createItemState, updateItems, nearestItem, placeMultiplier, catTarget, createHide, updateHide } from './items.js';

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
  game.items = createItemState(game.rng, cfg.items);
  game.hide = createHide();
  game.near = null; // じゃらしの近くの要素
  game.placeMul = 1;
  game.lure = null; // 猫が気を取られている要素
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

  game.items = updateItems(game.items, dt, game.rng, [game.cat, toy], cfg.items);
  const items = game.items.list;
  game.hide = updateHide(game.hide, toy, items, dt, cfg.items, cfg.patterns.soft);
  game.near = nearestItem(toy, items, cfg.items);
  game.eval = evaluateMotion(game.samples, game.time, game.favorites, cfg, { hide: game.hide.score });
  game.excitement = updateExcitement(
    game.excitement,
    {
      moving: game.eval.moving,
      match: game.eval.match,
      dominant: game.eval.dominant,
      favoriteToy: false, // おもちゃの抽選はステップ5
      ageMul: game.age.excitementMul,
      decayMul: game.near ? cfg.items.types[game.near.type].decayMul : 1,
      paused: game.hide.hidden,
    },
    dt,
    cfg.excitement,
  );
  game.speed = catSpeed(game.cat.baseSpeed, game.excitement.value, cfg.excitement);
  const matched = game.eval.moving && game.eval.match >= cfg.excitement.matchThreshold;
  game.placeMul = placeMultiplier(game.near, { excitement: game.excitement.value, matched }, cfg.items);
  game.score = updateScore(
    game.score,
    {
      excitement: game.excitement.value,
      matched,
      placeMul: game.placeMul,
      favoriteToy: false, // おもちゃの抽選はステップ5
      basePointCap: game.age.basePointCap,
      paused: game.hide.hidden,
    },
    dt,
    cfg.score,
  );

  const target = catTarget(game.cat, toy, items, game.excitement.value / cfg.excitement.max, cfg.items);
  game.lure = target.lure;
  updateCat(game.cat, target, game.speed, dt, cfg.cat, cfg.world);
  if (catches(game.cat, toy, cfg.cat)) {
    game.phase = 'caught';
    game.phaseTime = 0;
    game.lastResult = finalizeRound(game.score, game.age.scoreMul);
    game.totalScore += game.lastResult.roundScore;
  }
}
