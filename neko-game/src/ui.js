// 画面の描画（HUD・帯・ボタン）。部屋（猫・じゃらし・タワー）は scene.js、老猫のメーターは meter.js
import { CONFIG } from './config.js';
import { drawField } from './scene.js';
import { drawSpeedMeter, drawSitBubbles } from './meter.js';
import { drawTitle } from './title.js';
import { drawResult, drawGameOver } from './result.js';
import { emoji, drawPatternIcon, drawToyIcon, drawItemIcon } from './icons.js';
import { drawTutorial, tutorialSkipHit } from './tutorialView.js';
import { drawControlHint, drawGiveUpButton, drawSpecialButton, drawCountdown } from './hint.js';

export { giveUpHit, specialHit } from './hint.js';
export { tutorialSkipHit };

export const UI = {
  colors: {
    bg: '#fdf6ec',
    floor: '#f3e3cc',
    text: '#3d2c1e',
    sub: '#7a6552',
    gaugeBg: '#ead8c0',
    gaugeLow: '#f5c26b',
    gaugeHigh: '#ef5b5b',
    overlay: 'rgba(61, 44, 30, 0.55)',
    white: '#ffffff',
    warn: '#ef5b5b',
    place: '#3fa66b',
    fav: '#d9822b',
    bubble: '#ffffff',
  },
  blinkHz: 6, // 消える前・予告の点滅の速さ
  font: '"Hiragino Maru Gothic ProN", "Noto Sans JP", system-ui, sans-serif',
  gauge: { x: 24, y: 24, w: 432, h: 22, heartW: 30 },
  timer: { x: 48, y: 8, w: 408, h: 9, lowSec: 10 }, // ラウンドの残り時間。lowSec 以下で赤くする
  mute: { x: 452, y: 776, r: 20 }, // ミュートボタン（右下）
  chip: { y: 84, h: 30, w: 52, gap: 8, labelW: 60 }, // 得意な動きの札（絵）
  hudH: 130, // HUD の高さ（この下が部屋）
  fatigueHint: 0.8, // 飽き倍率がこれ未満で「飽きてきた」を出す
};

export function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${UI.font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

/** このラウンドの残り時間。✨の目印＝必殺技がたまるところ */
function drawTimer(ctx, game, cfg) {
  const c = UI.colors;
  const s = UI.timer;
  const low = game.timeLeft <= s.lowSec;
  emoji(ctx, '⏱️', UI.gauge.x + 8, s.y + 5, 13);
  ctx.fillStyle = c.gaugeBg;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = low ? c.warn : c.place;
  ctx.fillRect(s.x, s.y, (s.w * game.timeLeft) / cfg.round.sec, s.h);
  const mx = s.x + (s.w * (cfg.round.sec - cfg.special.chargeSec)) / cfg.round.sec;
  ctx.fillStyle = c.text;
  ctx.fillRect(mx - 1, s.y - 2, 2, s.h + 4);
  if (!game.special.used) emoji(ctx, '✨', mx, s.y + s.h + 6, 11);
}

/** 上の帯：時間・興奮ゲージ（ハート）・おもちゃ・得意な動き（絵）。文字は少なく */
function drawHud(ctx, game, cfg) {
  const c = UI.colors;
  const g = UI.gauge;
  const W = cfg.world.width;
  drawTimer(ctx, game, cfg);
  const v = game.excitement.value / cfg.excitement.max;
  const gx = g.x + g.heartW;
  const gw = g.w - g.heartW;
  ctx.fillStyle = c.gaugeBg;
  ctx.beginPath();
  ctx.roundRect(gx, g.y, gw, g.h, g.h / 2);
  ctx.fill();
  const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
  grad.addColorStop(0, c.gaugeLow);
  grad.addColorStop(1, c.gaugeHigh);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(gx, g.y, Math.max(g.h, gw * v), g.h, g.h / 2);
  ctx.fill();
  const beat = 1 + 0.12 * (game.mood ?? 0) * Math.max(0, Math.sin(game.time * (4 + 3 * (game.mood ?? 0))));
  emoji(ctx, '❤️', g.x + 12, g.y + g.h / 2 + 1, 22 * beat);
  const arrowMark = game.excitement.delta > 0 ? '▲' : game.excitement.delta < 0 ? '▼' : '';
  text(ctx, arrowMark, gx + gw - 8, g.y + 16, 14, c.white, 'right');

  // おもちゃ（好きなおもちゃなら★）。好きじゃなければ右に「❤️＝好きなおもちゃ」
  const setup = game.setup;
  const ty = UI.chip.y + UI.chip.h / 2;
  drawToyIcon(ctx, setup.toy, g.x + 16, ty, 1, cfg);
  if (setup.isFavoriteToy) emoji(ctx, '⭐', g.x + 40, ty - 10, 16);
  drawFavorites(ctx, game, cfg);
  if (!setup.isFavoriteToy) {
    ctx.globalAlpha = 0.6;
    drawToyIcon(ctx, setup.favoriteToy, W - g.x - 14, ty, 0.8, cfg);
    ctx.globalAlpha = 1;
    emoji(ctx, '❤️', W - g.x - 40, ty, 14);
  }
  text(ctx, `R${game.round}/${cfg.round.count}`, W - g.x, 70, 14, c.sub, 'right', 900);
  if (game.excitement.fatigue < UI.fatigueHint) emoji(ctx, '🥱', W - g.x - 40, 64, 20);

  // スコアとコンボ
  const sc = game.score;
  const y0 = game.cats.some((cat) => cat.age.sit) ? 46 : 0; // 老猫のメーターの分だけ下げる
  text(ctx, `${Math.round(sc.raw)}`, W - g.x, 172 + y0, 30, c.text, 'right', 900);
  text(ctx, `Σ ${game.totalScore}`, W - g.x, 194 + y0, 13, c.sub, 'right', 700);
  if (sc.combo > 0) {
    text(ctx, `${sc.combo} コンボ`, g.x, 168 + y0, 24, c.gaugeHigh, 'left', 900);
    text(ctx, `×${sc.comboMul.toFixed(1)}`, g.x, 192 + y0, 16, c.gaugeHigh, 'left', 700);
  }

  // 場所の倍率・気を取られている物・隠し中（絵で）
  const y1 = 214 + y0;
  if (game.placeMul > 1) {
    drawItemIcon(ctx, game.near.type, g.x + 12, y1 - 6, 0.6, cfg);
    text(ctx, `×${game.placeMul.toFixed(1)}`, g.x + 30, y1, 18, c.place, 'left', 900);
  }
  const lured = game.cats.find((cat) => cat.lure);
  if (game.hide.hidden) emoji(ctx, '🙈', W - g.x - 14, y1 - 6, 22);
  else if (lured) {
    text(ctx, '！', W - g.x - 34, y1, 22, c.warn, 'right', 900);
    drawItemIcon(ctx, lured.lure.type, W - g.x - 14, y1 - 6, 0.6, cfg);
  }
}

/** 得意な動きを絵で。今できている動きは色付きで光る（◎＝このおもちゃの得意技） */
function drawFavorites(ctx, game, cfg) {
  const c = UI.colors;
  const ch = UI.chip;
  let x = UI.gauge.x + ch.labelW;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 10);
  for (const f of game.favorites) {
    const w = ch.w;
    const on = game.matched && game.eval?.dominant === f;
    ctx.beginPath();
    ctx.roundRect(x, ch.y, w, ch.h, ch.h / 2);
    if (on) {
      ctx.fillStyle = c.fav;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 210, 63, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.fillStyle = c.white;
      ctx.fill();
      ctx.strokeStyle = c.sub;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    drawPatternIcon(ctx, f, x + w / 2, ch.y + ch.h / 2, ch.h * 0.9, on ? c.white : c.text);
    if (game.boosts[f]) emoji(ctx, '⭐', x + w - 4, ch.y + 2, 12);
    x += w + ch.gap;
  }
}

/** ミュートボタンの当たり判定 */
export function muteHit(pos) {
  const m = UI.mute;
  return Math.hypot(pos.x - m.x, pos.y - m.y) <= m.r;
}

/** スピーカーの形（ミュート中は×） */
function drawMuteButton(ctx, muted) {
  const { x, y, r } = UI.mute;
  const c = UI.colors;
  ctx.fillStyle = c.white;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.text;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 4);
  ctx.lineTo(x - 5, y - 4);
  ctx.lineTo(x + 2, y - 10);
  ctx.lineTo(x + 2, y + 10);
  ctx.lineTo(x - 5, y + 4);
  ctx.lineTo(x - 10, y + 4);
  ctx.fill();
  ctx.strokeStyle = muted ? c.warn : c.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (muted) {
    ctx.moveTo(x + 6, y - 5);
    ctx.lineTo(x + 13, y + 5);
    ctx.moveTo(x + 13, y - 5);
    ctx.lineTo(x + 6, y + 5);
  } else {
    ctx.arc(x + 3, y, 7, -0.8, 0.8);
    ctx.moveTo(x + 13, y - 8);
    ctx.arc(x + 3, y, 12, -0.8, 0.8);
  }
  ctx.stroke();
}

/** 横向きのときの案内 */
function drawRotateHint(ctx, cfg) {
  const { width, height } = cfg.world;
  ctx.fillStyle = UI.colors.overlay;
  ctx.fillRect(0, 0, width, height);
  emoji(ctx, '📱', width / 2, height / 2 - 50, 60);
  text(ctx, '縦向きで遊んでね', width / 2, height / 2 + 30, 28, UI.colors.white, 'center', 900);
}

/** view: { muted, landscape, fps } など、ゲームの外の状態 */
export function draw(ctx, game, cfg = CONFIG, view = {}) {
  drawScene(ctx, game, cfg);
  drawMuteButton(ctx, view.muted);
  if (game.phase === 'ready' || game.phase === 'play') drawGiveUpButton(ctx, view.giveUpArmed, { colors: UI.colors, text });
  if (view.fps != null) text(ctx, `${Math.round(view.fps)} fps`, 8, cfg.world.height - 8, 12, UI.colors.sub, 'left', 700);
  if (view.landscape) drawRotateHint(ctx, cfg);
}

function drawScene(ctx, game, cfg) {
  const { width, height } = cfg.world;
  ctx.fillStyle = UI.colors.bg;
  ctx.fillRect(0, 0, width, height);
  if (game.phase === 'title') return drawTitle(ctx, game, cfg);

  drawField(ctx, game, cfg, { colors: UI.colors, text, emoji, blinkHz: UI.blinkHz });
  ctx.fillStyle = UI.colors.bg;
  ctx.fillRect(0, 0, width, UI.hudH);
  drawHud(ctx, game, cfg);
  if (game.phase === 'play') {
    drawSpeedMeter(ctx, game, cfg);
    drawSitBubbles(ctx, game, cfg);
  }
  const ui = { colors: UI.colors, text };
  if (game.phase === 'ready') drawControlHint(ctx, game, cfg, ui);
  if (game.phase === 'tutorial') drawTutorial(ctx, game, cfg, ui);
  if (game.phase === 'ready' || game.phase === 'play') {
    drawSpecialButton(ctx, game, cfg, ui);
    drawCountdown(ctx, game, cfg, ui);
  }
  if (game.phase === 'result') drawResult(ctx, game, cfg);
  if (game.phase === 'gameover') drawGameOver(ctx, game, cfg);
}
