// 絵で見せる操作説明（ラウンド開始前）と「あきらめる」ボタン
import { drawCat } from './catSprite.js';
import { emoji, arrow, drawToyIcon } from './icons.js';
import { specialState, specialCharge } from './special.js';

export const HINT = {
  panelW: 140, // 操作の絵1枚の幅
  gap: 10,
  giveUp: { x: 34, y: 776, r: 22 }, // あきらめる（左下。ミュートは右下）
  special: { x: 240, y: 758, r: 32 }, // 必殺技（下のまん中）
  count: { y: 590, r: 70 }, // カウントダウンの数字
};

/** あきらめるボタンの当たり判定 */
export function giveUpHit(pos) {
  const g = HINT.giveUp;
  return Math.hypot(pos.x - g.x, pos.y - g.y) <= g.r + 4;
}

/** 必殺技ボタンの当たり判定 */
export function specialHit(pos) {
  const b = HINT.special;
  return Math.hypot(pos.x - b.x, pos.y - b.y) <= b.r + 6;
}

/** 必殺技ボタン：たまるまでは灰色の輪が満ちていく。たまったら金色に光り、押すとすぐ発動 */
export function drawSpecialButton(ctx, game, cfg, ui) {
  const { x, y, r } = HINT.special;
  const c = ui.colors;
  const elapsed = game.phase === 'play' ? cfg.round.sec - game.timeLeft : 0;
  const st = specialState(game.special, elapsed, cfg.special);
  if (st === 'used') return;
  const ready = st === 'ready';
  const pulse = ready ? 1 + 0.08 * Math.sin(game.time * 8) : 1;
  ctx.fillStyle = ready ? '#ffd23f' : st === 'active' ? '#b9a5ff' : c.white;
  ctx.beginPath();
  ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = c.gaugeBg;
  ctx.beginPath();
  ctx.arc(x, y, r - 3, 0, Math.PI * 2);
  ctx.stroke();
  const p = st === 'active' ? game.special.activeT / cfg.special.invisibleSec : specialCharge(elapsed, cfg.special);
  ctx.strokeStyle = st === 'charging' ? c.fav : st === 'active' ? '#7a5cff' : '#ff9f1c';
  ctx.beginPath();
  ctx.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = st === 'charging' ? 0.35 : 1;
  emoji(ctx, '✨', x, y, 30);
  ctx.globalAlpha = 1;
  if (st === 'charging') ui.text(ctx, `${Math.ceil(cfg.special.chargeSec - elapsed)}`, x, y + 8, 20, c.text, 'center', 900);
}

/** カウントダウン（3・2・1）と「スタート！」 */
export function drawCountdown(ctx, game, cfg, ui) {
  const { width } = cfg.world;
  const k = HINT.count;
  if (game.phase === 'ready') {
    const n = Math.ceil(cfg.round.readySec - game.phaseTime);
    const f = n - (cfg.round.readySec - game.phaseTime); // 0→1（数字が出てからの進み）
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = ui.colors.white;
    ctx.beginPath();
    ctx.arc(width / 2, k.y, k.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ui.text(ctx, `${n}`, width / 2, k.y + 40 * (1.4 - 0.4 * f), 110 * (1.4 - 0.4 * f), ui.colors.gaugeHigh, 'center', 900);
  } else if (game.phase === 'play' && game.phaseTime < cfg.round.goSec) {
    ctx.globalAlpha = 1 - game.phaseTime / cfg.round.goSec;
    ui.text(ctx, 'スタート！', width / 2, k.y + 20, 56, ui.colors.gaugeHigh, 'center', 900);
    ctx.globalAlpha = 1;
  }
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
  ui.text(ctx, `ラウンド ${game.round}/${cfg.round.count}`, width / 2, k.top + 44, 30, c.text, 'center', 900);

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
  drawWiggleWarning(ctx, width / 2 - 70, y + h + 12, game, ui);
}

/** おしりプリプリの猫「!!」→飛んでくる→「よけて！」の絵。cx: 猫のx、y2: 絵の上端 */
export function drawWiggleWarning(ctx, cx, y2, game, ui) {
  const c = ui.colors;
  const t = game.time;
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
