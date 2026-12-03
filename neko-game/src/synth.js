// 素材が無い間の仮の音（Web Audio で合成）。音素材を入れると audio.js がそちらを優先する

const SILENT = 0.0001;

/** 1音。f0→f1 へ周波数を動かす */
export function tone(ctx, out, { type = 'sine', f0, f1 = f0, t = ctx.currentTime, dur = 0.15, vol = 0.3, attack = 0.01 }) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(SILENT, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(SILENT, t + attack + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
}

/** 鳴き声：上がって下がる「にゃー」。興奮度が高いほど高く短い */
function meow(ctx, out, { base, dur, vol }) {
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  o.type = 'sawtooth';
  f.type = 'lowpass';
  f.frequency.value = base * 3;
  o.frequency.setValueAtTime(base * 0.8, t);
  o.frequency.linearRampToValueAtTime(base * 1.25, t + dur * 0.35);
  o.frequency.linearRampToValueAtTime(base * 0.7, t + dur);
  g.gain.setValueAtTime(SILENT, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
  g.gain.setValueAtTime(vol, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(SILENT, t + dur);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const seq = (ctx, out, notes, step, opts) =>
  notes.forEach((f0, i) => tone(ctx, out, { ...opts, f0, t: ctx.currentTime + i * step }));

/** 名前→鳴らし方（audio.js の効果音名と対応） */
export const SYNTH = {
  meow_low: (ctx, out) => meow(ctx, out, { base: 420, dur: 0.6, vol: 0.25 }),
  meow_mid: (ctx, out) => meow(ctx, out, { base: 560, dur: 0.42, vol: 0.28 }),
  meow_high: (ctx, out) => meow(ctx, out, { base: 740, dur: 0.3, vol: 0.3 }),
  catch: (ctx, out) => {
    tone(ctx, out, { type: 'square', f0: 900, f1: 300, dur: 0.18, vol: 0.2 });
    seq(ctx, out, [523, 659, 784], 0.09, { type: 'triangle', dur: 0.12, vol: 0.25 });
  },
  combo: (ctx, out, { combo = 1 } = {}) =>
    tone(ctx, out, { type: 'triangle', f0: 600 + Math.min(combo, 15) * 40, dur: 0.08, vol: 0.2 }),
  warn: (ctx, out) => seq(ctx, out, [880, 880], 0.14, { type: 'square', dur: 0.06, vol: 0.12 }),
  appear: (ctx, out) => tone(ctx, out, { f0: 500, f1: 1200, dur: 0.12, vol: 0.25 }),
  sit: (ctx, out) => tone(ctx, out, { type: 'triangle', f0: 320, f1: 180, dur: 0.7, vol: 0.2, attack: 0.08 }),
  ui: (ctx, out) => tone(ctx, out, { f0: 1000, dur: 0.04, vol: 0.15 }),
  timeup: (ctx, out) => seq(ctx, out, [784, 659, 523], 0.14, { type: 'triangle', dur: 0.16, vol: 0.25 }),
  gameover: (ctx, out) => seq(ctx, out, [523, 440, 392, 523], 0.18, { type: 'triangle', dur: 0.2, vol: 0.25 }),
  // 猫が障害物に気を取られた「！」
  lure: (ctx, out) => seq(ctx, out, [1320, 1760], 0.07, { type: 'square', dur: 0.06, vol: 0.14 }),
  // 猫の気分が上がった（level: 1〜3。上がるほど高い）
  moodup: (ctx, out, { level = 1 } = {}) =>
    seq(ctx, out, [523, 659, 784, 1047].map((f) => f * (1 + (level - 1) * 0.125)), 0.06, { type: 'triangle', dur: 0.1, vol: 0.2 }),
  // おしりプリプリ（飛びかかりの合図）：小刻みな「ぷるるる」
  wiggle: (ctx, out) => seq(ctx, out, [330, 370, 330, 370, 330, 370], 0.06, { type: 'square', dur: 0.04, vol: 0.12 }),
  // 飛びかかり・ジャンプ：シュッ
  pounce: (ctx, out) => tone(ctx, out, { type: 'sawtooth', f0: 300, f1: 1400, dur: 0.16, vol: 0.12 }),
  // 引き上げ：ヒュン
  yank: (ctx, out) => tone(ctx, out, { type: 'triangle', f0: 600, f1: 2000, dur: 0.12, vol: 0.18 }),
  // かわした・ジャンプさせたボーナス：キラリン
  bonus: (ctx, out) => seq(ctx, out, [1047, 1319, 1568, 2093], 0.05, { type: 'triangle', dur: 0.1, vol: 0.2 }),
  record: (ctx, out) => seq(ctx, out, [523, 659, 784, 1047, 784, 1047], 0.1, { type: 'square', dur: 0.12, vol: 0.15 }),
};

// 仮BGM：ペンタトニックのアルペジオ（8拍で1周）。猫の気分（0〜3）で速さと楽器の数が変わる
const MELODY = [523, 587, 659, 784, 880, 784, 659, 587];
const BASS = [131, 131, 196, 175];

/** BGM の step 拍目を時刻 t に予約する。mood: 0 たいくつ〜3 大興奮 */
export function bgmStep(ctx, out, step, t, stepSec, mood = 1) {
  const note = MELODY[step % MELODY.length];
  tone(ctx, out, { type: 'triangle', f0: note, t, dur: stepSec * 0.8, vol: mood === 0 ? 0.35 : 0.5 });
  const bassEvery = mood === 0 ? 4 : 2; // たいくつ：ベースはまばら
  if (step % bassEvery === 0) {
    const bass = BASS[Math.floor(step / 2) % BASS.length];
    tone(ctx, out, { type: 'sine', f0: bass, t, dur: stepSec * 1.8, vol: 0.6 });
  }
  if (mood >= 2) tone(ctx, out, { type: 'square', f0: 3000, t, dur: 0.02, vol: step % 2 ? 0.05 : 0.1 }); // わくわく：刻み
  if (mood >= 3 && step % 2) tone(ctx, out, { type: 'square', f0: note * 2, t, dur: stepSec * 0.5, vol: 0.15 }); // 大興奮：高い合いの手
}
