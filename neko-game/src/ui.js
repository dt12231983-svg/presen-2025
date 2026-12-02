// 画面の描画（HUD・帯・アイテムの予告など）。猫やおもちゃの図形は sprites.js
import { CONFIG } from './config.js';
import { drawToy, drawItemShape } from './sprites.js';
import { drawCat } from './catSprite.js';
import { drawCatMarks } from './catMarks.js';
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
  catDrawScale: 1.25, // 猫の絵の大きさ（当たり判定の半径に対する倍率）
  fatigueHint: 0.8, // 飽き倍率がこれ未満で「飽きてきた」を出す
  overlayY: 0.8, // 帯の中心（画面の高さに対する割合）
  overlayH: 160,
};

export function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${UI.font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function drawItems(ctx, game, cfg) {
  const c = UI.colors;
  const blinkOn = Math.sin(game.time * Math.PI * 2 * UI.blinkHz) > 0;
  for (const it of game.items.list) {
    const t = cfg.items.types[it.type];
    if (it.phase === 'warn') {
      // 予告：点滅する円と「！」
      ctx.globalAlpha = blinkOn ? 0.9 : 0.4;
      ctx.strokeStyle = c.warn;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(it.x, it.y, t.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '！', it.x, it.y + 9, 26, c.warn, 'center', 900);
      text(ctx, t.label, it.x, it.y + t.radius + 26, 12, c.warn, 'center', 700);
      ctx.globalAlpha = 1;
      continue;
    }
    if (it.life - it.age < cfg.items.blinkSec && !blinkOn) ctx.globalAlpha = 0.35;
    if (game.near?.id === it.id) {
      ctx.strokeStyle = game.placeMul > 1 ? c.place : c.sub;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(it.x, it.y, t.nearRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawItemShape(ctx, it, cfg);
    ctx.globalAlpha = 1;
  }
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
  const mul = game.speed / game.cat.baseSpeed;
  text(ctx, `ラウンド ${game.round}　猫の速さ ×${mul.toFixed(2)}`, g.x, 126, 13, c.sub, 'left', 500);
  if (game.excitement.fatigue < UI.fatigueHint) text(ctx, '同じ動きに飽きてきた…', cfg.world.width - g.x, 126, 13, c.warn, 'right', 700);

  // スコアとコンボ
  const sc = game.score;
  text(ctx, `${Math.round(sc.raw)} 点`, cfg.world.width - g.x, 172, 30, c.text, 'right', 900);
  text(ctx, `合計 ${game.totalScore}`, cfg.world.width - g.x, 194, 13, c.sub, 'right', 500);
  if (sc.combo > 0) {
    text(ctx, `${sc.combo} コンボ`, g.x, 168, 24, c.gaugeHigh, 'left', 900);
    text(ctx, `×${sc.comboMul.toFixed(1)}`, g.x, 192, 16, c.gaugeHigh, 'left', 700);
  }

  // 場所倍率・誘惑・物陰
  const types = cfg.items.types;
  if (game.placeMul > 1) text(ctx, `場所 ×${game.placeMul.toFixed(1)}（${types[game.near.type].label}）`, g.x, 218, 15, c.place);
  else if (game.near) text(ctx, `${types[game.near.type].label}の近く（興奮を保つと倍率）`, g.x, 218, 13, c.sub, 'left', 500);
  if (game.hide.hidden) text(ctx, 'じゃらしを隠し中…', cfg.world.width - g.x, 218, 13, c.sub, 'right', 500);
  else if (game.lure) text(ctx, `！ ${types[game.lure.type].label}が気になってる`, cfg.world.width - g.x, 218, 15, c.warn, 'right', 900);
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

function overlay(ctx, cfg, title, sub) {
  const { width, height } = cfg.world;
  ctx.fillStyle = UI.colors.overlay;
  const cy = height * UI.overlayY;
  ctx.fillRect(0, cy - UI.overlayH / 2, width, UI.overlayH);
  text(ctx, title, width / 2, cy - 6, 36, UI.colors.white, 'center', 900);
  text(ctx, sub, width / 2, cy + 40, 18, UI.colors.white, 'center', 500);
}

/** 座り込み中の吹き出し */
function drawSitBubble(ctx, game, cfg) {
  const { x, y } = game.cat;
  const r = cfg.cat.radius * game.age.size * UI.catDrawScale;
  const sit = game.age.sit;
  ctx.fillStyle = UI.colors.bubble;
  ctx.beginPath();
  ctx.roundRect(x - 80, y - r - 62, 160, 40, 12);
  ctx.fill();
  text(ctx, game.age.lines.sit, x, y - r - 36, 15, UI.colors.text, 'center');
  // 復帰までの進み具合
  const p = Math.min(1, game.sit.inSec / sit.recoverSec);
  ctx.fillStyle = UI.colors.gaugeBg;
  ctx.fillRect(x - 60, y - r - 16, 120, 6);
  ctx.fillStyle = UI.colors.place;
  ctx.fillRect(x - 60, y - r - 16, 120 * p, 6);
  text(ctx, `ちょうどいい速さ（${sit.minSpeed}〜${sit.maxSpeed}）で動かすと復帰`, x, y + r + 22, 12, UI.colors.sub, 'center', 500);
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
  ctx.fillStyle = UI.colors.floor;
  ctx.fillRect(0, height * 0.18, width, height * 0.82);

  const sitting = game.sit.sitting;
  const radius = cfg.cat.radius * game.age.size * UI.catDrawScale; // 見た目だけ大きく（当たり判定は変えない）
  const playing = game.phase === 'play';
  const lure = playing ? game.lure : null;
  const mood = playing || game.phase === 'ready' ? game.mood ?? 0 : 1;
  const lookAt = lure ?? game.toy;
  drawCat(ctx, game.cat, { radius, age: game.ageKey, coat: game.coat, sitting, mood, time: game.time, lookAt });
  drawToy(ctx, game.toy, game.setup.toy, cfg);
  drawItems(ctx, game, cfg); // じゃらし・猫の上に描いて「物陰」「箱に入る」に見せる
  if (playing) {
    const marks = { lure, lureAge: game.time - game.lureSince, mood, matched: game.matched, sitting, time: game.time };
    drawCatMarks(ctx, game.cat, radius, game.ageKey, marks);
  }
  drawHud(ctx, game, cfg);
  if (sitting && game.phase === 'play') drawSitBubble(ctx, game, cfg);

  if (game.phase === 'ready') overlay(ctx, cfg, `ラウンド ${game.round}`, 'タップ・ドラッグでじゃらしを動かそう');
  if (game.phase === 'result') drawResult(ctx, game, cfg);
  if (game.phase === 'gameover') drawGameOver(ctx, game, cfg);
}
