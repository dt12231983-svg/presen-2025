// 1ゲーム分の進行：スタミナ・難易度・台詞の出し分け・ハイスコア（純ロジック）
import { CONFIG } from './config.js';

/** スタミナを減らす（0未満にしない） */
export const spendStamina = (stamina, sec) => Math.max(0, stamina - sec);

/** ラウンド係数：ラウンドが進むほど猫が速くなる（1ラウンド目は1.0） */
export function roundSpeedFactor(round, cfg = CONFIG.difficulty) {
  return 1 + Math.max(0, round - 1) * cfg.catSpeedPerRound;
}

/** 台詞の種類：'high' | 'low' */
export const mood = (score, threshold) => (score >= threshold ? 'high' : 'low');

/** localStorage など {getItem,setItem} からハイスコアを読む。使えなければ0 */
export function loadHighScore(storage, key = CONFIG.highScoreKey) {
  try {
    const v = Number(storage?.getItem(key));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

/** 合計がハイスコアを超えたら保存。{ highScore, isNewRecord } */
export function recordHighScore(storage, total, prev, key = CONFIG.highScoreKey) {
  if (total <= prev) return { highScore: prev, isNewRecord: false };
  try {
    storage?.setItem(key, String(total));
  } catch {
    // 保存できない環境（プライベートブラウズ等）でも遊べるようにする
  }
  return { highScore: total, isNewRecord: true };
}
