// ラウンドのリザルトとゲーム終了画面の描画
import { CONFIG } from './config.js';
import { drawCat } from './catSprite.js';
import { UI, text } from './ui.js';
import { emoji } from './icons.js';

const MOOD_FACE = { low: 0, mid: 2, high: 3 }; // リザルトの台詞→猫の表情

/** ラウンドの猫たちを横に並べて描く（3匹なら少し小さく） */
function drawCatsRow(ctx, game, cx, y, mood, sitting = false) {
  const cats = game.cats;
  const gap = RESULT.catGap;
  const k = cats.length > 1 ? RESULT.multiScale : 1;
  cats.forEach((cat, i) => {
    const x = cx + (i - (cats.length - 1) / 2) * gap;
    const radius = RESULT.catR * cat.size * k;
    drawCat(ctx, { x, y, facing: 1 }, {
      radius, age: cat.ageKey, coat: cat.coat, sitting, mood: MOOD_FACE[mood], time: game.time,
      lookAt: { x: x + 100, y: y + 10 },
    });
  });
}

export const RESULT = {
  panel: { x: 30, y: 340, w: 420, h: 410, r: 24 }, // 右下のミュートボタンに重ねない
  over: { x: 30, y: 120, w: 420, h: 600, r: 28 },
  catR: 38,
  catGap: 120, // 3匹並べるときの間隔
  multiScale: 0.75,
};

/** 秒 → m:ss */
export function formatTime(sec) {
  const s = Math.ceil(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function panel(ctx, p) {
  ctx.fillStyle = UI.colors.overlay;
  ctx.fillRect(0, 0, CONFIG.world.width, CONFIG.world.height);
  ctx.fillStyle = UI.colors.white;
  ctx.beginPath();
  ctx.roundRect(p.x, p.y, p.w, p.h, p.r);
  ctx.fill();
}

function bubble(ctx, str, cx, y) {
  ctx.font = `700 16px ${UI.font}`;
  const w = Math.min(380, ctx.measureText(str).width + 40);
  ctx.fillStyle = UI.colors.floor;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, y - 26, w, 40, 14);
  ctx.fill();
  text(ctx, str, cx, y, 16, UI.colors.text, 'center');
}

/** ラウンドのリザルト：得点・コンボ最高・残りスタミナ・猫の台詞 */
export function drawResult(ctx, game, cfg = CONFIG) {
  const c = UI.colors;
  const p = RESULT.panel;
  const cx = p.x + p.w / 2;
  const r = game.lastResult;
  panel(ctx, p);
  const title = r.reason === 'timeout' ? 'タイムアップ！' : game.age.lines.caught;
  text(ctx, title, cx, p.y + 56, 28, c.text, 'center', 900);
  text(ctx, `${r.roundScore} 点`, cx, p.y + 146, 48, c.gaugeHigh, 'center', 900);
  text(ctx, `🔥${r.maxCombo}　　Σ ${game.totalScore}`, cx, p.y + 186, 16, c.text, 'center', 900);
  const pen = r.reason === 'caught' ? `  −${cfg.stamina.caughtPenaltySec}` : '';
  emoji(ctx, '⏱️', cx - 60, p.y + 208, 16);
  text(ctx, `${formatTime(r.stamina)}${pen}`, cx - 46, p.y + 214, 15, r.reason === 'caught' ? c.warn : c.sub, 'left', 900);
  drawCatsRow(ctx, game, cx, p.y + 290, r.mood);
  bubble(ctx, game.age.lines[r.mood], cx, p.y + 366);
  text(ctx, game.stamina > 0 ? '👆 ▶' : '👆 🏆', cx, p.y + p.h - 14, 18, c.sub, 'center', 900);
}

/** ゲーム終了：合計・ハイスコア */
export function drawGameOver(ctx, game) {
  const c = UI.colors;
  const p = RESULT.over;
  const cx = p.x + p.w / 2;
  const g = game.gameResult;
  panel(ctx, p);
  text(ctx, 'おしまい', cx, p.y + 64, 34, c.text, 'center', 900);
  text(ctx, `R${g.rounds}`, cx, p.y + 104, 16, c.sub, 'center', 900);
  text(ctx, `${g.total} 点`, cx, p.y + 214, 56, c.gaugeHigh, 'center', 900);
  if (g.isNewRecord) text(ctx, '👑 NEW!', cx, p.y + 256, 24, c.fav, 'center', 900);
  else text(ctx, `👑 ${game.highScore}`, cx, p.y + 256, 18, c.sub, 'center', 900);
  text(ctx, `🔥${g.bestCombo}`, cx, p.y + 288, 16, c.text, 'center', 900);
  drawCatsRow(ctx, game, cx, p.y + 380, g.mood, g.mood === 'low');
  bubble(ctx, game.age.lines[g.mood], cx, p.y + 470);
  text(ctx, '👆 🏠', cx, p.y + p.h - 22, 20, c.sub, 'center', 900);
}
