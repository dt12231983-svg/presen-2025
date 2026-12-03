// 部屋の描画（横から見た部屋・キャットタワー・アイテム・猫・じゃらし・浮かぶ文字）。部屋の座標で描き、カメラで横にずらす
import { CONFIG } from './config.js';
import { drawToy, drawItemShape } from './sprites.js';
import { drawCat } from './catSprite.js';
import { drawCatMarks, catHeadTop } from './catMarks.js';
import { speedZone } from './cat.js';

export const SCENE = {
  colors: {
    wall: '#fbefdc',
    wallStripe: 'rgba(214, 186, 150, 0.18)',
    window: '#cfe8f5',
    windowFrame: '#e6d2b5',
    floor: '#d9b48a',
    floorLine: '#c49a6c',
    post: '#cdb08a',
    postLine: '#a88a5c',
    cushion: '#f4d9c6',
    cushionLine: '#c9a58f',
    base: '#b98c5d',
    popup: '#d9822b',
    arrow: 'rgba(61, 44, 30, 0.6)',
    finger: 'rgba(255, 255, 255, 0.55)',
    zone: { slow: '#9aa7b5', ok: '#3fa66b', fast: '#ef5b5b' },
    trail: '#ff9f43', // 老猫がいないときの軌跡の色
  },
  stripeGap: 60,
  windows: [150, 600, 1050], // 窓の位置（x）
  catDrawScale: 1.25, // 猫の絵の大きさ（当たり判定の半径に対する倍率）
  trailSec: 0.5, // じゃらしの軌跡の長さ（老猫がいるときは速さで色分け）
};

const C = SCENE.colors;

function drawRoom(ctx, game, cfg) {
  const F = cfg.field;
  const { height } = cfg.world;
  ctx.fillStyle = C.wall;
  ctx.fillRect(0, F.top, F.width, F.floorY - F.top);
  ctx.fillStyle = C.wallStripe;
  for (let x = 0; x < F.width; x += SCENE.stripeGap) ctx.fillRect(x, F.top, SCENE.stripeGap / 2, F.floorY - F.top);
  for (const wx of SCENE.windows) {
    ctx.fillStyle = C.windowFrame;
    ctx.fillRect(wx - 70, F.top + 90, 140, 150);
    ctx.fillStyle = C.window;
    ctx.fillRect(wx - 60, F.top + 100, 56, 130);
    ctx.fillRect(wx + 4, F.top + 100, 56, 130);
  }
  ctx.fillStyle = C.floor;
  ctx.fillRect(0, F.floorY, F.width, height - F.floorY);
  ctx.strokeStyle = C.floorLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, F.floorY + 1);
  ctx.lineTo(F.width, F.floorY + 1);
  for (let x = 40; x < F.width; x += 160) {
    ctx.moveTo(x, F.floorY + 30);
    ctx.lineTo(x + 120, F.floorY + 30);
  }
  ctx.stroke();
}

function drawTowers(ctx, game, cfg) {
  const F = cfg.field;
  F.towers.forEach((t, ti) => {
    const plats = game.plats.filter((p) => p.tower === ti);
    const topY = Math.min(...plats.map((p) => p.y));
    ctx.fillStyle = C.base;
    ctx.fillRect(t.x - 70, F.floorY - 12, 140, 12);
    // 麻縄を巻いた柱
    ctx.fillStyle = C.post;
    ctx.fillRect(t.x - 10, topY, 20, F.floorY - topY);
    ctx.strokeStyle = C.postLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = topY + 6; y < F.floorY - 12; y += 7) {
      ctx.moveTo(t.x - 10, y);
      ctx.lineTo(t.x + 10, y + 3);
    }
    ctx.stroke();
    for (const p of plats) {
      // 段の柱（中心からずれた段）
      if (Math.abs((p.x1 + p.x2) / 2 - t.x) > 12) {
        ctx.fillStyle = C.post;
        ctx.fillRect((p.x1 + p.x2) / 2 - 6, p.y, 12, 30);
      }
      ctx.fillStyle = C.cushion;
      ctx.strokeStyle = C.cushionLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(p.x1, p.y, p.x2 - p.x1, 14, 7);
      ctx.fill();
      ctx.stroke();
    }
  });
}

function drawItems(ctx, game, cfg, ui) {
  const blinkOn = Math.sin(game.time * Math.PI * 2 * ui.blinkHz) > 0;
  for (const it of game.items.list) {
    const t = cfg.items.types[it.type];
    if (it.phase === 'warn') {
      ctx.globalAlpha = blinkOn ? 0.9 : 0.4;
      ctx.strokeStyle = ui.colors.warn;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(it.x, it.y, t.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ui.text(ctx, '！', it.x, it.y + 9, 26, ui.colors.warn, 'center', 900);
      ui.text(ctx, t.label, it.x, it.y - t.radius - 14, 12, ui.colors.warn, 'center', 700);
      ctx.globalAlpha = 1;
      continue;
    }
    if (it.life - it.age < cfg.items.blinkSec && !blinkOn) ctx.globalAlpha = 0.35;
    if (game.near?.id === it.id) {
      ctx.strokeStyle = game.placeMul > 1 ? ui.colors.place : ui.colors.sub;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(it.x, it.y, t.nearRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawItemShape(ctx, it, cfg);
    ctx.globalAlpha = 1;
  }
}

/** 猫の姿勢（catAI の状態から） */
export function catPose(cat) {
  if (cat.sit.sitting) return 'sit';
  if (!cat.onGround) return 'air';
  return cat.state === 'stalk' || cat.state === 'wiggle' ? cat.state : 'walk';
}

/** 猫の絵の中心（足元から上へ） */
export function catDrawCenter(cat, cfg) {
  const R = cfg.cat.radius * cat.size * SCENE.catDrawScale;
  return { R, c: { x: cat.x, y: cat.y - R * 0.88, facing: cat.facing, vx: cat.vx, vy: cat.vy, stride: cat.stride } };
}

function drawCats(ctx, game, cfg, playing) {
  for (const cat of game.cats) {
    const { R, c } = catDrawCenter(cat, cfg);
    const sitting = cat.sit.sitting;
    const blind = playing && game.special.activeT > 0; // 必殺技：見失ってキョロキョロ
    const lookAt = blind ? { x: cat.x + cat.facing * 120, y: cat.y - 90 } : (playing && cat.lure) || game.toy;
    drawCat(ctx, c, { radius: R, age: cat.ageKey, coat: cat.coat, sitting, pose: catPose(cat), mood: game.mood, time: game.time, lookAt });
  }
}

function drawMarks(ctx, game, cfg, ui) {
  for (const cat of game.cats) {
    const { R, c } = catDrawCenter(cat, cfg);
    drawCatMarks(ctx, c, R, cat.ageKey, {
      lure: cat.lure, lureAge: game.time - cat.lureSince, mood: game.mood, matched: game.matched,
      sitting: cat.sit.sitting, pose: catPose(cat), time: game.time,
    });
    if (game.special.activeT > 0) {
      const y = catHeadTop(c, R, cat.ageKey) - 18 - 4 * Math.abs(Math.sin(game.time * 6));
      ui.emoji(ctx, '❓', cat.x, y, 26);
    }
  }
}

/** じゃらしの軌跡。老猫がいるときは「ちょうどいい速さ」かどうかで色分け */
function drawTrail(ctx, game) {
  const sit = game.cats.find((c) => c.age.sit)?.age.sit;
  const pts = game.samples.filter((s) => s.t >= game.time - SCENE.trailSec);
  ctx.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(1e-3, b.t - a.t);
    ctx.globalAlpha = (i / pts.length) * 0.7;
    ctx.strokeStyle = sit ? C.zone[speedZone(v, sit)] : C.trail;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, game, ui) {
  for (const p of game.popups) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / 1.2);
    ui.text(ctx, p.text, p.x, p.y - p.t * 40, p.big ? 40 : 20, C.popup, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

/** 画面の外にいる猫の向きに矢印 */
function drawOffscreen(ctx, game, cfg, ui) {
  const W = cfg.world.width;
  for (const cat of game.cats) {
    const sx = cat.x - game.camX;
    if (sx > -10 && sx < W + 10) continue;
    const left = sx < 0;
    const x = left ? 16 : W - 16;
    const y = Math.max(cfg.field.top + 60, cat.y - 40);
    ctx.fillStyle = C.arrow;
    ctx.beginPath();
    ctx.moveTo(x + (left ? -10 : 10), y);
    ctx.lineTo(x + (left ? 8 : -8), y - 12);
    ctx.lineTo(x + (left ? 8 : -8), y + 12);
    ctx.fill();
    ui.text(ctx, cfg.ages[cat.ageKey].name, x + (left ? 12 : -12), y + 26, 11, ui.colors.text, left ? 'left' : 'right', 700);
  }
}

/** 部屋の全部。ui: { colors, text, emoji, blinkHz }（ui.js から渡す） */
export function drawField(ctx, game, cfg = CONFIG, ui) {
  const playing = game.phase === 'play';
  ctx.save();
  ctx.translate(-game.camX, 0);
  drawRoom(ctx, game, cfg);
  drawTowers(ctx, game, cfg);
  drawItems(ctx, game, cfg, ui);
  drawCats(ctx, game, cfg, playing);
  if (playing) drawTrail(ctx, game);
  const anchor = game.finger ? { x: game.camX + game.finger.x, y: game.finger.y } : { x: game.toy.bx, y: cfg.field.top };
  const ghost = playing && game.special.activeT > 0; // 必殺技：猫には見えない（自分には薄く見える）
  if (ghost) ctx.globalAlpha = 0.3;
  drawToy(ctx, game.toy, game.setup.toy, anchor, cfg);
  ctx.globalAlpha = 1;
  if (ghost) ui.emoji(ctx, '✨', game.toy.x + 14 * Math.sin(game.time * 9), game.toy.y - 20, 18);
  if (playing) drawMarks(ctx, game, cfg, ui);
  drawPopups(ctx, game, ui);
  ctx.restore();
  if (game.finger) {
    ctx.fillStyle = C.finger;
    ctx.beginPath();
    ctx.arc(game.finger.x, game.finger.y, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  drawOffscreen(ctx, game, cfg, ui);
}

/** 座り込み中の吹き出しの位置（画面の座標） */
export function sitBubbleAnchor(game, cat, cfg) {
  const { R, c } = catDrawCenter(cat, cfg);
  return { x: cat.x - game.camX, y: catHeadTop(c, R, cat.ageKey) };
}
