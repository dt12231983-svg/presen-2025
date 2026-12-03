// 猫の全身（デフォルメ・横向き）。姿勢：歩く・忍び寄る・おしりプリプリ・跳ぶ・おすわり。
// assets/manifest.json に猫の画像があればそちらを使う（表情の差分は頭上のマークで補う）
import { getImage } from './assets.js';
import { IMAGE_SCALE, drawImageAt } from './sprites.js';
import { CAT_COLORS, COATS, ellipse, blob, head } from './catFace.js';

function leg(ctx, coat, x0, y0, x1, y1, w, far) {
  ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
  ctx.lineCap = 'round';
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = coat.base;
  ctx.lineWidth = w;
  ctx.stroke();
  if (far) {
    ctx.strokeStyle = CAT_COLORS.shade;
    ctx.stroke();
  }
}

/** しっぽ：気分で垂れる→立つ→振る→ふくらむ */
function tail(ctx, coat, r, mood, t, sitting) {
  const w = r * (mood >= 3 ? 0.3 : 0.2);
  ctx.lineCap = 'round';
  const path = () => {
    ctx.beginPath();
    if (sitting) {
      ctx.moveTo(-r * 0.5, r * 0.75);
      ctx.quadraticCurveTo(-r * 0.2, r * 1.05, r * 0.55, r * 0.92);
      return;
    }
    const wag = mood >= 2 ? Math.sin(t * (mood >= 3 ? 14 : 7)) * r * 0.25 : 0;
    ctx.moveTo(-r * 0.9, r * 0.15);
    if (mood === 0) ctx.quadraticCurveTo(-r * 1.5, r * 0.2, -r * 1.55, r * 0.75);
    else ctx.quadraticCurveTo(-r * 1.55, r * 0.1, -r * 1.35 + wag, -r * 0.75);
  };
  ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
  ctx.lineWidth = w + 3;
  path();
  ctx.stroke();
  ctx.strokeStyle = coat.tail;
  ctx.lineWidth = w;
  path();
  ctx.stroke();
}

function body(ctx, coat, r, cx, cy, rx, ry, lw) {
  blob(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }, coat, coat.body, r, lw);
}

/** 姿勢ごとの体の形：体の中心・大きさ・足の付け根の高さ・頭の位置 */
const POSES = {
  walk: { cy: 0.3, rx: 0.82, ry: 0.46, top: 0.45, hx: 0.5, hy: -0.25, tilt: 0 },
  stalk: { cy: 0.48, rx: 0.86, ry: 0.36, top: 0.58, hx: 0.6, hy: 0.08, tilt: 0 }, // 低く
  wiggle: { cy: 0.42, rx: 0.84, ry: 0.4, top: 0.55, hx: 0.6, hy: 0.12, tilt: 0.22 }, // 頭を下げておしりを上げる
  air: { cy: 0.2, rx: 0.98, ry: 0.38, top: 0.35, hx: 0.62, hy: -0.3, tilt: 0 }, // 伸びる
};

/**
 * 猫の全身。cat: {x, y(体の中心), facing, vx, vy, stride}
 * opts: { radius, age, coat, sitting, pose('walk'|'stalk'|'wiggle'|'air'), mood(0〜3), time, lookAt }
 * 右向きで描き、左へ進むときは反転する（顔のパーツは頭ごと反転）
 */
export function drawCat(ctx, cat, opts) {
  const key = `cat_${opts.age}_${opts.coat}`;
  const img = (opts.sitting && getImage(`${key}_sit`)) || getImage(key);
  if (img) return drawImageAt(ctx, img, cat.x, cat.y, opts.radius * IMAGE_SCALE.cat, cat.facing < 0);
  const coat = COATS[opts.coat] ?? COATS.mike;
  const r = opts.radius;
  const mood = opts.sitting ? 0 : opts.mood ?? 1;
  const t = opts.time ?? 0;
  const f = cat.facing < 0 ? -1 : 1;
  const poseKey = opts.sitting ? 'sit' : opts.pose ?? 'walk';
  const P = POSES[poseKey] ?? POSES.walk;
  const speed = Math.abs(cat.vx ?? 0);
  const moving = poseKey === 'air' ? 0 : Math.min(1, speed / 40);
  const ph = (cat.stride ?? 0) / (r * 0.5);
  const swing = Math.sin(ph) * r * 0.32 * moving;
  const bob = Math.abs(Math.sin(ph)) * r * 0.07 * moving;
  // 視線（反転後の座標で）
  const dx = (opts.lookAt.x - cat.x) * f;
  const dy = opts.lookAt.y - cat.y;
  const d = Math.hypot(dx, dy) || 1;
  const look = { x: dx / d, y: dy / d };
  const hr = r * (opts.age === 'kitten' ? 0.7 : 0.62); // 子猫は頭が大きめ
  const lw = Math.max(1.5, r * 0.06);
  const legW = r * 0.24;
  const foot = r * 0.88;

  ctx.save();
  ctx.translate(cat.x, cat.y);
  ctx.scale(f, 1);
  if (poseKey !== 'air') {
    ctx.fillStyle = 'rgba(61, 44, 30, 0.15)'; // 影
    ellipse(ctx, -r * 0.15, r * 0.95, r * 1.0, r * 0.16);
  }
  if (poseKey === 'sit') {
    // おすわり：体を立てて前足をそろえる
    tail(ctx, coat, r, mood, t, true);
    body(ctx, coat, r, -r * 0.1, r * 0.35, r * 0.58, r * 0.58, lw);
    leg(ctx, coat, r * 0.1, r * 0.4, r * 0.12, foot, legW, true);
    leg(ctx, coat, r * 0.32, r * 0.4, r * 0.34, foot, legW, false);
    ctx.translate(r * 0.15, -r * 0.3);
    head(ctx, coat, hr, mood, look, opts);
    ctx.restore();
    return;
  }
  if (poseKey === 'air') {
    // 跳んでいる：進む向きに体を傾ける
    const a = Math.atan2(cat.vy ?? 0, Math.abs(cat.vx ?? 0) + 1) * 0.5;
    ctx.rotate(Math.max(-0.5, Math.min(0.5, a)));
  }
  // おしりプリプリ：おしりを上げて左右にふる（ブルブル）
  const wig = poseKey === 'wiggle' ? Math.sin(t * 28) * r * 0.07 : 0;
  ctx.save();
  if (P.tilt) {
    ctx.translate(r * 0.3, r * 0.5);
    ctx.rotate(P.tilt);
    ctx.translate(-r * 0.3 + wig, -r * 0.5);
  }
  tail(ctx, coat, r, poseKey === 'wiggle' ? 3 : mood, t, false);
  const top = r * P.top - bob;
  if (poseKey === 'air') {
    // 前足は前へ、後ろ足は後ろへ伸ばす
    leg(ctx, coat, -r * 0.7, top, -r * 1.15, r * 0.55, legW, true);
    leg(ctx, coat, r * 0.3, top, r * 0.85, r * 0.2, legW, true);
    body(ctx, coat, r, -r * 0.15, r * P.cy, r * P.rx, r * P.ry, lw);
    leg(ctx, coat, -r * 0.5, top, -r * 1.0, r * 0.7, legW, false);
    leg(ctx, coat, r * 0.5, top, r * 1.05, r * 0.35, legW, false);
  } else {
    leg(ctx, coat, -r * 0.75, top, -r * 0.75 - swing, foot, legW, true); // 奥の後ろ足
    leg(ctx, coat, r * 0.25, top, r * 0.25 + swing, foot, legW, true); // 奥の前足
    body(ctx, coat, r, -r * 0.2, r * P.cy - bob, r * P.rx, r * P.ry, lw);
    leg(ctx, coat, -r * 0.55, top, -r * 0.55 + swing, foot, legW, false); // 手前の後ろ足
    if (!P.tilt) leg(ctx, coat, r * 0.45, top, r * 0.45 - swing, foot, legW, false); // 手前の前足
  }
  ctx.restore();
  if (P.tilt) leg(ctx, coat, r * 0.45, r * P.top, r * 0.5, foot, legW, false); // 前足は床についたまま
  const nod = mood >= 3 && poseKey === 'walk' ? Math.sin(t * 10) * r * 0.04 : 0;
  ctx.translate(r * P.hx, r * P.hy - bob + nod);
  head(ctx, coat, hr, mood, look, opts);
  ctx.restore();
}
