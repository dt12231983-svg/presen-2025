// 老猫の「ちょうどいい速さ」メーターと、座り込みの吹き出し
import { UI, text } from './ui.js';
import { SCENE, sitBubbleAnchor } from './scene.js';
import { speedZone } from './cat.js';
import { emoji, drawMiniMeter } from './icons.js';

export const METER = { y: 142, h: 16, x: 64, w: 352, maxSpeed: 500 };

const ZONE_EMOJI = { slow: '🐢', ok: '👍', fast: '🐇' };

/**
 * 老猫がいるときだけ：じゃらしの速さの針と、緑の「ちょうどいい」範囲。
 * 外れ続けると座り込むので、座るまでの残りも針の色で見せる
 */
export function drawSpeedMeter(ctx, game, cfg) {
  const cat = game.cats.find((c) => c.age.sit);
  if (!cat) return;
  const sit = cat.age.sit;
  const m = METER;
  // 長押しでゆらしている間は「ちょうどいい」（緑のまん中）
  const v = game.toy.shaking ? (sit.minSpeed + sit.maxSpeed) / 2 : game.eval?.metrics.avgSpeed ?? 0;
  const zone = speedZone(v, sit);
  const sx = (s) => m.x + (m.w * Math.min(s, m.maxSpeed)) / m.maxSpeed;
  const c = UI.colors;
  ctx.fillStyle = 'rgba(253, 246, 236, 0.85)';
  ctx.fillRect(0, m.y - 8, cfg.world.width, m.h + 44);
  emoji(ctx, '🐢', m.x - 22, m.y + m.h / 2, 22);
  emoji(ctx, '🐇', m.x + m.w + 22, m.y + m.h / 2, 22);
  ctx.fillStyle = SCENE.colors.zone.slow;
  ctx.fillRect(m.x, m.y, m.w, m.h);
  ctx.fillStyle = SCENE.colors.zone.fast;
  ctx.fillRect(sx(sit.maxSpeed), m.y, m.x + m.w - sx(sit.maxSpeed), m.h);
  ctx.fillStyle = SCENE.colors.zone.ok;
  ctx.fillRect(sx(sit.minSpeed), m.y, sx(sit.maxSpeed) - sx(sit.minSpeed), m.h);
  text(ctx, '♥', (sx(sit.minSpeed) + sx(sit.maxSpeed)) / 2, m.y + 13, 14, c.white, 'center', 900);
  // 針（座り込みが近いほど赤く点滅）
  const danger = cat.sit.sitting ? 1 : Math.min(1, cat.sit.outSec / sit.outSec);
  const blink = danger > 0.5 && Math.sin(game.time * 20) > 0;
  ctx.fillStyle = blink ? c.warn : c.text;
  const nx = sx(v);
  ctx.beginPath();
  ctx.moveTo(nx, m.y + m.h + 2);
  ctx.lineTo(nx - 7, m.y + m.h + 12);
  ctx.lineTo(nx + 7, m.y + m.h + 12);
  ctx.fill();
  ctx.fillRect(nx - 1.5, m.y - 3, 3, m.h + 6);
  emoji(ctx, ZONE_EMOJI[zone], nx, m.y + m.h + 24, 16);
}

/** 座り込み中の吹き出し（復帰までの進み具合つき） */
export function drawSitBubbles(ctx, game, cfg) {
  for (const cat of game.cats) {
    if (!cat.sit.sitting) continue;
    const { x, y } = sitBubbleAnchor(game, cat, cfg);
    const sit = cat.age.sit;
    ctx.fillStyle = UI.colors.bubble;
    ctx.beginPath();
    ctx.roundRect(x - 60, y - 66, 120, 54, 12);
    ctx.fill();
    emoji(ctx, '💤', x - 36, y - 44, 22);
    drawMiniMeter(ctx, x - 12, y - 52, 60, SCENE.colors.zone);
    const p = Math.min(1, cat.sit.inSec / sit.recoverSec);
    ctx.fillStyle = UI.colors.gaugeBg;
    ctx.fillRect(x - 50, y - 22, 100, 6);
    ctx.fillStyle = UI.colors.place;
    ctx.fillRect(x - 50, y - 22, 100 * p, 6);
  }
}
