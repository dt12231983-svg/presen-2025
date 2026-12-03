// はじめてのチュートリアル（純ロジック）：やってみて覚える手順と、見て覚える説明
import { CONFIG } from './config.js';

/** 手順の並び。goal/special/dodge はタップで次へ、それ以外は実際にやると次へ */
export const TUTORIAL_STEPS = ['goal', 'move', 'up', 'down', 'hold', 'special', 'dodge'];
const ACTION = { move: true, up: true, down: true, hold: true };

export const isActionStep = (key) => !!ACTION[key];

/** t: 今の手順の経過、moved: 動かした距離、holdT: 長押しした時間、clearT: 「できた！」を出す残り時間 */
export function createTutorial() {
  return { step: 0, t: 0, moved: 0, holdT: 0, clearT: 0, done: false };
}

export const tutorialKey = (tut) => TUTORIAL_STEPS[tut.step] ?? null;

/**
 * 1フレーム進める。ev: { moveDist, raised, holding, tapped }
 * 戻り値: 'clear'（やってみる手順ができた）| 'next'（次の手順へ）| 'done'（全部おわり）| null
 */
export function updateTutorial(tut, ev, dt, cfg = CONFIG.tutorial) {
  if (tut.done) return null;
  tut.t += dt;
  if (tut.clearT > 0) {
    tut.clearT -= dt;
    return tut.clearT <= 0 ? advance(tut) : null;
  }
  const key = tutorialKey(tut);
  let ok = false;
  if (key === 'move') {
    tut.moved += ev.moveDist ?? 0;
    ok = tut.moved >= cfg.moveDist;
  } else if (key === 'up') ok = !!ev.raised;
  else if (key === 'down') ok = !ev.raised;
  else if (key === 'hold') {
    if (ev.holding) tut.holdT += dt;
    ok = tut.holdT >= cfg.holdSec;
  } else ok = !!ev.tapped && tut.t >= cfg.infoMinSec;
  if (!ok) return null;
  if (isActionStep(key)) {
    tut.clearT = cfg.clearSec;
    return 'clear';
  }
  return advance(tut);
}

function advance(tut) {
  tut.step++;
  Object.assign(tut, { t: 0, moved: 0, holdT: 0, clearT: 0 });
  if (tut.step >= TUTORIAL_STEPS.length) {
    tut.done = true;
    return 'done';
  }
  return 'next';
}

/** 一度見たか（localStorage 互換。使えなければ見ていない扱い） */
export function loadTutorialDone(storage, key = CONFIG.tutorial.doneKey) {
  try {
    return storage?.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function saveTutorialDone(storage, key = CONFIG.tutorial.doneKey) {
  try {
    storage?.setItem(key, '1');
  } catch {
    // 保存できなくても遊べる
  }
}
