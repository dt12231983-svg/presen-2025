// 老猫の「ちょうどいい速さ」メーターと、座り込みの吹き出し
import { UI, text } from './ui.js';
import { SCENE, sitBubbleAnchor } from './scene.js';
import { speedZone } from './cat.js';

export const METER = { y: 140, h: 14, x: 150, w: 306, maxSpeed: 500 };

const ZONE_TEXT = { slow: 'おそい…もっと速く', ok: 'ちょうどいい♪', fast: 'はやい！ゆっくり' };

/**
 * 老猫がいるときだけ：じゃらしの速さの針と、緑の「ちょうどいい」範囲。
 * 外れ続けると座り込むので、座るまでの残りも針の色で見せる
 */
export function drawSpeedMeter(ctx, game, cfg) {
  const cat = game.cats.find((c) => c.age.sit);
  if (!cat) return;
  const sit = cat.age.sit;
  const m = METER;
  const v = game.eval?.metrics.avgSpeed ?? 0;
  const zone = speedZone(v, sit);
  const sx = (s) => m.x + (m.w * Math.min(s, m.maxSpeed)) / m.maxSpeed;
  const c = UI.colors;
  ctx.fillStyle = 'rgba(253, 246, 236, 0.85)';
  ctx.fillRect(0, m.y - 8, cfg.world.width, m.h + 24);
  text(ctx, `${cat.age.name}の好きな速さ`, UI.gauge.x, m.y + 12, 12, c.text, 'left', 700);
  ctx.fillStyle = SCENE.colors.zone.slow;
  ctx.fillRect(m.x, m.y, m.w, m.h);
  ctx.fillStyle = SCENE.colors.zone.fast;
  ctx.fillRect(sx(sit.maxSpeed), m.y, m.x + m.w - sx(sit.maxSpeed), m.h);
  ctx.fillStyle = SCENE.colors.zone.ok;
  ctx.fillRect(sx(sit.minSpeed), m.y, sx(sit.maxSpeed) - sx(sit.minSpeed), m.h);
  text(ctx, 'ここ！', (sx(sit.minSpeed) + sx(sit.maxSpeed)) / 2, m.y + 11, 11, c.white, 'center', 900);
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
  const col = zone === 'ok' ? c.place : c.warn;
  text(ctx, ZONE_TEXT[zone], cfg.world.width - UI.gauge.x, m.y + m.h + 14, 12, col, 'right', 900);
}

/** 座り込み中の吹き出し（復帰までの進み具合つき） */
export function drawSitBubbles(ctx, game, cfg) {
  for (const cat of game.cats) {
    if (!cat.sit.sitting) continue;
    const { x, y } = sitBubbleAnchor(game, cat, cfg);
    const sit = cat.age.sit;
    ctx.fillStyle = UI.colors.bubble;
    ctx.beginPath();
    ctx.roundRect(x - 90, y - 66, 180, 54, 12);
    ctx.fill();
    text(ctx, cat.age.lines.sit, x, y - 44, 15, UI.colors.text, 'center');
    text(ctx, 'メーターの緑に合わせて動かしてね', x, y - 28, 10, UI.colors.sub, 'center', 700);
    const p = Math.min(1, cat.sit.inSec / sit.recoverSec);
    ctx.fillStyle = UI.colors.gaugeBg;
    ctx.fillRect(x - 70, y - 22, 140, 6);
    ctx.fillStyle = UI.colors.place;
    ctx.fillRect(x - 70, y - 22, 140 * p, 6);
  }
}
