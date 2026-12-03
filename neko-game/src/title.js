// タイトル画面（猫の年齢と柄を選ぶ）の配置・当たり判定・描画
import { CONFIG } from './config.js';
import { drawCat } from './catSprite.js';
import { UI, text } from './ui.js';
import { emoji } from './icons.js';
import { formatTime } from './result.js';

export const TITLE = {
  ageCard: { y: 168, w: 136, h: 190, gap: 12 },
  coatBtn: { y: 392, w: 100, h: 100, gap: 10 },
  modeBtn: { y: 528, w: 204, h: 58, gap: 12 },
  start: { y: 612, w: 260, h: 60 },
  help: { x: 416, y: 18, w: 48, h: 48 }, // ❓：チュートリアルをもう一度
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
    ...row(cfg.modeOrder, 'mode', TITLE.modeBtn),
    { kind: 'start', key: 'start', x: (W - s.w) / 2, y: s.y, w: s.w, h: s.h },
    { kind: 'help', key: 'help', ...TITLE.help },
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
  const hard = sel.mode === 'hard';
  text(ctx, 'じゃれにゃんこ', W / 2, 84, 44, c.text, 'center', 900);
  emoji(ctx, '🐾', 34, TITLE.ageCard.y - 18, 18);
  emoji(ctx, '🎨', 34, TITLE.coatBtn.y - 18, 18);

  for (const b of titleLayout(cfg)) {
    const cx = b.x + b.w / 2;
    if (b.kind === 'age') {
      const age = cfg.ages[b.key];
      const on = hard || sel.age === b.key; // むずかしいは3匹とも
      card(ctx, b, on);
      const cat = { x: cx, y: b.y + 66, facing: 1 };
      drawCat(ctx, cat, { radius: TITLE.previewCatR * age.size, age: b.key, coat: sel.coat, mood: on ? 2 : 1, time: game.time, lookAt: look });
      text(ctx, `${age.name}`, cx, b.y + 132, 20, c.text, 'center', 900);
      text(ctx, age.label, cx, b.y + 152, 13, c.sub, 'center', 700);
      text(ctx, `⭐×${age.scoreMul.toFixed(1)}`, cx, b.y + 178, 15, c.gaugeHigh, 'center', 900);
    } else if (b.kind === 'coat') {
      card(ctx, b, sel.coat === b.key);
      const cat = { x: cx, y: b.y + 44, facing: 1 };
      drawCat(ctx, cat, { radius: TITLE.coatCatR, age: sel.age, coat: b.key, mood: sel.coat === b.key ? 2 : 1, time: game.time, lookAt: look });
      text(ctx, cfg.coats[b.key].label, cx, b.y + 90, 14, c.text, 'center', 700);
    } else if (b.kind === 'mode') {
      const m = cfg.modes[b.key];
      card(ctx, b, sel.mode === b.key);
      text(ctx, m.label, b.x + 14, b.y + 36, 16, c.text, 'left', 900);
      const n = b.key === 'hard' ? 3 : 1; // 猫の数を絵で
      for (let i = 0; i < n; i++) {
        const ageKey = n === 1 ? sel.age : cfg.ageOrder[i];
        drawCat(ctx, { x: b.x + b.w - 22 - i * 24, y: b.y + 32, facing: -1 }, { radius: 10, age: ageKey, coat: sel.coat, mood: 2, time: game.time, lookAt: look });
      }
    } else if (b.kind === 'help') {
      ctx.fillStyle = c.white;
      ctx.beginPath();
      ctx.arc(cx, b.y + b.h / 2, b.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.gaugeBg;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, '?', cx, b.y + b.h / 2 + 10, 28, c.gaugeHigh, 'center', 900);
    } else {
      ctx.fillStyle = c.gaugeHigh;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 32);
      ctx.fill();
      text(ctx, 'あそぶ', cx, b.y + 40, 26, c.white, 'center', 900);
    }
  }
  emoji(ctx, '⏱️', W / 2 - 110, 716, 18);
  text(ctx, `${formatTime(cfg.round.sec)} ×${cfg.round.count}`, W / 2 - 94, 722, 16, c.sub, 'left', 900);
  emoji(ctx, '👑', W / 2 + 10, 716, 18);
  text(ctx, `${game.highScore}`, W / 2 + 26, 722, 16, c.sub, 'left', 900);
}
