// 必殺技（純ロジック）：ラウンド開始から30秒でたまり、ボタンを押すとすぐ発動。
// じゃらしが数秒見えなくなり（猫は見失ってキョロキョロ）、興奮度がマックスになる
import { CONFIG } from './config.js';

export function createSpecial() {
  return { used: false, activeT: 0 };
}

/**
 * ボタンの見た目に使う状態：
 * 'charging'（たまっていない）| 'ready' | 'active'（見えない最中）| 'used'
 */
export function specialState(sp, elapsed, cfg = CONFIG.special) {
  if (sp.activeT > 0) return 'active';
  if (sp.used) return 'used';
  if (elapsed < cfg.chargeSec) return 'charging';
  return 'ready';
}

/** たまっていればすぐ発動して true */
export function trySpecial(sp, elapsed, cfg = CONFIG.special) {
  if (specialState(sp, elapsed, cfg) !== 'ready') return false;
  sp.used = true;
  sp.activeT = cfg.invisibleSec;
  return true;
}

export function updateSpecial(sp, dt) {
  sp.activeT = Math.max(0, sp.activeT - dt);
}

/** たまり具合 0〜1 */
export const specialCharge = (elapsed, cfg = CONFIG.special) => Math.min(1, elapsed / cfg.chargeSec);
