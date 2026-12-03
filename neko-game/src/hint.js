// 絵で見せる操作説明（ラウンド開始前）と「あきらめる」ボタン
import { drawCat } from './catSprite.js';
import { emoji, arrow, drawToyIcon } from './icons.js';

export const HINT = {
  panelW: 140, // 操作の絵1枚の幅
  gap: 10,
  giveUp: { x: 34, y: 776, r: 22 }, // あきらめる（左下。ミュートは右下）
};

/** あきらめるボタンの当たり判定 */
export function giveUpHit(pos) {
  const g = HINT.giveUp;
  return Math.hypot(pos.x - g.x, pos.y - g.y) <= g.r + 4;
}

/** 白旗のボタン。armed（1回押した）なら赤くして「もう1回」を知らせる */
export function drawGiveUpButton(ctx, armed, ui) {
  const { x, y, r } = HINT.giveUp;
  if (armed) {
    ctx.fillStyle = ui.colors.warn;
    ctx.beginPath();
    ctx.roundRect(x - r, y - r, 150, r * 2, r);
    ctx.fill();
    ui.text(ctx, 'おわる？', x + r + 8, y + 6, 16, ui.colors.white, 'left', 900);
    ui.text(ctx, '👆', x + 118, y + 7, 16, ui.colors.white, 'center', 900);
  } else {
    ctx.fillStyle = ui.colors.white;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ui.colors.sub;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  emoji(ctx, '🏳️', x, y + 1, 22);
}

/** 1枚分：上に指の絵、下に起きること */
function panel(ctx, x, y, w, h, ui) {
  ctx.fillStyle = ui.colors.white;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
}

/** ラウンド開始前：操作のしかたを絵で（タップ＝移動／2回タップ＝上げる・下ろす／長押し＝ゆらす） */
export function drawControlHint(ctx, game, cfg, ui) {
  const { width } = cfg.world;
  const k = cfg.control;
  const c = ui.colors;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillRect(0, k.top, width, k.bottom - k.top);
  ctx.strokeStyle = c.fav;
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(4, k.top, width - 8, k.bottom - k.top);
  ctx.setLineDash([]);
  ui.text(ctx, `ラウンド ${game.round}`, width / 2, k.top + 44, 30, c.text, 'center', 900);

  const W = HINT.panelW;
  const x0 = (width - (W * 3 + HINT.gap * 2)) / 2;
  const y = k.top + 62;
  const h = 150;
  const t = game.time;
  const kind = game.setup.toy;
  ctx.strokeStyle = c.text;
  ctx.lineWidth = 3;
  // 1. タップ：じゃらしが動く
  let x = x0;
  panel(ctx, x, y, W, h, ui);
  emoji(ctx, '👆', x + 40, y + 40, 34);
  const mx = x + 92 + Math.sin(t * 2) * 18;
  drawToyIcon(ctx, kind, mx, y + 96, 1, cfg);
  arrow(ctx, x + 50, y + 100, x + 70, y + 100, 6);
  ui.text(ctx, 'いどう', x + W / 2, y + h - 12, 15, c.text, 'center', 900);
  // 2. すばやく2回：上げる／もう2回：下ろす
  x += W + HINT.gap;
  panel(ctx, x, y, W, h, ui);
  emoji(ctx, '👆', x + 34, y + 40, 30);
  ui.text(ctx, '×2', x + 62, y + 48, 20, c.warn, 'left', 900);
  const up = Math.sin(t * 2) > 0;
  drawToyIcon(ctx, kind, x + 104, up ? y + 72 : y + 116, 0.9, cfg);
  ctx.strokeStyle = c.warn;
  arrow(ctx, x + 72, y + 116, x + 72, y + 74, 7);
  ctx.strokeStyle = c.sub;
  arrow(ctx, x + 40, y + 74, x + 40, y + 116, 7);
  ui.text(ctx, 'あげる／おろす', x + W / 2, y + h - 12, 13, c.text, 'center', 900);
  // 3. 長押し：その場でゆらす
  x += W + HINT.gap;
  panel(ctx, x, y, W, h, ui);
  emoji(ctx, '👆', x + W / 2, y + 40, 34);
  ctx.strokeStyle = c.fav;
  ctx.beginPath();
  ctx.arc(x + W / 2, y + 40, 26, -Math.PI / 2, -Math.PI / 2 + ((t * 3) % 1) * Math.PI * 2);
  ctx.stroke();
  drawToyIcon(ctx, kind, x + W / 2 + Math.sin(t * 40) * 6, y + 100, 1, cfg);
  ui.text(ctx, 'ながおし', x + W / 2, y + h - 12, 15, c.text, 'center', 900);

  // 注意：おしりプリプリ「!!」→飛んでくる→よける
  const y2 = y + h + 12;
  const cx = width / 2 - 70;
  const cat = { x: cx, y: y2 + 34, facing: 1, vx: 0, vy: 0, stride: 0 };
  drawCat(ctx, cat, { radius: 26, age: game.cats[0].ageKey, coat: game.cats[0].coat, pose: 'wiggle', mood: 2, time: t, lookAt: { x: cx + 100, y: y2 } });
  ui.text(ctx, '!!', cx - 34, y2 + 18, 22, c.warn, 'center', 900);
  ctx.strokeStyle = c.warn;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + 30, y2 + 40);
  ctx.quadraticCurveTo(cx + 80, y2 - 10, cx + 120, y2 + 20);
  ctx.stroke();
  arrow(ctx, cx + 110, y2 + 12, cx + 120, y2 + 20, 7);
  emoji(ctx, '💨', cx + 150, y2 + 20, 26);
  ui.text(ctx, 'よけて！', cx + 172, y2 + 28, 16, c.warn, 'left', 900);
}
