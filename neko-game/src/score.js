// スコアとコンボの純ロジック（描画・DOMに依存しない）
import { CONFIG } from './config.js';

export function createScore() {
  return { raw: 0, comboSec: 0, combo: 0, comboMul: 1, missSec: 0, maxCombo: 0, gainPerSec: 0 };
}

/** コンボ数→倍率（×1.0〜×3.0） */
export function comboMultiplier(combo, cfg = CONFIG.score) {
  return Math.min(cfg.comboMulMax, 1 + combo * cfg.comboMulStep);
}

/** 基本点＝興奮度×定数（年齢ごとの上限あり） */
export function basePoint(excitement, cap = Infinity, cfg = CONFIG.score) {
  return Math.min(cap, excitement * cfg.pointPerExcitement);
}

/**
 * dt 秒ぶん得点とコンボを進める。
 * inp: { excitement, matched, placeMul, favoriteToy, basePointCap, paused }
 * paused: じゃらしを物陰に隠している間はコンボを止めておく
 */
export function updateScore(state, inp, dt, cfg = CONFIG.score) {
  let { comboSec, missSec } = state;
  if (inp.paused) {
    // 物陰に隠している間はコンボを据え置く
  } else if (inp.matched) {
    missSec = 0;
    comboSec += dt;
  } else {
    missSec += dt;
    if (missSec >= cfg.comboGraceSec) comboSec = 0;
  }
  const combo = Math.floor(comboSec / cfg.comboStepSec);
  const comboMul = comboMultiplier(combo, cfg);
  const toyMul = inp.favoriteToy ? cfg.favoriteToyMul : 1;
  const gainPerSec = basePoint(inp.excitement, inp.basePointCap, cfg) * comboMul * (inp.placeMul ?? 1) * toyMul;
  return {
    raw: state.raw + gainPerSec * dt,
    comboSec,
    combo,
    comboMul,
    missSec,
    maxCombo: Math.max(state.maxCombo, combo),
    gainPerSec,
  };
}

/** かわした・ジャンプさせたボーナス（コンボ倍率を掛ける）。返り値: 加えた点 */
export function addBonus(state, points) {
  const add = points * state.comboMul;
  state.raw += add;
  return add;
}

/** 捕まった時点でラウンド得点を確定（年齢倍率を掛ける） */
export function finalizeRound(state, ageScoreMul = 1) {
  return { roundScore: Math.round(state.raw * ageScoreMul), maxCombo: state.maxCombo };
}
