// ゲームの進行（タイトル・ラウンド・リザルト・ゲーム終了）。描画は ui.js
import { CONFIG } from './config.js';
import { evaluateMotion, createExcitement, updateExcitement, catSpeed, moodLevel } from './excitement.js';
import { createCat, updateCat, catches, createSit, updateSit } from './cat.js';
import { createScore, updateScore, finalizeRound } from './score.js';
import { createItemState, updateItems, nearestItem, placeMultiplier, catTarget, createHide, updateHide } from './items.js';
import { drawRoundSetup, toyBoosts } from './round.js';
import { spendStamina, roundSpeedFactor, mood, loadHighScore, recordHighScore } from './session.js';

export { pickFavorites } from './round.js';

/**
 * selection: { age, coat } を渡すとタイトルを飛ばしてすぐ始める（テスト用）。
 * 省略するとタイトル画面から。storage: ハイスコア保存先（localStorage 互換。null なら保存しない）
 */
export function createGame(rng = Math.random, selection = null, cfg = CONFIG, storage = null) {
  const game = {
    rng, storage, time: 0, phaseTime: 0, events: [],
    highScore: loadHighScore(storage, cfg.highScoreKey),
    selection: { age: cfg.defaultAge, coat: cfg.defaultCoat, ...selection },
  };
  if (selection) startGame(game, cfg);
  else game.phase = 'title';
  return game;
}

/** 興奮度→鳴き声の種類 'low' | 'mid' | 'high' */
export function meowLevel(excitement, cfg = CONFIG.audio) {
  if (excitement < cfg.meowLevels[0]) return 'low';
  return excitement < cfg.meowLevels[1] ? 'mid' : 'high';
}

const randIn = (rng, [lo, hi]) => lo + (hi - lo) * rng();
/** 音や演出のきっかけ。main.js が毎フレーム読み出す */
const emit = (game, type, data = {}) => game.events.push({ type, ...data });

/** 新しいゲーム（スタミナ満タン・合計0）を始める */
export function startGame(game, cfg = CONFIG) {
  game.round = 0;
  game.totalScore = 0;
  game.bestCombo = 0;
  game.stamina = cfg.stamina.totalSec;
  game.lastResult = null;
  game.gameResult = null;
  startRound(game, cfg);
}

export function startRound(game, cfg = CONFIG) {
  game.round++;
  game.phase = 'ready';
  game.phaseTime = 0;
  game.ageKey = game.selection.age;
  game.age = cfg.ages[game.ageKey];
  game.meowIn = randIn(game.rng, cfg.audio.meowIntervalSec);
  game.coat = game.selection.coat;
  game.cat = createCat(game.rng, cfg.cat, game.age);
  game.cat.baseSpeed *= roundSpeedFactor(game.round, cfg.difficulty);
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
  game.lureSince = 0; // 気を取られ始めた時刻（「！」の出方に使う）
  game.lureId = null;
  game.lureSeen = -Infinity;
  game.mood = 0; // 猫の気分 0〜3（表情・マーク・BGM）
  game.matched = false; // 得意な動きができているか
  game.lastResult = null;
  game.speed = game.cat.baseSpeed;
}

/** タイトル画面の操作。actions: [{ kind: 'age'|'coat'|'start', key }]（タップ順） */
function updateTitle(game, actions, cfg) {
  for (const action of actions) {
    if (game.phase !== 'title') return;
    emit(game, 'ui');
    if (action.kind === 'age' && cfg.ages[action.key]) game.selection.age = action.key;
    if (action.kind === 'coat' && cfg.coats[action.key]) game.selection.coat = action.key;
    if (action.kind === 'start') startGame(game, cfg);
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
  game.events = [];
  game.time += dt;
  game.phaseTime += dt;

  if (game.phase === 'title') return updateTitle(game, input.actions ?? [], cfg);
  if (game.phase === 'result' || game.phase === 'gameover') {
    if (!input.tapped || game.phaseTime < cfg.round.restartDelaySec) return;
    emit(game, 'ui');
    if (game.phase === 'gameover') game.phase = 'title';
    else if (game.stamina > 0) startRound(game, cfg);
    else finishGame(game, cfg);
    game.phaseTime = 0;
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

/** ラウンド終了：得点を確定して合計に加算。reason: 'caught' | 'timeout' */
function endRound(game, reason, cfg) {
  if (reason === 'caught') game.stamina = spendStamina(game.stamina, cfg.stamina.caughtPenaltySec);
  const r = finalizeRound(game.score, game.age.scoreMul);
  game.totalScore += r.roundScore;
  game.bestCombo = Math.max(game.bestCombo, r.maxCombo);
  game.lastResult = { ...r, reason, stamina: game.stamina, mood: mood(r.roundScore, game.age.highScore.round) };
  game.phase = 'result';
  game.phaseTime = 0;
  emit(game, reason === 'caught' ? 'catch' : 'timeup');
}

/** ゲーム終了：ハイスコアを保存 */
function finishGame(game, cfg) {
  const rec = recordHighScore(game.storage, game.totalScore, game.highScore, cfg.highScoreKey);
  game.highScore = rec.highScore;
  game.gameResult = {
    total: game.totalScore,
    rounds: game.round,
    bestCombo: game.bestCombo,
    isNewRecord: rec.isNewRecord,
    mood: mood(game.totalScore, game.age.highScore.game),
  };
  game.phase = 'gameover';
  emit(game, 'gameover', { newRecord: rec.isNewRecord });
}

function updatePlay(game, dt, cfg) {
  game.stamina = spendStamina(game.stamina, dt);
  if (game.stamina <= 0) return endRound(game, 'timeout', cfg);
  const toy = game.toy;
  const favToy = game.setup.isFavoriteToy;
  const prevPhase = new Map(game.items.list.map((it) => [it.id, it.phase]));
  game.items = updateItems(game.items, dt, game.rng, [game.cat, toy], cfg.items);
  const items = game.items.list;
  for (const it of items) {
    if (!prevPhase.has(it.id)) emit(game, 'warn', { item: it.type });
    else if (prevPhase.get(it.id) === 'warn' && it.phase === 'active') emit(game, 'appear', { item: it.type });
  }
  game.hide = updateHide(game.hide, toy, items, dt, cfg.items, cfg.patterns.soft);
  game.near = nearestItem(toy, items, cfg.items);
  game.eval = evaluateMotion(game.samples, game.time, game.favorites, cfg, { hide: game.hide.score }, game.boosts);
  const wasSitting = game.sit.sitting;
  game.sit = updateSit(game.sit, game.eval.metrics.avgSpeed, dt, game.age.sit, game.hide.hidden);
  const sitting = game.sit.sitting; // 座り込み中は追わず、興奮度が下がり、得点は入らない
  if (sitting && !wasSitting) emit(game, 'sit');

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
  const lv = moodLevel(game.excitement.value, cfg.excitement.moodLevels);
  if (lv > game.mood) emit(game, 'moodup', { level: lv });
  game.mood = lv;
  const matched = !sitting && game.eval.moving && game.eval.match >= cfg.excitement.matchThreshold;
  game.matched = matched;
  game.placeMul = placeMultiplier(game.near, { excitement: game.excitement.value, matched }, cfg.items);
  const prevCombo = game.score.combo;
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

  if (game.score.combo > prevCombo) emit(game, 'combo', { combo: game.score.combo });
  game.meowIn -= dt;
  if (game.meowIn <= 0 && !sitting) {
    emit(game, 'meow', { level: meowLevel(game.excitement.value, cfg.audio) });
    game.meowIn = randIn(game.rng, cfg.audio.meowIntervalSec);
  }

  if (sitting) {
    game.lure = null;
    updateCat(game.cat, game.cat, 0, dt, cfg.cat, cfg.world); // その場で止まる
    return;
  }
  const exRatio = game.excitement.value / cfg.excitement.max;
  const target = catTarget(game.cat, toy, items, exRatio, cfg.items, game.age.lureMul);
  game.lure = target.lure;
  if (game.lure) {
    // 新しく気を取られたら「！」（同じ物に一瞬だけ外れて戻ったときは出し直さない）
    if (game.lure.id !== game.lureId || game.time - game.lureSeen > cfg.items.lureAlertGapSec) {
      game.lureSince = game.time;
      emit(game, 'lure', { item: game.lure.type });
    }
    game.lureId = game.lure.id;
    game.lureSeen = game.time;
  }
  updateCat(game.cat, target, game.speed, dt, cfg.cat, cfg.world);
  if (catches(game.cat, toy, cfg.cat)) endRound(game, 'caught', cfg);
}
