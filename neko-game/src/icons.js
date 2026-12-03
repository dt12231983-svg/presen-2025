// 文字の代わりに使う小さな絵（得意な動き・絵文字・矢印）
import { SPRITE_COLORS, drawToy, drawItemShape } from './sprites.js';

const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/** 絵文字を中心合わせで描く */
export function emoji(ctx, ch, x, y, size) {
  ctx.font = `${size}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(ch, x, y);
  ctx.textBaseline = 'alphabetic';
}

/** (x1,y1)→(x2,y2) の矢印 */
export function arrow(ctx, x1, y1, x2, y2, head = 6) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.moveTo(x2 - head * Math.cos(a - 0.5), y2 - head * Math.sin(a - 0.5));
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(a + 0.5), y2 - head * Math.sin(a + 0.5));
  ctx.stroke();
}

/** 得意な動きの絵（ジグザグ・止めてダッシュ・円・小刻み・引きずる・隠す）。s: 絵の幅 */
export function drawPatternIcon(ctx, key, x, y, s, color) {
  const h = s / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (key === 'zigzag') {
    ctx.beginPath();
    ctx.moveTo(-h, h * 0.4);
    ctx.lineTo(-h * 0.5, -h * 0.4);
    ctx.lineTo(0, h * 0.4);
    ctx.lineTo(h * 0.5, -h * 0.4);
    ctx.stroke();
    arrow(ctx, h * 0.5, -h * 0.4, h, h * 0.4, 5);
  } else if (key === 'stopBurst') {
    ctx.fillRect(-h, -h * 0.4, 3, h * 0.8); // 止まって
    ctx.fillRect(-h + 6, -h * 0.4, 3, h * 0.8);
    arrow(ctx, -h * 0.2, 0, h, 0, 6); // ダッシュ
    ctx.lineWidth = 1.5;
    arrow(ctx, -h * 0.1, -h * 0.4, h * 0.5, -h * 0.4, 0);
    arrow(ctx, -h * 0.1, h * 0.4, h * 0.5, h * 0.4, 0);
  } else if (key === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, h * 0.7, 0.4, Math.PI * 1.9);
    ctx.stroke();
    const a = Math.PI * 1.9;
    const ex = Math.cos(a) * h * 0.7;
    const ey = Math.sin(a) * h * 0.7;
    arrow(ctx, ex - 4, ey - 3, ex + 1, ey + 2, 6);
  } else if (key === 'shake') {
    ctx.beginPath();
    ctx.arc(0, 0, h * 0.25, 0, Math.PI * 2);
    ctx.fill();
    for (const d of [-1, 1]) {
      for (const k of [0.5, 0.8]) {
        ctx.beginPath();
        ctx.arc(0, 0, h * k, d > 0 ? -0.6 : Math.PI - 0.6, d > 0 ? 0.6 : Math.PI + 0.6);
        ctx.stroke();
      }
    }
  } else if (key === 'drag') {
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(-h, 0);
    ctx.lineTo(-h * 0.3, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    arrow(ctx, -h * 0.3, 0, h, 0, 6);
  } else {
    // 物陰から出す：箱とのぞくじゃらし
    ctx.beginPath();
    ctx.arc(h * 0.3, -h * 0.05, h * 0.3, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = SPRITE_COLORS.box;
    ctx.fillRect(-h, 0, h * 2, h * 0.7);
    ctx.strokeRect(-h, 0, h * 2, h * 0.7);
  }
  ctx.restore();
}

/** おもちゃの絵だけ（ひもなし）。scale: 大きさ */
export function drawToyIcon(ctx, kind, x, y, scale, cfg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const p = { x: 0, y: 0 };
  drawToy(ctx, p, kind, p, cfg);
  ctx.restore();
}

/** アイテム（チュール・段ボール・爪とぎ）の絵 */
export function drawItemIcon(ctx, type, x, y, scale, cfg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawItemShape(ctx, { type, x: 0, y: 0 }, cfg);
  ctx.restore();
}

/** 遅い・ちょうどいい・速いの小さなメーター（座り込みの吹き出し用） */
export function drawMiniMeter(ctx, x, y, w, colors) {
  const h = 8;
  ctx.fillStyle = colors.slow;
  ctx.fillRect(x, y, w * 0.3, h);
  ctx.fillStyle = colors.ok;
  ctx.fillRect(x + w * 0.3, y, w * 0.4, h);
  ctx.fillStyle = colors.fast;
  ctx.fillRect(x + w * 0.7, y, w * 0.3, h);
  ctx.fillStyle = '#3d2c1e';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + h + 1);
  ctx.lineTo(x + w / 2 - 5, y + h + 8);
  ctx.lineTo(x + w / 2 + 5, y + h + 8);
  ctx.fill();
}
