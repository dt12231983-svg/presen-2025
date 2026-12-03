// じゃらしの動き（純ロジック）：タップ・ドラッグで移動、ダブルタップで引き上げ、長押しで小刻みにゆらす
import { CONFIG } from './config.js';

/** bx,by: 指で動かす元の位置。x,y: 引き上げ・ゆらしを足した実際の位置（判定と描画に使う） */
export function createToy(cfg = CONFIG) {
  const t = cfg.toy;
  return {
    bx: t.startX, by: t.startY, x: t.startX, y: t.startY, tx: t.startX, ty: t.startY,
    speed: t.tapSpeed, yankT: -1, yankCd: 0, shaking: false, shakeT: 0,
  };
}

export function setToyTarget(toy, p, dragging, cfg = CONFIG) {
  toy.tx = p.x;
  toy.ty = p.y;
  toy.speed = dragging ? cfg.toy.dragSpeed : cfg.toy.tapSpeed;
}

/** 引き上げを始める。クールダウン中は false */
export function startYank(toy) {
  if (toy.yankCd > 0 || toy.yankT >= 0) return false;
  toy.yankT = 0;
  return true;
}

/** 引き上げの高さ（0→height→0 を sec 秒で） */
export function yankLift(t, y = CONFIG.toy.yank) {
  if (t < 0 || t > y.sec) return 0;
  return y.height * Math.sin((Math.PI * t) / y.sec);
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
  if (toy.yankT >= 0) {
    toy.yankT += dt;
    if (toy.yankT > t.yank.sec) {
      toy.yankT = -1;
      toy.yankCd = t.yank.cooldownSec;
    }
  }
  const shakeX = shaking ? t.shake.amp * Math.sin(toy.shakeT * t.shake.hz * 2 * Math.PI) : 0;
  toy.x = Math.max(0, Math.min(cfg.field.width, toy.bx + shakeX));
  toy.y = Math.max(cfg.field.top + t.radius, toy.by - yankLift(toy.yankT, t.yank));
}

/** 引き上げのいちばん高いところ（猫が跳ぶ目標） */
export function yankPeakY(toy, cfg = CONFIG) {
  return Math.max(cfg.field.top + cfg.toy.radius, toy.by - cfg.toy.yank.height);
}
