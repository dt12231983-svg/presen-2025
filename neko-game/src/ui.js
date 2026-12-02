// 描画（仮図形）。素材はステップ7で差し替える
import { CONFIG } from './config.js';

export const UI = {
  colors: {
    bg: '#fdf6ec',
    floor: '#f3e3cc',
    cat: '#e8a65a',
    catDark: '#b8742e',
    eye: '#2b2118',
    pink: '#f29aa6',
    stick: '#8a6a45',
    toy: '#ff7aa8',
    text: '#3d2c1e',
    sub: '#7a6552',
    gaugeBg: '#ead8c0',
    gaugeLow: '#f5c26b',
    gaugeHigh: '#ef5b5b',
    overlay: 'rgba(61, 44, 30, 0.55)',
    white: '#ffffff',
  },
  font: '"Hiragino Maru Gothic ProN", "Noto Sans JP", system-ui, sans-serif',
  gauge: { x: 24, y: 24, w: 432, h: 22 },
  overlayY: 0.8, // 帯の中心（画面の高さに対する割合）
  overlayH: 160,
};

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${UI.font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function drawCat(ctx, cat, toy, cfg) {
  const r = cfg.cat.radius;
  const c = UI.colors;
  ctx.save();
  ctx.translate(cat.x, cat.y);
  // しっぽ
  ctx.strokeStyle = c.catDark;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-cat.facing * r * 0.8, r * 0.5);
  ctx.quadraticCurveTo(-cat.facing * r * 1.6, r * 0.2, -cat.facing * r * 1.3, -r * 0.6);
  ctx.stroke();
  // 耳
  ctx.fillStyle = c.cat;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * r * 0.85, -r * 0.35);
    ctx.lineTo(s * r * 0.65, -r * 1.25);
    ctx.lineTo(s * r * 0.15, -r * 0.8);
    ctx.fill();
  }
  // 顔
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // 目（じゃらしを見る）
  const a = Math.atan2(toy.y - cat.y, toy.x - cat.x);
  for (const s of [-1, 1]) {
    ctx.fillStyle = c.white;
    ctx.beginPath();
    ctx.arc(s * r * 0.38, -r * 0.1, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.eye;
    ctx.beginPath();
    ctx.arc(s * r * 0.38 + Math.cos(a) * r * 0.08, -r * 0.1 + Math.sin(a) * r * 0.08, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  // 鼻
  ctx.fillStyle = c.pink;
  ctx.beginPath();
  ctx.arc(0, r * 0.22, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawToy(ctx, toy, cfg) {
  const c = UI.colors;
  const { width, height } = cfg.world;
  ctx.strokeStyle = c.stick;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(width + 20, height * 0.55);
  ctx.quadraticCurveTo((toy.x + width) / 2, toy.y - 60, toy.x, toy.y);
  ctx.stroke();
  ctx.fillStyle = c.toy;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(toy.x + Math.cos(a) * 7, toy.y + Math.sin(a) * 7, cfg.toy.radius * 0.7, 5, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, game, cfg) {
  const c = UI.colors;
  const g = UI.gauge;
  const v = game.excitement.value / cfg.excitement.max;
  ctx.fillStyle = c.gaugeBg;
  ctx.fillRect(g.x, g.y, g.w, g.h);
  const grad = ctx.createLinearGradient(g.x, 0, g.x + g.w, 0);
  grad.addColorStop(0, c.gaugeLow);
  grad.addColorStop(1, c.gaugeHigh);
  ctx.fillStyle = grad;
  ctx.fillRect(g.x, g.y, g.w * v, g.h);
  text(ctx, `興奮度 ${Math.round(game.excitement.value)}`, g.x + 8, g.y + 16, 14, c.text);
  const arrow = game.excitement.delta > 0 ? '▲' : game.excitement.delta < 0 ? '▼' : '';
  text(ctx, arrow, g.x + g.w - 8, g.y + 16, 14, c.text, 'right');

  const labels = cfg.patternLabels;
  const favs = game.favorites.map((f) => labels[f]).join('・');
  text(ctx, `${game.age.name}（${game.age.label}）の得意な動き：${favs}`, g.x, 76, 15, c.text);
  const ev = game.eval;
  const now = ev?.dominant ? labels[ev.dominant] : ev && !ev.moving ? '止まっている' : '—';
  text(ctx, `いまの動き：${now}　一致度 ${Math.round((ev?.match ?? 0) * 100)}%`, g.x, 100, 14, c.sub, 'left', 500);
  const mul = game.speed / game.cat.baseSpeed;
  const fat = game.excitement.fatigue < 1 ? `　飽き ×${game.excitement.fatigue.toFixed(2)}` : '';
  text(ctx, `猫の速さ ×${mul.toFixed(2)}${fat}　ラウンド ${game.round}`, g.x, 122, 14, c.sub, 'left', 500);

  // スコアとコンボ
  const sc = game.score;
  text(ctx, `${Math.floor(sc.raw)} 点`, cfg.world.width - g.x, 172, 30, c.text, 'right', 900);
  text(ctx, `合計 ${game.totalScore}`, cfg.world.width - g.x, 194, 13, c.sub, 'right', 500);
  if (sc.combo > 0) {
    text(ctx, `${sc.combo} コンボ`, g.x, 168, 24, c.gaugeHigh, 'left', 900);
    text(ctx, `×${sc.comboMul.toFixed(1)}`, g.x, 192, 16, c.gaugeHigh, 'left', 700);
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

export function draw(ctx, game, cfg = CONFIG) {
  const { width, height } = cfg.world;
  ctx.fillStyle = UI.colors.bg;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = UI.colors.floor;
  ctx.fillRect(0, height * 0.18, width, height * 0.82);

  drawCat(ctx, game.cat, game.toy, cfg);
  drawToy(ctx, game.toy, cfg);
  drawHud(ctx, game, cfg);

  if (game.phase === 'ready') overlay(ctx, cfg, `ラウンド ${game.round}`, 'タップ・ドラッグでじゃらしを動かそう');
  if (game.phase === 'caught') {
    const r = game.lastResult;
    overlay(ctx, cfg, 'つかまえたにゃ！', `得点 ${r.roundScore}（最高 ${r.maxCombo} コンボ）／合計 ${game.totalScore}`);
    text(ctx, 'タップで次のラウンドへ', width / 2, height * UI.overlayY + 66, 14, UI.colors.white, 'center', 500);
  }
}
