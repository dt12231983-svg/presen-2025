// おもちゃ・アイテムの描画（猫は catSprite.js）。assets/manifest.json に画像があればそれを、無ければ仮図形を描く
import { CONFIG } from './config.js';
import { getImage } from './assets.js';

// 画像の表示サイズ（当たり判定の半径に対する倍率）
export const IMAGE_SCALE = { cat: 2.6, toy: 3, item: 2.4 };

/** 画像を中心合わせで描く。flip で左右反転（画像は右向きで用意する） */
export function drawImageAt(ctx, img, x, y, size, flip = false) {
  const h = size;
  const w = (img.width / img.height) * size;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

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
export function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** おもちゃ（ネズミ・ひも・じゃらし）。anchor（指 or 天井）からひもで垂れている */
export function drawToy(ctx, toy, kind, anchor, cfg = CONFIG) {
  const c = SPRITE_COLORS;
  const r = cfg.toy.radius;
  ctx.strokeStyle = c.stick;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  const sag = (toy.x - anchor.x) * 0.3;
  ctx.quadraticCurveTo((toy.x + anchor.x) / 2 - sag, (toy.y + anchor.y) / 2 + 10, toy.x, toy.y);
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
