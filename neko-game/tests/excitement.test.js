import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import {
  analyzeMotion, scorePatterns, evaluateMotion, createExcitement,
  updateExcitement, fatigueFactor, catSpeed, wrapAngle,
} from '../src/excitement.js';

const FPS = 60;
// pos(t) -> {x,y} を 0〜dur 秒、60fpsで記録した配列
function record(pos, dur) {
  const out = [];
  for (let i = 0; i <= Math.round(dur * FPS); i++) {
    const t = i / FPS;
    out.push({ t, ...pos(t) });
  }
  return out;
}
const triangle = (t, period) => {
  const p = (t / period) % 1;
  return p < 0.5 ? p * 2 : 2 - p * 2;
};
const scoresOf = (samples, now) => scorePatterns(analyzeMotion(samples, now));

const E = CONFIG.excitement;
const base = { moving: true, match: 0, dominant: null, favoriteToy: false, ageMul: 1, nearObstacle: false };
const mid = { ...createExcitement(), value: 50 };

test('wrapAngle は -π〜π に収まる', () => {
  assert.ok(Math.abs(wrapAngle(3 * Math.PI) - Math.PI) < 1e-9);
  assert.ok(Math.abs(wrapAngle(-Math.PI / 2) + Math.PI / 2) < 1e-9);
});

test('静止：動かしていない判定、一致度0', () => {
  const ev = evaluateMotion(record(() => ({ x: 100, y: 100 }), 1.2), 1.2, CONFIG.availablePatterns);
  assert.equal(ev.moving, false);
  assert.equal(ev.match, 0);
});

test('円を描く：circle が高く、他は低い', () => {
  const s = scoresOf(record((t) => ({ x: 240 + 80 * Math.cos(2 * Math.PI * t), y: 400 + 80 * Math.sin(2 * Math.PI * t) }), 1.2), 1.2);
  assert.ok(s.circle > 0.9, `circle=${s.circle}`);
  assert.ok(s.zigzag < 0.1 && s.shake < 0.1 && s.drag < 0.1);
});

test('ジグザグ：大きく1秒に約3回折り返すと zigzag が高い', () => {
  const s = scoresOf(record((t) => ({ x: 140 + 200 * triangle(t, 2 / 3), y: 400 }), 1.2), 1.2);
  assert.ok(s.zigzag > 0.9, `zigzag=${s.zigzag}`);
  assert.ok(s.shake < 0.1 && s.circle < 0.1);
});

test('小刻みに揺らす：小さな幅で細かく往復すると shake が高い', () => {
  const s = scoresOf(record((t) => ({ x: 240 + 30 * triangle(t, 1 / 3), y: 400 }), 1.2), 1.2);
  assert.ok(s.shake > 0.9, `shake=${s.shake}`);
  assert.ok(s.zigzag < 0.1);
});

test('長く引きずる：ゆっくり一定速度で直進すると drag が高い', () => {
  const s = scoresOf(record((t) => ({ x: 50 + 150 * t, y: 400 }), 1.2), 1.2);
  assert.ok(s.drag > 0.9, `drag=${s.drag}`);
  assert.ok(s.zigzag < 0.1 && s.circle < 0.1 && s.stopBurst < 0.1);
});

test('急停止→急加速：止めた直後に速く動かすと stopBurst が高い', () => {
  const samples = record((t) => ({ x: 100 + (t > 0.6 ? 800 * (t - 0.6) : 0), y: 400 }), 0.8);
  const s = scoresOf(samples, 0.8);
  assert.ok(s.stopBurst > 0.9, `stopBurst=${s.stopBurst}`);
});

test('一致度0.3以上：毎秒 一致度×6 上がる', () => {
  const r = updateExcitement(mid, { ...base, match: 0.5, dominant: 'zigzag' }, 1);
  assert.ok(Math.abs(r.value - (50 + 0.5 * E.gainPerMatch)) < 1e-9);
});

test('好きなおもちゃ×1.3、年齢補正を掛ける', () => {
  const r = updateExcitement(mid, { ...base, match: 1, dominant: 'zigzag', favoriteToy: true, ageMul: 1.3 }, 1);
  assert.ok(Math.abs(r.value - (50 + 6 * 1.3 * 1.3)) < 1e-9);
});

test('一致度0.3未満：毎秒4下がる／動かさない：毎秒8下がる', () => {
  assert.equal(updateExcitement(mid, { ...base, match: 0.2 }, 1).value, 50 - E.boredDecay);
  assert.equal(updateExcitement(mid, { ...base, moving: false, match: 1 }, 1).value, 50 - E.idleDecay);
});

test('障害物の近くでは下がる量が1.5倍', () => {
  assert.equal(updateExcitement(mid, { ...base, moving: false, nearObstacle: true }, 1).value, 50 - 8 * 1.5);
});

test('0〜100 に収まる', () => {
  assert.equal(updateExcitement({ ...mid, value: 2 }, { ...base, moving: false }, 1).value, 0);
  assert.equal(updateExcitement({ ...mid, value: 99 }, { ...base, match: 1, dominant: 'circle' }, 1).value, 100);
});

test('同じ動きを続けると上がり方が弱まり、別の動きでリセット', () => {
  let s = createExcitement();
  const inp = { ...base, match: 1, dominant: 'circle' };
  for (let i = 0; i < 100; i++) s = updateExcitement(s, inp, 0.1); // 10秒
  assert.ok(s.fatigue < 1);
  assert.equal(fatigueFactor(1000), E.fatigueMin);
  s = updateExcitement(s, { ...inp, dominant: 'zigzag' }, 0.1);
  assert.equal(s.fatigue, 1);
});

test('猫の速さ＝基礎×(1+興奮度/100)、最大2倍', () => {
  assert.equal(catSpeed(100, 0), 100);
  assert.equal(catSpeed(100, 50), 150);
  assert.equal(catSpeed(100, 100), 200);
  assert.equal(catSpeed(100, 500), 200);
});
