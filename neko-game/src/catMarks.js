// 猫の頭上のマーク：気を取られたら「！」、気分（0〜3）でハート・音符・「…」
import { CAT_COLORS } from './catFace.js';

/** 頭の上の高さ（マークや吹き出しの位置合わせ用） */
export function catHeadTop(cat, radius, age) {
  return cat.y - radius * 0.25 - radius * (age === 'kitten' ? 0.7 : 0.62) * 1.5;
}

/** 「！」の吹き出し。pop: 出た直後ほど大きい */
function alertMark(ctx, x, y, pop) {
  const c = CAT_COLORS;
  const s = 1 + pop * 0.7;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = c.alert;
  ctx.strokeStyle = c.alertLine;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.lineTo(0, 24);
  ctx.lineTo(6, 14);
  ctx.arc(0, 0, 17, 0.6 * Math.PI, 0.4 * Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = c.alertLine;
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('！', 0, 9);
  ctx.restore();
}

function glyph(ctx, str, x, y, size, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(str, x, y);
  ctx.globalAlpha = 1;
}

/**
 * 頭上のマーク。気を取られたら「！」、気分でハート・音符・「…」。
 * s: { lure: {x,y}|null, lureAge, mood, matched, sitting, pose, time }
 */
export function drawCatMarks(ctx, cat, radius, age, s) {
  if (s.sitting) return;
  const c = CAT_COLORS;
  const top = catHeadTop(cat, radius, age);
  const t = s.time;
  if (s.pose === 'wiggle') {
    // おしりプリプリ＝もうすぐ飛びかかる合図。赤い「!!」とおしりの横に「ぷりぷり」
    const k = 1 + 0.15 * Math.sin(t * 25);
    ctx.save();
    ctx.translate(cat.x, top - 18);
    ctx.scale(k, k);
    glyph(ctx, '!!', 0, 0, 30, c.alertLine);
    ctx.restore();
    const back = cat.x - cat.facing * radius * 1.1;
    glyph(ctx, 'ぷりぷり', back, cat.y - radius * 0.7 + Math.sin(t * 28) * 2, 13, c.alertLine);
    return;
  }
  if (s.lure) {
    // 気になる物へ点線を引き、頭の上に「！」
    ctx.strokeStyle = c.alertLine;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.lineDashOffset = -t * 30;
    ctx.beginPath();
    ctx.moveTo(cat.x, cat.y);
    ctx.lineTo(s.lure.x, s.lure.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const pop = Math.max(0, 1 - s.lureAge / 0.25);
    const hop = s.lureAge < 0.5 ? Math.sin((s.lureAge / 0.5) * Math.PI) * 10 : 0;
    alertMark(ctx, cat.x, top - 30 - hop, pop);
    return;
  }
  if (s.mood >= 3) {
    // 大興奮：ハートが次々に浮かぶ＋興奮線
    for (let i = 0; i < 2; i++) {
      const p = (t * 1.2 + i * 0.5) % 1;
      glyph(ctx, '♥', cat.x + (i ? 18 : -14) + Math.sin(p * 6) * 4, top - 8 - p * 34, 18 + p * 6, c.heart, 1 - p);
    }
    ctx.strokeStyle = c.alertLine;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const a of [-2.3, -1.9, -1.2, -0.8]) {
      const r0 = radius * 1.25 + Math.sin(t * 20) * 2;
      ctx.moveTo(cat.x + Math.cos(a) * r0, cat.y - radius * 0.3 + Math.sin(a) * r0);
      ctx.lineTo(cat.x + Math.cos(a) * (r0 + 10), cat.y - radius * 0.3 + Math.sin(a) * (r0 + 10));
    }
    ctx.stroke();
  } else if (s.mood >= 2 || s.matched) {
    // わくわく／好きな動きをしてもらえている：音符が弾む
    const hop = Math.abs(Math.sin(t * 6)) * 8;
    glyph(ctx, '♪', cat.x + 16, top - 4 - hop, 22, c.note);
    if (s.mood >= 2) glyph(ctx, '♪', cat.x - 14, top - 10 - (8 - hop), 16, c.note, 0.8);
  } else if (s.mood === 0) {
    // たいくつ：「…」
    const n = 1 + (Math.floor(t * 2) % 3);
    glyph(ctx, '・'.repeat(n), cat.x + 10, top - 6, 16, c.bored);
  }
}
