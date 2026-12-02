// ラウンドのリザルトとゲーム終了画面の描画
import { CONFIG } from './config.js';
import { drawCat } from './catSprite.js';

const MOOD_FACE = { low: 0, mid: 2, high: 3 }; // リザルトの台詞→猫の表情
import { UI, text } from './ui.js';

export const RESULT = {
  panel: { x: 30, y: 340, w: 420, h: 410, r: 24 }, // 右下のミュートボタンに重ねない
  over: { x: 30, y: 120, w: 420, h: 600, r: 28 },
  catR: 38,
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
  text(ctx, `ラウンド ${game.round} の得点`, cx, p.y + 92, 14, c.sub, 'center', 500);
  text(ctx, `${r.roundScore} 点`, cx, p.y + 146, 48, c.gaugeHigh, 'center', 900);
  text(ctx, `最高 ${r.maxCombo} コンボ　／　合計 ${game.totalScore} 点`, cx, p.y + 186, 15, c.text, 'center');
  const pen = r.reason === 'caught' ? `（捕まって −${cfg.stamina.caughtPenaltySec}秒）` : '';
  text(ctx, `残りスタミナ ${formatTime(r.stamina)}${pen}`, cx, p.y + 214, 14, c.sub, 'center', 500);
  drawCat(ctx, { x: cx, y: p.y + 290, facing: 1 }, { radius: RESULT.catR * game.age.size, age: game.ageKey, coat: game.coat, mood: MOOD_FACE[r.mood], time: game.time, lookAt: { x: cx + 100, y: p.y + 300 } });
  bubble(ctx, game.age.lines[r.mood], cx, p.y + 366);
  const next = game.stamina > 0 ? 'タップで次のラウンドへ' : 'タップで結果発表へ';
  text(ctx, next, cx, p.y + p.h - 14, 14, c.sub, 'center', 500);
}

/** ゲーム終了：合計・ハイスコア */
export function drawGameOver(ctx, game) {
  const c = UI.colors;
  const p = RESULT.over;
  const cx = p.x + p.w / 2;
  const g = game.gameResult;
  panel(ctx, p);
  text(ctx, 'おしまい', cx, p.y + 64, 34, c.text, 'center', 900);
  text(ctx, `${game.age.name}（${game.age.label}）と ${g.rounds} ラウンド遊んだ`, cx, p.y + 100, 14, c.sub, 'center', 500);
  text(ctx, '合計スコア', cx, p.y + 150, 16, c.text, 'center');
  text(ctx, `${g.total} 点`, cx, p.y + 214, 56, c.gaugeHigh, 'center', 900);
  if (g.isNewRecord) text(ctx, '★ ハイスコア更新！ ★', cx, p.y + 256, 20, c.fav, 'center', 900);
  else text(ctx, `ハイスコア ${game.highScore} 点`, cx, p.y + 256, 16, c.sub, 'center', 700);
  text(ctx, `最高 ${g.bestCombo} コンボ`, cx, p.y + 288, 15, c.text, 'center');
  drawCat(ctx, { x: cx, y: p.y + 380, facing: 1 }, { radius: RESULT.catR * game.age.size, age: game.ageKey, coat: game.coat, sitting: g.mood === 'low', mood: MOOD_FACE[g.mood], time: game.time, lookAt: { x: cx + 100, y: p.y + 390 } });
  bubble(ctx, game.age.lines[g.mood], cx, p.y + 470);
  text(ctx, 'タップでタイトルへ', cx, p.y + p.h - 22, 15, c.sub, 'center', 500);
}
