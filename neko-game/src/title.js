// タイトル画面（猫の年齢と柄を選ぶ）の配置・当たり判定・描画
import { CONFIG } from './config.js';
import { drawCat } from './catSprite.js';
import { UI, text } from './ui.js';

export const TITLE = {
  ageCard: { y: 190, w: 136, h: 196, gap: 12 },
  coatBtn: { y: 440, w: 100, h: 112, gap: 10 },
  start: { y: 600, w: 260, h: 64 },
  previewCatR: 26,
  coatCatR: 19,
};

/** ボタンの配置 [{ kind, key, x, y, w, h }] */
export function titleLayout(cfg = CONFIG) {
  const W = cfg.world.width;
  const row = (keys, kind, b) => {
    const total = keys.length * b.w + (keys.length - 1) * b.gap;
    const x0 = (W - total) / 2;
    return keys.map((key, i) => ({ kind, key, x: x0 + i * (b.w + b.gap), y: b.y, w: b.w, h: b.h }));
  };
  const s = TITLE.start;
  return [
    ...row(cfg.ageOrder, 'age', TITLE.ageCard),
    ...row(cfg.coatOrder, 'coat', TITLE.coatBtn),
    { kind: 'start', key: 'start', x: (W - s.w) / 2, y: s.y, w: s.w, h: s.h },
  ];
}

/** タップ位置→ { kind, key } または null */
export function titleHitTest(pos, cfg = CONFIG) {
  if (!pos) return null;
  const hit = titleLayout(cfg).find((b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  return hit ? { kind: hit.kind, key: hit.key } : null;
}

function card(ctx, b, selected) {
  ctx.fillStyle = selected ? UI.colors.white : UI.colors.floor;
  ctx.strokeStyle = selected ? UI.colors.gaugeHigh : UI.colors.gaugeBg;
  ctx.lineWidth = selected ? 4 : 2;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 16);
  ctx.fill();
  ctx.stroke();
}

export function drawTitle(ctx, game, cfg = CONFIG) {
  const c = UI.colors;
  const W = cfg.world.width;
  const sel = game.selection;
  const look = { x: W / 2, y: TITLE.start.y };
  text(ctx, 'じゃれにゃんこ', W / 2, 100, 44, c.text, 'center', 900);
  text(ctx, '猫じゃらしで猫をじゃらして高得点！', W / 2, 136, 15, c.sub, 'center', 500);
  text(ctx, '猫をえらぶ', 24, TITLE.ageCard.y - 12, 16, c.text);
  text(ctx, '柄をえらぶ（見た目だけ）', 24, TITLE.coatBtn.y - 12, 16, c.text);

  for (const b of titleLayout(cfg)) {
    const cx = b.x + b.w / 2;
    if (b.kind === 'age') {
      const age = cfg.ages[b.key];
      card(ctx, b, sel.age === b.key);
      const cat = { x: cx, y: b.y + 66, facing: 1 };
      drawCat(ctx, cat, { radius: TITLE.previewCatR * age.size, age: b.key, coat: sel.coat, mood: sel.age === b.key ? 2 : 1, time: game.time, lookAt: look });
      text(ctx, `${age.name}`, cx, b.y + 132, 20, c.text, 'center', 900);
      text(ctx, age.label, cx, b.y + 152, 13, c.sub, 'center', 700);
      text(ctx, age.desc, cx, b.y + 172, 11, c.sub, 'center', 500);
      text(ctx, `得点 ×${age.scoreMul.toFixed(1)}`, cx, b.y + 189, 12, c.gaugeHigh, 'center', 700);
    } else if (b.kind === 'coat') {
      card(ctx, b, sel.coat === b.key);
      const cat = { x: cx, y: b.y + 50, facing: 1 };
      drawCat(ctx, cat, { radius: TITLE.coatCatR, age: sel.age, coat: b.key, mood: sel.coat === b.key ? 2 : 1, time: game.time, lookAt: look });
      text(ctx, cfg.coats[b.key].label, cx, b.y + 100, 14, c.text, 'center', 700);
    } else {
      ctx.fillStyle = c.gaugeHigh;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 32);
      ctx.fill();
      text(ctx, 'あそぶ', cx, b.y + 42, 26, c.white, 'center', 900);
    }
  }
  text(ctx, 'タップでその場所へ・ドラッグで引きずって動かそう', W / 2, 712, 13, c.sub, 'center', 500);
  text(ctx, `持ち時間 ${cfg.stamina.totalSec / 60}分 ／ ハイスコア ${game.highScore} 点`, W / 2, 740, 13, c.sub, 'center', 700);
}
