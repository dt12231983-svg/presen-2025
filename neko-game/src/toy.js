// じゃらしの動き（純ロジック）：タップ・ドラッグで移動、ダブルタップで引き上げ／もう一度で床に下ろす、長押しで小刻みにゆらす
import { CONFIG } from './config.js';

/** bx,by: 元の位置。x,y: ゆらしを足した実際の位置（判定と描画に使う）。raised: 引き上げている */
export function createToy(cfg = CONFIG) {
  const t = cfg.toy;
  return {
    bx: t.startX, by: t.startY, x: t.startX, y: t.startY, tx: t.startX, ty: t.startY,
    speed: t.tapSpeed, raised: false, yankCd: 0, shaking: false, shakeT: 0,
  };
}

export function setToyTarget(toy, p, dragging, cfg = CONFIG) {
  toy.tx = p.x;
  toy.ty = p.y;
  toy.speed = dragging ? cfg.toy.dragSpeed : cfg.toy.tapSpeed;
}

/**
 * ダブルタップ：下にあれば上まで引き上げる（'up'）、引き上げていれば床に下ろす（'down'）。
 * 続けて押しすぎないよう cooldownSec の間は null
 */
export function startYank(toy, cfg = CONFIG) {
  const y = cfg.toy.yank;
  if (toy.yankCd > 0) return null;
  toy.raised = !toy.raised;
  toy.ty = toy.raised ? yankPeakY(toy, cfg) : cfg.field.floorY - cfg.toy.radius;
  toy.speed = y.speed;
  toy.yankCd = y.cooldownSec;
  return toy.raised ? 'up' : 'down';
}

/** dt 秒進める。shaking: 長押し中 */
export function updateToy(toy, dt, shaking, cfg = CONFIG) {
  const t = cfg.toy;
  const dx = toy.tx - toy.bx;
  const dy = toy.ty - toy.by;
  const dist = Math.hypot(dx, dy);
  const step = toy.speed * dt;
  if (dist <= Math.max(step, t.arriveEpsilon)) {
    toy.bx = toy.tx;
    toy.by = toy.ty;
  } else {
    toy.bx += (dx / dist) * step;
    toy.by += (dy / dist) * step;
  }
  toy.shaking = shaking;
  toy.shakeT = shaking ? toy.shakeT + dt : 0;
  toy.yankCd = Math.max(0, toy.yankCd - dt);
  const shakeX = shaking ? t.shake.amp * Math.sin(toy.shakeT * t.shake.hz * 2 * Math.PI) : 0;
  toy.x = Math.max(0, Math.min(cfg.field.width, toy.bx + shakeX));
  toy.y = Math.max(cfg.field.top + t.radius, toy.by);
}

/** 引き上げた先の高さ（猫が跳ぶ目標） */
export function yankPeakY(toy, cfg = CONFIG) {
  return Math.max(cfg.field.top + cfg.toy.radius, cfg.toy.yank.topY);
}
