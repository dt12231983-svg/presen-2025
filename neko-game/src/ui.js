// 画面の描画（HUD・帯・ボタン）。部屋（猫・じゃらし・タワー）は scene.js、老猫のメーターは meter.js
import { CONFIG } from './config.js';
import { drawField } from './scene.js';
import { drawSpeedMeter, drawSitBubbles } from './meter.js';
import { drawTitle } from './title.js';
import { drawResult, drawGameOver, formatTime } from './result.js';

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
  gauge: { x: 24, y: 24, w: 432, h: 22 },
  stamina: { x: 96, y: 7, w: 360, h: 9, lowSec: 30 }, // lowSec 以下で赤くする
  mute: { x: 452, y: 776, r: 20 }, // ミュートボタン（右下）
  chip: { y: 80, h: 26, padX: 10, gap: 6, labelW: 74 }, // 得意な動きの札
  hudH: 130, // HUD の高さ（この下が部屋）
  fatigueHint: 0.8, // 飽き倍率がこれ未満で「飽きてきた」を出す
};

export function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${UI.font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function drawStamina(ctx, game, cfg) {
  const c = UI.colors;
  const s = UI.stamina;
  const low = game.stamina <= s.lowSec;
  text(ctx, `スタミナ ${formatTime(game.stamina)}`, UI.gauge.x, s.y + 9, 11, low ? c.warn : c.sub, 'left', 700);
  ctx.fillStyle = c.gaugeBg;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.fillStyle = low ? c.warn : c.place;
  ctx.fillRect(s.x, s.y, (s.w * game.stamina) / cfg.stamina.totalSec, s.h);
}

function drawHud(ctx, game, cfg) {
  const c = UI.colors;
  const g = UI.gauge;
  drawStamina(ctx, game, cfg);
  const v = game.excitement.value / cfg.excitement.max;
  ctx.fillStyle = c.gaugeBg;
  ctx.fillRect(g.x, g.y, g.w, g.h);
  const grad = ctx.createLinearGradient(g.x, 0, g.x + g.w, 0);
  grad.addColorStop(0, c.gaugeLow);
  grad.addColorStop(1, c.gaugeHigh);
  ctx.fillStyle = grad;
  ctx.fillRect(g.x, g.y, g.w * v, g.h);
  const moodLabel = cfg.excitement.moodLabels[game.mood ?? 0];
  text(ctx, `興奮度 ${Math.round(game.excitement.value)}　${moodLabel}`, g.x + 8, g.y + 16, 14, c.text);
  const arrow = game.excitement.delta > 0 ? '▲' : game.excitement.delta < 0 ? '▼' : '';
  text(ctx, arrow, g.x + g.w - 8, g.y + 16, 14, c.text, 'right');

  const labels = cfg.patternLabels;
  const setup = game.setup;
  const toyLabel = cfg.toys[setup.toy].label;
  text(ctx, `${game.age.name}（${game.age.label}）× ${toyLabel}`, g.x, 70, 15, c.text);
  if (setup.isFavoriteToy) text(ctx, '★好きなおもちゃ！', cfg.world.width - g.x, 70, 14, c.fav, 'right');
  else text(ctx, `好きなおもちゃ：${cfg.toys[setup.favoriteToy].label}`, cfg.world.width - g.x, 70, 12, c.sub, 'right', 500);
  drawFavorites(ctx, game, cfg);
  text(ctx, `ラウンド ${game.round}　猫の速さ ×${game.speedMul.toFixed(2)}`, g.x, 126, 13, c.sub, 'left', 500);
  if (game.excitement.fatigue < UI.fatigueHint) text(ctx, '同じ動きに飽きてきた…', cfg.world.width - g.x, 126, 13, c.warn, 'right', 700);

  // スコアとコンボ
  const sc = game.score;
  const y0 = game.cats.some((cat) => cat.age.sit) ? 30 : 0; // 老猫のメーターの分だけ下げる
  text(ctx, `${Math.round(sc.raw)} 点`, cfg.world.width - g.x, 172 + y0, 30, c.text, 'right', 900);
  text(ctx, `合計 ${game.totalScore}`, cfg.world.width - g.x, 194 + y0, 13, c.sub, 'right', 500);
  if (sc.combo > 0) {
    text(ctx, `${sc.combo} コンボ`, g.x, 168 + y0, 24, c.gaugeHigh, 'left', 900);
    text(ctx, `×${sc.comboMul.toFixed(1)}`, g.x, 192 + y0, 16, c.gaugeHigh, 'left', 700);
  }

  // 場所倍率・誘惑・物陰
  const types = cfg.items.types;
  const y1 = 218 + y0;
  if (game.placeMul > 1) text(ctx, `場所 ×${game.placeMul.toFixed(1)}（${types[game.near.type].label}）`, g.x, y1, 15, c.place);
  else if (game.near) text(ctx, `${types[game.near.type].label}の近く（興奮を保つと倍率）`, g.x, y1, 13, c.sub, 'left', 500);
  const lured = game.cats.find((cat) => cat.lure);
  if (game.hide.hidden) text(ctx, 'じゃらしを隠し中…', cfg.world.width - g.x, y1, 13, c.sub, 'right', 500);
  else if (lured) text(ctx, `！ ${types[lured.lure.type].label}が気になってる`, cfg.world.width - g.x, y1, 15, c.warn, 'right', 900);
}

/** 得意な動き。今できている動きは色付きで光る（一致度の数字の代わり） */
function drawFavorites(ctx, game, cfg) {
  const c = UI.colors;
  const ch = UI.chip;
  text(ctx, '得意な動き', UI.gauge.x, ch.y + 18, 13, c.sub, 'left', 700);
  let x = UI.gauge.x + ch.labelW;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 10);
  for (const f of game.favorites) {
    const label = `${cfg.patternLabels[f]}${game.boosts[f] ? '◎' : ''}`; // ◎＝おもちゃの得意技
    ctx.font = `700 13px ${UI.font}`;
    const w = ctx.measureText(label).width + ch.padX * 2;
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
      ctx.strokeStyle = c.sub;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    text(ctx, label, x + w / 2, ch.y + 18, 13, on ? c.white : c.text, 'center', 700);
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
  text(ctx, '縦向きで遊んでね', width / 2, height / 2, 32, UI.colors.white, 'center', 900);
  text(ctx, '画面を回転すると続きから遊べます', width / 2, height / 2 + 40, 16, UI.colors.white, 'center', 500);
}

/** view: { muted, landscape, fps } など、ゲームの外の状態 */
export function draw(ctx, game, cfg = CONFIG, view = {}) {
  drawScene(ctx, game, cfg);
  drawMuteButton(ctx, view.muted);
  if (view.fps != null) text(ctx, `${Math.round(view.fps)} fps`, 8, cfg.world.height - 8, 12, UI.colors.sub, 'left', 700);
  if (view.landscape) drawRotateHint(ctx, cfg);
}

function drawScene(ctx, game, cfg) {
  const { width, height } = cfg.world;
  ctx.fillStyle = UI.colors.bg;
  ctx.fillRect(0, 0, width, height);
  if (game.phase === 'title') return drawTitle(ctx, game, cfg);

  drawField(ctx, game, cfg, { colors: UI.colors, text, blinkHz: UI.blinkHz });
  ctx.fillStyle = UI.colors.bg;
  ctx.fillRect(0, 0, width, UI.hudH);
  drawHud(ctx, game, cfg);
  if (game.phase === 'play') {
    drawSpeedMeter(ctx, game, cfg);
    drawSitBubbles(ctx, game, cfg);
  }
  if (game.phase === 'ready') drawControlHint(ctx, game, cfg);
  if (game.phase === 'result') drawResult(ctx, game, cfg);
  if (game.phase === 'gameover') drawGameOver(ctx, game, cfg);
}

/** ラウンド開始前：操作のしかた（上のほうを触る） */
function drawControlHint(ctx, game, cfg) {
  const { width } = cfg.world;
  const k = cfg.control;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(0, k.top, width, k.bottom - k.top);
  ctx.strokeStyle = UI.colors.fav;
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(4, k.top, width - 8, k.bottom - k.top);
  ctx.setLineDash([]);
  text(ctx, `ラウンド ${game.round}`, width / 2, k.top + 60, 34, UI.colors.text, 'center', 900);
  text(ctx, 'このあたりを触って操作（じゃらしは指の下）', width / 2, k.top + 104, 16, UI.colors.text, 'center', 700);
  const lines = ['タップ／ドラッグ：移動', 'すばやく2回タップ：引き上げて猫をジャンプ', '長押し：その場で小刻みにゆらす', 'おしりプリプリ「!!」のあとは飛びかかってくる！'];
  lines.forEach((l, i) => text(ctx, l, width / 2, k.top + 140 + i * 26, 14, UI.colors.sub, 'center', 700));
}
