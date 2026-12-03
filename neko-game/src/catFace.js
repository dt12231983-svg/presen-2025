// 猫の頭・顔と柄（catSprite.js から使う）。気分 0〜3 で目・口・耳が変わる
import { SPRITE_COLORS, circle } from './sprites.js';

const DARK = '#2f2a27';
const WHITE = '#fffaf2';
const ORANGE = '#e8a65a';
export const CAT_COLORS = {
  line: '#6b5444',
  lineDark: '#14100e',
  earInner: '#f6b8c2',
  blush: 'rgba(242, 120, 140, 0.45)',
  mouth: '#c9566a',
  shade: 'rgba(0, 0, 0, 0.14)', // 奥側の足
  alert: '#ffd23f',
  alertLine: '#ef5b5b',
  heart: '#ff6b8a',
  note: '#d9822b',
  bored: '#9a8a7a',
};

// 柄：head/body の模様は [色, x, y, 半径x, 半径y]（頭は頭の半径、体は猫の半径に対する割合）
export const COATS = {
  mike: {
    base: WHITE, tail: ORANGE, ears: [ORANGE, DARK],
    head: [[ORANGE, -0.6, -0.6, 0.65, 0.6], [DARK, 0.65, -0.7, 0.45, 0.45]],
    body: [[ORANGE, -0.25, -0.4, 0.5, 0.32], [DARK, -0.85, -0.05, 0.35, 0.35]],
  },
  white: { base: WHITE, tail: WHITE, ears: [WHITE, WHITE], head: [], body: [] },
  black: { base: DARK, tail: DARK, ears: [DARK, DARK], head: [], body: [], eye: SPRITE_COLORS.eyeGold, line: CAT_COLORS.lineDark },
  hachiware: {
    base: WHITE, tail: DARK, ears: [DARK, DARK], hachi: DARK, head: [],
    body: [[DARK, -0.2, -0.35, 0.85, 0.38]],
  },
};

export function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function patches(ctx, list, k) {
  for (const [color, x, y, rx, ry] of list) {
    ctx.fillStyle = color;
    ellipse(ctx, x * k, y * k, rx * k, ry * k);
  }
}

/** 塗り＋模様＋輪郭をまとめて描く（path を2回使う） */
export function blob(ctx, path, coat, list, k, lineW) {
  ctx.fillStyle = coat.base;
  path();
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  patches(ctx, list, k);
  ctx.restore();
  ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
  ctx.lineWidth = lineW;
  path();
  ctx.stroke();
}

function ears(ctx, coat, hr, mood) {
  // 大興奮は耳を外へ倒す（狩りの顔）、たいくつは少し垂れる
  const tilt = mood >= 3 ? 0.35 : mood === 0 ? 0.15 : 0;
  [-1, 1].forEach((s, i) => {
    ctx.save();
    ctx.translate(s * hr * 0.5 + hr * 0.1, -hr * 0.55);
    ctx.rotate(s * tilt);
    const tri = (k) => {
      ctx.beginPath();
      ctx.moveTo(-hr * 0.38 * k, hr * 0.15);
      ctx.lineTo(s * hr * 0.12 * k, -hr * 0.68 * k);
      ctx.lineTo(hr * 0.38 * k, hr * 0.15);
      ctx.closePath();
    };
    ctx.fillStyle = coat.ears[i];
    tri(1);
    ctx.fill();
    ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = CAT_COLORS.earInner;
    tri(0.55);
    ctx.fill();
    ctx.restore();
  });
}

function eyes(ctx, coat, hr, mood, look, sleepy, closed) {
  const c = SPRITE_COLORS;
  const size = [0.2, 0.24, 0.27, 0.29][mood];
  const pupil = [0.11, 0.13, 0.17, 0.23][mood]; // 興奮すると瞳孔が開く
  for (const s of [-1, 1]) {
    const ex = hr * 0.15 + s * hr * 0.38;
    const ey = hr * 0.08;
    if (closed) {
      ctx.strokeStyle = c.eye;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey - hr * 0.05, hr * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = coat.eye ?? c.eyeWhite;
    circle(ctx, ex, ey, hr * size);
    ctx.fillStyle = c.eye;
    circle(ctx, ex + look.x * hr * 0.07, ey + look.y * hr * 0.07, hr * pupil);
    ctx.fillStyle = c.eyeWhite;
    circle(ctx, ex + hr * 0.05, ey - hr * 0.07, hr * 0.06); // ハイライト
    if (mood >= 2) circle(ctx, ex - hr * 0.06, ey + hr * 0.06, hr * 0.03);
    // まぶた：たいくつ・おっとり（老猫）は半分閉じる
    const lid = mood === 0 ? 0.5 : sleepy && mood < 3 ? 0.3 : 0;
    if (lid) {
      ctx.fillStyle = coat.base;
      ctx.fillRect(ex - hr * size - 1, ey - hr * size - 1, hr * size * 2 + 2, hr * size * 2 * lid + 1);
      ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - hr * size, ey - hr * size + hr * size * 2 * lid);
      ctx.lineTo(ex + hr * size, ey - hr * size + hr * size * 2 * lid);
      ctx.stroke();
    }
  }
}

function face(ctx, coat, hr, mood, look, opts) {
  const c = SPRITE_COLORS;
  const nx = hr * 0.15;
  const ny = hr * 0.36;
  if (mood >= 2 && !opts.sitting) {
    ctx.fillStyle = CAT_COLORS.blush;
    for (const s of [-1, 1]) ellipse(ctx, nx + s * hr * 0.62, ny + hr * 0.02, hr * 0.17, hr * 0.1);
  }
  eyes(ctx, coat, hr, mood, look, opts.age === 'senior', opts.sitting);
  // 鼻と口（ω）。わくわく以上は口を開ける
  ctx.fillStyle = c.pink;
  ctx.beginPath();
  ctx.moveTo(nx - hr * 0.07, ny - hr * 0.04);
  ctx.lineTo(nx + hr * 0.07, ny - hr * 0.04);
  ctx.lineTo(nx, ny + hr * 0.04);
  ctx.fill();
  if (mood >= 2 && !opts.sitting) {
    ctx.fillStyle = CAT_COLORS.mouth;
    ctx.beginPath();
    ctx.arc(nx, ny + hr * 0.1, hr * (mood >= 3 ? 0.14 : 0.1), 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(nx - hr * 0.08, ny + hr * 0.05, hr * 0.08, 0, Math.PI);
  ctx.moveTo(nx + hr * 0.16, ny + hr * 0.05);
  ctx.arc(nx + hr * 0.08, ny + hr * 0.05, hr * 0.08, 0, Math.PI);
  ctx.stroke();
  // ひげ
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    for (const k of [-1, 0, 1]) {
      ctx.moveTo(nx + s * hr * 0.4, ny + k * hr * 0.06);
      ctx.lineTo(nx + s * hr * 0.95, ny + k * hr * 0.16 - hr * 0.03);
    }
  }
  ctx.stroke();
}

export function head(ctx, coat, hr, mood, look, opts) {
  ears(ctx, coat, hr, mood);
  const path = () => {
    ctx.beginPath();
    ctx.ellipse(0, 0, hr * 1.1, hr * 0.95, 0, 0, Math.PI * 2);
  };
  blob(ctx, path, coat, coat.head, hr, 2);
  if (coat.hachi) {
    // ハチワレ：おでこから八の字に分かれる模様
    ctx.save();
    path();
    ctx.clip();
    ctx.fillStyle = coat.hachi;
    ctx.beginPath();
    ctx.moveTo(-hr * 1.2, hr * 0.2);
    ctx.lineTo(hr * 0.15, -hr * 0.45);
    ctx.lineTo(hr * 1.3, hr * 0.2);
    ctx.lineTo(hr * 1.3, -hr * 1.2);
    ctx.lineTo(-hr * 1.2, -hr * 1.2);
    ctx.fill();
    ctx.restore();
    path();
    ctx.strokeStyle = coat.line ?? CAT_COLORS.line;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  face(ctx, coat, hr, mood, look, opts);
}

