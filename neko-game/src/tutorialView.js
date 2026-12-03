// チュートリアルの描画：上の札（絵＋ひとこと）、部屋の中の指の見本、「できた！」、スキップボタン
import { emoji, arrow, drawToyIcon } from './icons.js';
import { drawCat } from './catSprite.js';
import { HINT, drawWiggleWarning } from './hint.js';
import { TUTORIAL_STEPS, tutorialKey } from './tutorial.js';

export const TUT = {
  panel: { x: 8, y: 8, w: 464, h: 186 },
  skip: { x: 346, y: 16, w: 118, h: 38 },
  pic: { x: 86, y: 124 }, // 左の絵のまん中
  textX: 168,
  clear: { y: 420, r: 80 },
};

/** スキップボタンの当たり判定 */
export function tutorialSkipHit(pos) {
  const b = TUT.skip;
  return pos.x >= b.x - 6 && pos.x <= b.x + b.w + 6 && pos.y >= b.y - 6 && pos.y <= b.y + b.h + 6;
}

// 手順ごとのひとこと（2〜3行）。絵が主役なので短く
const LINES = {
  goal: ['ねこを こうふん', 'させよう！', '❤️ MAX → ⭐ たくさん'],
  move: ['タップ・なぞる', 'で うごかす'],
  up: ['すばやく 2回タップ', 'で あげる'],
  down: ['もう一度 2回タップ', 'で おろす'],
  hold: ['おしたまま', 'で ゆらす'],
  special: ['30びょうで ✨たまる', 'おすと じゃらしが きえる', '→ こうふん MAX'],
  dodge: ['!! のあと とんでくる', 'つかまったら おわり'],
};

export function drawTutorial(ctx, game, cfg, ui) {
  const tut = game.tutorial;
  if (!tut) return;
  const key = tutorialKey(tut);
  const c = ui.colors;
  const p = TUT.panel;
  ctx.fillStyle = c.white;
  ctx.strokeStyle = c.fav;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, 18);
  ctx.fill();
  ctx.stroke();
  drawDots(ctx, tut, c);
  drawSkip(ctx, ui);
  drawPicture(ctx, key, game, cfg, ui);
  const lines = LINES[key] ?? [];
  lines.forEach((s, i) => ui.text(ctx, s, TUT.textX, 96 + i * 32, i < 2 ? 22 : 18, i < 2 ? c.text : c.gaugeHigh, 'left', 900));
  if (tut.clearT > 0) return drawClear(ctx, tut, cfg, ui);
  if (key === 'goal' || key === 'special' || key === 'dodge') {
    // 見て覚える手順：タップで次へ（点滅）
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(game.time * 5);
    emoji(ctx, '👆', cfg.world.width / 2 - 70, 236, 26);
    ui.text(ctx, 'タップで つぎへ', cfg.world.width / 2 - 50, 244, 20, c.text, 'left', 900);
    ctx.globalAlpha = 1;
  }
  drawGuide(ctx, key, game, cfg, ui);
}

/** 何番目かの点 */
function drawDots(ctx, tut, c) {
  TUTORIAL_STEPS.forEach((_, i) => {
    ctx.fillStyle = i < tut.step ? c.place : i === tut.step ? c.gaugeHigh : c.gaugeBg;
    ctx.beginPath();
    ctx.arc(30 + i * 20, 34, i === tut.step ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawSkip(ctx, ui) {
  const b = TUT.skip;
  ctx.fillStyle = ui.colors.gaugeBg;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, b.h / 2);
  ctx.fill();
  ui.text(ctx, 'スキップ', b.x + 14, b.y + 26, 17, ui.colors.text, 'left', 900);
  emoji(ctx, '⏭️', b.x + b.w - 20, b.y + b.h / 2, 18);
}

/** 左の絵 */
function drawPicture(ctx, key, game, cfg, ui) {
  const { x, y } = TUT.pic;
  const t = game.time;
  const c = ui.colors;
  const kind = game.setup.toy;
  ctx.strokeStyle = c.text;
  ctx.lineWidth = 3;
  if (key === 'goal') {
    const cat = game.cats[0];
    drawCat(ctx, { x: x - 18, y: y + 40, facing: 1 }, { radius: 26, age: cat.ageKey, coat: cat.coat, mood: 3, time: t, lookAt: { x: x + 40, y: y - 30 } });
    emoji(ctx, '❤️', x + 40, y - 28 - Math.abs(Math.sin(t * 4)) * 8, 30);
  } else if (key === 'move') {
    const mx = x + Math.sin(t * 2.5) * 30;
    emoji(ctx, '👆', mx, y - 36, 34);
    drawToyIcon(ctx, kind, mx, y + 34, 1.1, cfg);
  } else if (key === 'up' || key === 'down') {
    const up = key === 'up';
    emoji(ctx, '👆', x - 34, y - 36, 30);
    ui.text(ctx, '×2', x - 12, y - 28, 22, c.warn, 'left', 900);
    const f = (t * 1.2) % 1;
    drawToyIcon(ctx, kind, x + 30, up ? y + 40 - f * 60 : y - 20 + f * 60, 1, cfg);
    ctx.strokeStyle = c.warn;
    if (up) arrow(ctx, x - 20, y + 44, x - 20, y - 4, 9);
    else arrow(ctx, x - 20, y - 4, x - 20, y + 44, 9);
  } else if (key === 'hold') {
    emoji(ctx, '👆', x, y - 36, 34);
    ctx.strokeStyle = c.fav;
    ctx.beginPath();
    ctx.arc(x, y - 36, 26, -Math.PI / 2, -Math.PI / 2 + ((t * 1.5) % 1) * Math.PI * 2);
    ctx.stroke();
    drawToyIcon(ctx, kind, x + Math.sin(t * 40) * 6, y + 30, 1.1, cfg);
  } else if (key === 'special') {
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(x, y, 38 * (1 + 0.06 * Math.sin(t * 8)), 0, Math.PI * 2);
    ctx.fill();
    emoji(ctx, '✨', x, y, 38);
  } else if (key === 'dodge') {
    emoji(ctx, '💨', x, y, 56);
  }
}

/** 部屋の中に出す見本（指の動き・押す場所） */
function drawGuide(ctx, key, game, cfg, ui) {
  const W = cfg.world.width;
  const t = game.time;
  const c = ui.colors;
  const k = cfg.control;
  const gy = (k.top + k.bottom) / 2 + 40;
  ctx.globalAlpha = 0.85;
  if (key === 'move') {
    const f = Math.sin(t * 2);
    ctx.strokeStyle = c.fav;
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 120, gy);
    ctx.lineTo(W / 2 + 120, gy);
    ctx.stroke();
    ctx.setLineDash([]);
    emoji(ctx, '👆', W / 2 + f * 120, gy + 20, 44);
  } else if (key === 'up' || key === 'down') {
    const tap = (t * 1.6) % 1 < 0.35;
    emoji(ctx, '👆', W / 2, gy + (tap ? 26 : 20), tap ? 40 : 44);
    if (tap) {
      ctx.strokeStyle = c.warn;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2 - 8, gy, 22, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (key === 'hold') {
    // 押している間、じゃらしのまわりの輪が満ちていく
    const tut = game.tutorial;
    const sx = game.toy.x - game.camX;
    ctx.strokeStyle = c.gaugeBg;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(sx, game.toy.y, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = c.place;
    ctx.beginPath();
    ctx.arc(sx, game.toy.y, 40, -Math.PI / 2, -Math.PI / 2 + Math.min(1, tut.holdT / cfg.tutorial.holdSec) * Math.PI * 2);
    ctx.stroke();
    if (!game.toy.shaking) emoji(ctx, '👆', W / 2, gy + 20, 44);
  } else if (key === 'special') {
    // 下のまん中のボタンを指す
    const b = HINT.special;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * (1 + 0.08 * Math.sin(t * 8)), 0, Math.PI * 2);
    ctx.fill();
    emoji(ctx, '✨', b.x, b.y, 30);
    emoji(ctx, '👇', b.x, b.y - 66 + Math.sin(t * 6) * 8, 40);
  } else if (key === 'dodge') {
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.white;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 150, 290, 300, 110, 16);
    ctx.fill();
    drawWiggleWarning(ctx, W / 2 - 90, 320, game, ui);
  }
  ctx.globalAlpha = 1;
}

/** 「できた！」 */
function drawClear(ctx, tut, cfg, ui) {
  const W = cfg.world.width;
  const k = TUT.clear;
  const f = 1 - tut.clearT / cfg.tutorial.clearSec; // 0→1
  const s = f < 0.2 ? 0.6 + f * 2 : 1;
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = ui.colors.white;
  ctx.beginPath();
  ctx.arc(W / 2, k.y, k.r * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  emoji(ctx, '👍', W / 2, k.y - 14, 60 * s);
  ui.text(ctx, 'できた！', W / 2, k.y + 50, 24 * s, ui.colors.place, 'center', 900);
}
