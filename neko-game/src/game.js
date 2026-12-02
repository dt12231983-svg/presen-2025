// ゲームの進行（タイトル・ラウンド・じゃらし・猫・興奮度・スコア・アイテム）。描画は ui.js
import { CONFIG } from './config.js';
import { evaluateMotion, createExcitement, updateExcitement, catSpeed } from './excitement.js';
import { createCat, updateCat, catches, createSit, updateSit } from './cat.js';
import { createScore, updateScore, finalizeRound } from './score.js';
import { createItemState, updateItems, nearestItem, placeMultiplier, catTarget, createHide, updateHide } from './items.js';
import { drawRoundSetup, toyBoosts } from './round.js';

export { pickFavorites } from './round.js';

/**
 * selection: { age, coat } を渡すとタイトルを飛ばしてすぐ始める（テスト用）。
 * 省略するとタイトル画面から。
 */
export function createGame(rng = Math.random, selection = null, cfg = CONFIG) {
  const game = {
    rng, round: 0, time: 0, phaseTime: 0, totalScore: 0, lastResult: null,
    selection: { age: cfg.defaultAge, coat: cfg.defaultCoat, ...selection },
  };
  if (selection) startRound(game, cfg);
  else game.phase = 'title';
  return game;
}

export function startRound(game, cfg = CONFIG) {
  game.round++;
  game.phase = 'ready';
  game.phaseTime = 0;
  game.age = cfg.ages[game.selection.age];
  game.coat = game.selection.coat;
  game.cat = createCat(game.rng, cfg.cat, game.age);
  game.sit = createSit();
  game.waitInput = true; // ラウンド開始のタップ位置にじゃらしが飛ばないよう、次の操作まで待つ
  game.toy = { x: cfg.toy.startX, y: cfg.toy.startY, tx: cfg.toy.startX, ty: cfg.toy.startY, speed: cfg.toy.tapSpeed };
  game.samples = [];
  game.excitement = createExcitement(cfg.excitement);
  game.setup = drawRoundSetup(game.rng, cfg); // おもちゃ・好きなおもちゃ・得意な動き
  game.favorites = game.setup.favorites;
  game.boosts = toyBoosts(game.setup.toy, cfg);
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

/** タイトル画面の操作。actions: [{ kind: 'age'|'coat'|'start', key }]（タップ順） */
function updateTitle(game, actions, cfg) {
  for (const action of actions) {
    if (game.phase !== 'title') return;
    if (action.kind === 'age' && cfg.ages[action.key]) game.selection.age = action.key;
    if (action.kind === 'coat' && cfg.coats[action.key]) game.selection.coat = action.key;
    if (action.kind === 'start') startRound(game, cfg);
  }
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
 * input: { target: {x,y}|null, dragging, tapped, actions }（actions はタイトル画面で押されたボタン）
 */
export function update(game, dt, input, cfg = CONFIG) {
  game.time += dt;
  game.phaseTime += dt;

  if (game.phase === 'title') return updateTitle(game, input.actions ?? [], cfg);
  if (game.phase === 'caught') {
    if (input.tapped && game.phaseTime >= cfg.round.restartDelaySec) startRound(game, cfg);
    return;
  }

  const toy = game.toy;
  if (game.waitInput && (input.tapped || input.dragging)) game.waitInput = false;
  if (input.target && !game.waitInput) {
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
  updatePlay(game, dt, cfg);
}

function updatePlay(game, dt, cfg) {
  const toy = game.toy;
  const favToy = game.setup.isFavoriteToy;
  game.items = updateItems(game.items, dt, game.rng, [game.cat, toy], cfg.items);
  const items = game.items.list;
  game.hide = updateHide(game.hide, toy, items, dt, cfg.items, cfg.patterns.soft);
  game.near = nearestItem(toy, items, cfg.items);
  game.eval = evaluateMotion(game.samples, game.time, game.favorites, cfg, { hide: game.hide.score }, game.boosts);
  game.sit = updateSit(game.sit, game.eval.metrics.avgSpeed, dt, game.age.sit, game.hide.hidden);
  const sitting = game.sit.sitting; // 座り込み中は追わず、興奮度が下がり、得点は入らない

  game.excitement = updateExcitement(
    game.excitement,
    {
      moving: game.eval.moving && !sitting,
      match: game.eval.match,
      dominant: game.eval.dominant,
      favoriteToy: favToy,
      ageMul: game.age.excitementMul,
      decayMul: game.near ? cfg.items.types[game.near.type].decayMul : 1,
      paused: game.hide.hidden && !sitting,
    },
    dt,
    cfg.excitement,
  );
  game.speed = catSpeed(game.cat.baseSpeed, game.excitement.value, cfg.excitement);
  const matched = !sitting && game.eval.moving && game.eval.match >= cfg.excitement.matchThreshold;
  game.placeMul = placeMultiplier(game.near, { excitement: game.excitement.value, matched }, cfg.items);
  game.score = updateScore(
    game.score,
    {
      excitement: sitting ? 0 : game.excitement.value,
      matched,
      placeMul: game.placeMul,
      favoriteToy: favToy,
      basePointCap: game.age.basePointCap,
      paused: game.hide.hidden && !sitting,
    },
    dt,
    cfg.score,
  );

  if (sitting) {
    game.lure = null;
    updateCat(game.cat, game.cat, 0, dt, cfg.cat, cfg.world); // その場で止まる
    return;
  }
  const exRatio = game.excitement.value / cfg.excitement.max;
  const target = catTarget(game.cat, toy, items, exRatio, cfg.items, game.age.lureMul);
  game.lure = target.lure;
  updateCat(game.cat, target, game.speed, dt, cfg.cat, cfg.world);
  if (catches(game.cat, toy, cfg.cat)) {
    game.phase = 'caught';
    game.phaseTime = 0;
    game.lastResult = finalizeRound(game.score, game.age.scoreMul);
    game.totalScore += game.lastResult.roundScore;
  }
}
