// ゲームの進行（タイトル・ラウンド・リザルト・ゲーム終了）。プレイ中の1フレームは play.js、描画は ui.js
import { CONFIG } from './config.js';
import { createExcitement } from './excitement.js';
import { createCat } from './cat.js';
import { createScore, finalizeRound } from './score.js';
import { createItemState, createHide } from './items.js';
import { drawRoundSetup, toyBoosts } from './round.js';
import { roundSpeedFactor, mood, loadHighScore, recordHighScore } from './session.js';
import { createSpecial } from './special.js';
import { platforms, controlToField, updateCamera, centerCamera } from './field.js';
import { createToy, setToyTarget, startYank, updateToy } from './toy.js';
import { updatePlay } from './play.js';
import { createTutorial, updateTutorial, loadTutorialDone, saveTutorialDone } from './tutorial.js';

export { pickFavorites } from './round.js';

/**
 * selection: { age, coat, mode } を渡すとタイトルを飛ばしてすぐ始める（テスト用）。
 * 省略するとタイトル画面から。storage: ハイスコア保存先（localStorage 互換。null なら保存しない）
 */
export function createGame(rng = Math.random, selection = null, cfg = CONFIG, storage = null) {
  const game = {
    rng, storage, time: 0, phaseTime: 0, events: [],
    highScore: loadHighScore(storage, cfg.highScoreKey),
    tutorialDone: loadTutorialDone(storage, cfg.tutorial.doneKey),
    selection: { age: cfg.defaultAge, coat: cfg.defaultCoat, mode: cfg.defaultMode, ...selection },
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

export const randIn = (rng, [lo, hi]) => lo + (hi - lo) * rng();
/** 音や演出のきっかけ。main.js が毎フレーム読み出す */
export const emit = (game, type, data = {}) => game.events.push({ type, ...data });

/** 新しいゲーム（ラウンド1・合計0）を始める */
export function startGame(game, cfg = CONFIG) {
  game.round = 0;
  game.totalScore = 0;
  game.bestCombo = 0;
  game.lastResult = null;
  game.gameResult = null;
  startRound(game, cfg);
}

/** ふつう＝選んだ猫1匹、むずかしい＝3匹（柄は選んだ柄から順に別々） */
function createCats(game, cfg) {
  const sel = game.selection;
  const factor = roundSpeedFactor(game.round, cfg.difficulty);
  const specs = sel.mode === 'hard'
    ? cfg.ageOrder.map((ageKey, i) => {
      const coats = [sel.coat, ...cfg.coatOrder.filter((c) => c !== sel.coat)];
      return { ageKey, coat: coats[i % coats.length], x: cfg.modes.hard.startXs[i] };
    })
    : [{ ageKey: sel.age, coat: sel.coat, x: cfg.cat.startX }];
  return specs.map((s) => {
    const cat = createCat(game.rng, cfg.cat, cfg.ages[s.ageKey], s, cfg.field);
    cat.baseSpeed *= factor;
    return cat;
  });
}

export function startRound(game, cfg = CONFIG) {
  game.round++;
  game.phase = 'ready';
  game.phaseTime = 0;
  const hard = game.selection.mode === 'hard';
  game.ageKey = game.selection.age;
  game.age = hard ? cfg.modes.hard.profile : cfg.ages[game.ageKey]; // 得点の倍率・台詞・高得点の基準
  game.coat = game.selection.coat;
  game.meowIn = randIn(game.rng, cfg.audio.meowIntervalSec);
  game.plats = platforms(cfg.field);
  game.cats = createCats(game, cfg);
  game.cat = game.cats[0]; // 1匹目（ふつうは唯一の猫）
  game.timeLeft = cfg.round.sec; // このラウンドの残り時間
  game.special = createSpecial();
  game.countShown = null; // カウントダウンで最後に出した数
  game.toyLockT = 0; // 長押しをやめた直後の、じゃらしを動かせない残り時間
  game.wasHolding = false;
  game.waitInput = true; // ラウンド開始のタップ位置にじゃらしが飛ばないよう、次の操作まで待つ
  game.toy = createToy(cfg);
  game.camX = centerCamera((game.toy.x + game.cats[hard ? 1 : 0].x) / 2, cfg);
  game.finger = null; // 触っている指の位置（画面の座標。ひもの描画用）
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
  game.mood = 0; // 猫の気分 0〜3（表情・マーク・BGM）
  game.matched = false; // 得意な動きができているか
  game.speedMul = 1; // 興奮による猫の速さの倍率
  game.bonusMul = { dodge: 1, jump: 1 }; // 同じ技を続けるとボーナスが減る
  game.popups = []; // 「かわした！+40」などの浮かぶ文字 [{text, x, y, t}]
  game.lastResult = null;
}

/** タイトル画面の操作。actions: [{ kind: 'age'|'coat'|'mode'|'start', key }]（タップ順） */
function updateTitle(game, actions, cfg) {
  for (const action of actions) {
    if (game.phase !== 'title') return;
    emit(game, 'ui');
    if (action.kind === 'age' && cfg.ages[action.key]) game.selection.age = action.key;
    if (action.kind === 'coat' && cfg.coats[action.key]) game.selection.coat = action.key;
    if (action.kind === 'mode' && cfg.modes[action.key]) game.selection.mode = action.key;
    if (action.kind === 'start' || action.kind === 'help') {
      startGame(game, cfg);
      // 初めて（または❓）はチュートリアルから
      if (action.kind === 'help' || !game.tutorialDone) startTutorial(game);
    }
  }
}

/** ラウンド1の部屋のまま、カウントダウンの前にチュートリアルをはさむ */
function startTutorial(game) {
  game.phase = 'tutorial';
  game.phaseTime = 0;
  game.tutorial = createTutorial();
}

/** チュートリアルを終える（全部やった・スキップ）→ カウントダウンへ */
function endTutorial(game, cfg) {
  game.tutorialDone = true;
  saveTutorialDone(game.storage, cfg.tutorial.doneKey);
  game.tutorial = null;
  game.phase = 'ready';
  game.phaseTime = 0;
  game.countShown = null;
  game.waitInput = true;
}

/** チュートリアル中の1フレーム（猫は動かない） */
function tutorialFrame(game, input, moveDist, dt, cfg) {
  const res = updateTutorial(game.tutorial, {
    moveDist, raised: game.toy.raised, holding: !!input.holding, tapped: !!input.tapped,
  }, dt, cfg.tutorial);
  if (res === 'clear') emit(game, 'combo');
  else if (res === 'next') emit(game, 'ui');
  else if (res === 'done') {
    emit(game, 'go');
    endTutorial(game, cfg);
  }
}

/**
 * 1フレーム進める。
 * input: { target: 指の位置(画面の座標)|null, dragging, tapped, yank, holding, down, actions }
 *   yank: ダブルタップ（引き上げ／下ろす）、holding: 長押し中（小刻みにゆらす）、actions: タイトル画面で押されたボタン
 *   giveUp: 「あきらめる」が押された（確認済み）、special: 必殺技ボタンが押された、skipTutorial: チュートリアルのスキップ
 */
export function update(game, dt, input, cfg = CONFIG) {
  game.events = [];
  game.time += dt;
  game.phaseTime += dt;

  if (game.phase === 'title') return updateTitle(game, input.actions ?? [], cfg);
  if (game.phase === 'tutorial' && input.skipTutorial) {
    emit(game, 'ui');
    return endTutorial(game, cfg);
  }
  if (input.giveUp && (game.phase === 'ready' || game.phase === 'play')) return giveUp(game, cfg);
  if (game.phase === 'result' || game.phase === 'gameover') {
    if (!input.tapped || game.phaseTime < cfg.round.restartDelaySec) return;
    emit(game, 'ui');
    if (game.phase === 'gameover') game.phase = 'title';
    else if (game.round < cfg.round.count) startRound(game, cfg);
    else finishGame(game, cfg);
    game.phaseTime = 0;
    return;
  }

  const toy = game.toy;
  const prev = { x: toy.x, y: toy.y };
  if (game.waitInput && (input.tapped || input.dragging)) game.waitInput = false;
  game.yankedNow = false;
  // 長押しをやめた直後は少しの間じゃらしを動かせない
  if (game.wasHolding && !input.holding) game.toyLockT = cfg.control.holdReleaseLockSec;
  game.wasHolding = !!input.holding;
  game.toyLockT = Math.max(0, (game.toyLockT ?? 0) - dt);
  const locked = game.toyLockT > 0;
  if (!game.waitInput && !locked) {
    if (input.target && (input.tapped || input.dragging)) {
      setToyTarget(toy, controlToField(input.target, game.camX, cfg), input.dragging, cfg);
    }
    const yank = input.yank ? startYank(toy, cfg) : null;
    if (yank) {
      game.yankedNow = yank === 'up'; // 引き上げたときだけ猫が跳ぶ
      emit(game, yank === 'up' ? 'yank' : 'drop');
    }
  }
  game.finger = input.down && !game.waitInput ? input.target : null;
  updateToy(toy, dt, !game.waitInput && !!input.holding, cfg);
  game.camX = updateCamera(game.camX, toy.x, dt, cfg);

  game.samples.push({ t: game.time, x: toy.x, y: toy.y });
  const cutoff = game.time - cfg.motion.historySec;
  while (game.samples.length && game.samples[0].t < cutoff) game.samples.shift();

  if (game.phase === 'tutorial') return tutorialFrame(game, input, Math.hypot(toy.x - prev.x, toy.y - prev.y), dt, cfg);
  if (game.phase === 'ready') {
    // 3・2・1 のカウントダウン
    const n = Math.ceil(cfg.round.readySec - game.phaseTime);
    if (n > 0 && n !== game.countShown) {
      game.countShown = n;
      emit(game, 'count', { n });
    }
    if (game.phaseTime >= cfg.round.readySec) {
      game.phase = 'play';
      game.phaseTime = 0;
      emit(game, 'go');
    }
    return;
  }
  game.specialRequested = !!input.special;
  const end = updatePlay(game, dt, cfg);
  if (end) endRound(game, end, cfg);
}

/** ラウンド終了：得点を確定して合計に加算。reason: 'caught' | 'timeout' */
function endRound(game, reason, cfg) {
  const r = finalizeRound(game.score, game.age.scoreMul);
  game.totalScore += r.roundScore;
  game.bestCombo = Math.max(game.bestCombo, r.maxCombo);
  game.lastResult = { ...r, reason, timeLeft: game.timeLeft, mood: mood(r.roundScore, game.age.highScore.round) };
  game.phase = 'result';
  game.phaseTime = 0;
  emit(game, reason === 'caught' ? 'catch' : 'timeup');
}

/** あきらめる：今のラウンドの得点までで終わりにして、結果発表へ */
function giveUp(game, cfg) {
  const r = finalizeRound(game.score, game.age.scoreMul);
  game.totalScore += r.roundScore;
  game.bestCombo = Math.max(game.bestCombo, r.maxCombo);
  emit(game, 'ui');
  finishGame(game, cfg);
  game.phaseTime = 0;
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
