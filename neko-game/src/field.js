// 横から見た部屋：床・キャットタワーの段・カメラ・指の位置→じゃらしの位置（純ロジック）
import { CONFIG } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** タワーの段を「乗れる面」[{x1, x2, y, tower}] にする（床は含まない） */
export function platforms(cfg = CONFIG.field) {
  const out = [];
  cfg.towers.forEach((t, ti) => {
    for (const [y, w, off] of t.tiers) out.push({ x1: t.x + off - w / 2, x2: t.x + off + w / 2, y, tower: ti });
  });
  return out;
}

/** 足元 (x, y) から下にある一番近い面の高さ（無ければ床） */
export function groundBelow(x, y, plats, cfg = CONFIG.field) {
  let best = cfg.floorY;
  for (const p of plats) if (x >= p.x1 && x <= p.x2 && p.y >= y - 0.5 && p.y < best) best = p.y;
  return best;
}

/**
 * 指の位置（画面の座標）→ じゃらしの目標（部屋の座標）。
 * じゃらしは指より下にぶら下がる：指の y を control.top〜bottom から toyTop〜toyBottom へ引き伸ばす
 */
export function controlToField(pos, camX, cfg = CONFIG) {
  const c = cfg.control;
  const k = (clamp(pos.y, c.top, c.bottom) - c.top) / (c.bottom - c.top);
  const extra = Math.max(0, pos.y - c.bottom); // さらに下を触った分も少しだけ下げる（床の手前まで）
  return {
    x: clamp(camX + pos.x, 0, cfg.field.width),
    y: Math.min(c.toyBottom, c.toyTop + (c.toyBottom - c.toyTop) * k + extra),
  };
}

/** controlToField の逆（ボット・テスト用） */
export function fieldToControl(p, camX, cfg = CONFIG) {
  const c = cfg.control;
  const k = (clamp(p.y, c.toyTop, c.toyBottom) - c.toyTop) / (c.toyBottom - c.toyTop);
  return { x: p.x - camX, y: c.top + (c.bottom - c.top) * k };
}

/** カメラ（画面の左端の x）。じゃらしが画面の真ん中あたりから出たら追う */
export function updateCamera(camX, focusX, dt, cfg = CONFIG) {
  const c = cfg.field.camera;
  const sx = focusX - camX;
  let want = camX;
  if (sx < c.deadLeft) want = focusX - c.deadLeft;
  else if (sx > c.deadRight) want = focusX - c.deadRight;
  const next = camX + (want - camX) * Math.min(1, c.follow * dt);
  return clamp(next, 0, cfg.field.width - cfg.world.width);
}

/** 最初のカメラ位置：focusX が真ん中に来るように */
export function centerCamera(focusX, cfg = CONFIG) {
  return clamp(focusX - cfg.world.width / 2, 0, cfg.field.width - cfg.world.width);
}
