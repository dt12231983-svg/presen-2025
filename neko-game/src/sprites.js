// 猫・おもちゃ・アイテムの描画。assets/manifest.json に画像があればそれを、無ければ仮図形を描く
import { CONFIG } from './config.js';
import { getImage } from './assets.js';

// 画像の表示サイズ（当たり判定の半径に対する倍率）
export const IMAGE_SCALE = { cat: 2.6, toy: 3, item: 2.4 };

/** 画像を中心合わせで描く。flip で左右反転（画像は右向きで用意する） */
function drawImageAt(ctx, img, x, y, size, flip = false) {
  const h = size;
  const w = (img.width / img.height) * size;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

const DARK = '#2f2a27';
const WHITE = '#fffaf2';
const ORANGE = '#e8a65a';
export const SPRITE_COLORS = {
  eye: '#2b2118',
  eyeWhite: '#ffffff',
  eyeGold: '#f2d15c',
  pink: '#f29aa6',
  outline: '#cdbca5',
  stick: '#8a6a45',
  jarashi: '#ff7aa8',
  mouse: '#9a9a9f',
  mouseEar: '#f2b5bf',
  yarn: '#e0566b',
  yarnLine: '#b63a4f',
  churu: '#b07ad8',
  churuCap: '#f2d15c',
  box: '#c99a63',
  boxDark: '#9c7344',
  scratcher: '#d9c39a',
  scratcherLine: '#a88a5c',
};

// 柄ごとの塗り分け
const COATS = {
  mike: { base: WHITE, ears: [ORANGE, DARK], tail: ORANGE, patches: [[ORANGE, -0.5, -0.5, 0.55], [DARK, 0.55, -0.35, 0.4]] },
  white: { base: WHITE, ears: [WHITE, WHITE], tail: WHITE, patches: [] },
  black: { base: DARK, ears: [DARK, DARK], tail: DARK, patches: [], eyeWhite: SPRITE_COLORS.eyeGold },
  hachiware: { base: WHITE, ears: [DARK, DARK], tail: DARK, patches: [], hachi: DARK },
};

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** 猫。opts: { radius, age, coat, sitting } */
export function drawCat(ctx, cat, lookAt, opts) {
  const key = `cat_${opts.age}_${opts.coat}`;
  const img = (opts.sitting && getImage(`${key}_sit`)) || getImage(key);
  if (img) return drawImageAt(ctx, img, cat.x, cat.y, opts.radius * IMAGE_SCALE.cat, cat.facing < 0);
  const c = SPRITE_COLORS;
  const coat = COATS[opts.coat] ?? COATS.mike;
  const r = opts.radius;
  ctx.save();
  ctx.translate(cat.x, cat.y);
  // しっぽ
  ctx.strokeStyle = coat.tail;
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-cat.facing * r * 0.8, r * 0.5);
  ctx.quadraticCurveTo(-cat.facing * r * 1.6, r * 0.2, -cat.facing * r * 1.3, -r * 0.6);
  ctx.stroke();
  // 耳
  [-1, 1].forEach((s, i) => {
    ctx.fillStyle = coat.ears[i];
    ctx.beginPath();
    ctx.moveTo(s * r * 0.85, -r * 0.35);
    ctx.lineTo(s * r * 0.65, -r * 1.25);
    ctx.lineTo(s * r * 0.15, -r * 0.8);
    ctx.fill();
  });
  // 顔と柄
  ctx.fillStyle = coat.base;
  circle(ctx, 0, 0, r);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  for (const [color, px, py, pr] of coat.patches) {
    ctx.fillStyle = color;
    circle(ctx, px * r, py * r, pr * r);
  }
  if (coat.hachi) {
    ctx.fillStyle = coat.hachi;
    ctx.beginPath();
    ctx.moveTo(-r * 1.1, r * 0.25);
    ctx.lineTo(0, -r * 0.55);
    ctx.lineTo(r * 1.1, r * 0.25);
    ctx.lineTo(r * 1.1, -r * 1.1);
    ctx.lineTo(-r * 1.1, -r * 1.1);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = c.outline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  // 目（じゃらしを見る／座り込み中は閉じる）
  const a = Math.atan2(lookAt.y - cat.y, lookAt.x - cat.x);
  for (const s of [-1, 1]) {
    const ex = s * r * 0.38;
    const ey = -r * 0.1;
    if (opts.sitting) {
      ctx.strokeStyle = c.eye;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = coat.eyeWhite ?? c.eyeWhite;
    circle(ctx, ex, ey, r * 0.22);
    ctx.fillStyle = c.eye;
    circle(ctx, ex + Math.cos(a) * r * 0.08, ey + Math.sin(a) * r * 0.08, r * 0.12);
  }
  ctx.fillStyle = c.pink;
  circle(ctx, 0, r * 0.22, r * 0.09);
  ctx.restore();
}

/** おもちゃ（ネズミ・ひも・じゃらし）。棒から垂れている */
export function drawToy(ctx, toy, kind, cfg = CONFIG) {
  const c = SPRITE_COLORS;
  const { width, height } = cfg.world;
  const r = cfg.toy.radius;
  ctx.strokeStyle = c.stick;
  ctx.lineWidth = kind === 'string' ? 2 : 4;
  ctx.beginPath();
  ctx.moveTo(width + 20, height * 0.55);
  ctx.quadraticCurveTo((toy.x + width) / 2, toy.y - 60, toy.x, toy.y);
  ctx.stroke();
  const img = getImage(`toy_${kind}`);
  if (img) return drawImageAt(ctx, img, toy.x, toy.y, r * IMAGE_SCALE.toy);
  ctx.save();
  ctx.translate(toy.x, toy.y);
  if (kind === 'mouse') {
    ctx.strokeStyle = c.mouse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(r * 1.8, r * 0.8, r * 2.2, 0);
    ctx.stroke();
    ctx.fillStyle = c.mouse;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.2, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.mouseEar;
    circle(ctx, -r * 0.6, -r * 0.7, r * 0.4);
    circle(ctx, -r * 0.1, -r * 0.8, r * 0.4);
    ctx.fillStyle = c.eye;
    circle(ctx, -r * 0.8, -r * 0.1, 2);
  } else if (kind === 'string') {
    ctx.fillStyle = c.yarn;
    circle(ctx, 0, 0, r);
    ctx.strokeStyle = c.yarnLine;
    ctx.lineWidth = 1.5;
    for (const k of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.35, k * Math.PI, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = c.jarashi;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 7, Math.sin(a) * 7, r * 0.7, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** チュール・段ボール・爪とぎ */
export function drawItemShape(ctx, it, cfg = CONFIG) {
  const c = SPRITE_COLORS;
  const r = cfg.items.types[it.type].radius;
  const img = getImage(`item_${it.type}`);
  if (img) return drawImageAt(ctx, img, it.x, it.y, r * IMAGE_SCALE.item);
  ctx.save();
  ctx.translate(it.x, it.y);
  if (it.type === 'churu') {
    ctx.rotate(-0.4);
    ctx.fillStyle = c.churu;
    ctx.beginPath();
    ctx.roundRect(-r * 0.5, -r, r, r * 2, r * 0.3);
    ctx.fill();
    ctx.fillStyle = c.churuCap;
    ctx.fillRect(-r * 0.5, -r, r, r * 0.4);
  } else if (it.type === 'box') {
    ctx.fillStyle = c.boxDark;
    ctx.fillRect(-r, -r * 0.9, r * 2, r * 0.3); // 開いたふた
    ctx.fillStyle = c.box;
    ctx.fillRect(-r, -r * 0.6, r * 2, r * 1.6);
    ctx.strokeStyle = c.boxDark;
    ctx.lineWidth = 2;
    ctx.strokeRect(-r, -r * 0.6, r * 2, r * 1.6);
  } else {
    ctx.fillStyle = c.scratcher;
    ctx.fillRect(-r * 0.6, -r, r * 1.2, r * 2);
    ctx.strokeStyle = c.scratcherLine;
    ctx.lineWidth = 2;
    for (let y = -r + 6; y < r; y += 7) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, y);
      ctx.lineTo(r * 0.6, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
