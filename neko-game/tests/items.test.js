import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import {
  createItemState, updateItems, activeItems, nearestItem, placeMultiplier,
  catTarget, createHide, updateHide,
} from '../src/items.js';
import { createExcitement, updateExcitement, evaluateMotion } from '../src/excitement.js';
import { createScore, updateScore } from '../src/score.js';

const I = CONFIG.items;
const T = I.types;
// 再現できる乱数
function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}
const item = (type, x, y, extra = {}) => ({ id: 1, type, x, y, phase: 'active', age: 0, life: 10, ...extra });

function step(state, sec, rng, avoid = [], dt = 0.05) {
  let s = state;
  for (let i = 0; i < Math.round(sec / dt); i++) s = updateItems(s, dt, rng, avoid);
  return s;
}

test('時間で 予告→出現→消滅 する', () => {
  const rng = seeded(3);
  let s = createItemState(rng);
  s = step(s, I.firstSpawnSec[1] + 0.05, rng);
  assert.ok(s.list.length >= 1, '最初の出現（予告）がある');
  const id = s.list[0].id;
  assert.equal(s.list[0].phase, 'warn');
  s = step(s, I.warnSec + 0.05, rng);
  const it = s.list.find((x) => x.id === id);
  assert.equal(it.phase, 'active');
  s = step(s, I.lifeSec[1] + 0.1, rng);
  assert.ok(!s.list.some((x) => x.id === id), '寿命で消える');
});

test('同時に出る数は上限まで、出現位置は範囲内で猫から離れる', () => {
  const rng = seeded(7);
  const cat = { x: 240, y: 480 };
  let s = createItemState(rng);
  for (let k = 0; k < 40; k++) {
    s = step(s, 1, rng, [cat]);
    assert.ok(s.list.length <= I.maxCount);
    for (const it of s.list) {
      assert.ok(it.x >= I.area.minX && it.x <= I.area.maxX);
      assert.equal(it.y, CONFIG.field.floorY - I.types[it.type].radius, '床の上');
      assert.ok(it.life >= I.lifeSec[0] && it.life <= I.lifeSec[1]);
    }
  }
  assert.ok(s.nextId > 3, '何度も出現している');
});

test('近くの判定は出現中の要素だけ', () => {
  const list = [item('box', 100, 300), item('churu', 300, 300, { phase: 'warn' })];
  assert.equal(nearestItem({ x: 120, y: 300 }, list).type, 'box');
  assert.equal(nearestItem({ x: 300, y: 300 }, list), null);
  assert.equal(nearestItem({ x: 100, y: 300 + T.box.nearRadius + 1 }, list), null);
  assert.equal(activeItems(list).length, 1);
});

test('場所倍率は 近く＋一致＋興奮を保てたときだけ', () => {
  const churu = item('churu', 0, 0);
  assert.equal(placeMultiplier(churu, { excitement: 50, matched: true }), T.churu.placeMul);
  assert.equal(placeMultiplier(churu, { excitement: 50, matched: false }), 1);
  assert.equal(placeMultiplier(churu, { excitement: I.placeMinExcitement - 1, matched: true }), 1);
  assert.equal(placeMultiplier(null, { excitement: 100, matched: true }), 1);
  assert.equal(T.churu.placeMul, 2.0);
  assert.equal(T.box.placeMul, 1.8);
  assert.equal(T.scratcher.placeMul, 1.3);
});

test('猫は近くの要素に引きつけられ、興奮していると引かれにくい', () => {
  const toy = { x: 400, y: 200 };
  const cat = { x: 100, y: 600 };
  const churu = item('churu', 120, 600);
  const calm = catTarget(cat, toy, [churu], 0);
  const hot = catTarget(cat, toy, [churu], 1);
  assert.equal(calm.lure, churu);
  assert.ok(calm.weight > hot.weight);
  assert.ok(Math.abs(calm.weight - T.churu.pull) < 1e-9);
  const far = catTarget({ x: 400, y: 100 }, toy, [churu], 0);
  assert.equal(far.lure, null);
  assert.deepEqual([far.x, far.y], [toy.x, toy.y]);
});

test('チュールは段ボール・爪とぎより強く引きつけ、段ボールは興奮度が大きく下がる', () => {
  assert.ok(T.churu.pull > T.box.pull && T.box.pull > T.scratcher.pull);
  assert.ok(T.box.decayMul > T.scratcher.decayMul && T.scratcher.decayMul > 1);
});

test('物陰に隠れて出す：少し待ってから出すと一致', () => {
  const box = item('box', 200, 400);
  const inside = { x: 200, y: 400 };
  const outside = { x: 300, y: 400 };
  let h = createHide();
  for (let i = 0; i < 10; i++) h = updateHide(h, inside, [box], 0.05); // 0.5秒隠す
  assert.equal(h.hidden, true);
  assert.equal(h.score, 0);
  h = updateHide(h, outside, [box], 0.05);
  assert.ok(h.score > 0.9, `score=${h.score}`);
  for (let i = 0; i < 40; i++) h = updateHide(h, outside, [box], 0.05);
  assert.equal(h.score, 0, '時間がたつと消える');
});

test('物陰：すぐ出すと低い／チュールは物陰にならない', () => {
  let h = createHide();
  h = updateHide(h, { x: 200, y: 400 }, [item('box', 200, 400)], 0.05);
  h = updateHide(h, { x: 300, y: 400 }, [item('box', 200, 400)], 0.05);
  assert.ok(h.score < 0.1);
  const c = updateHide(createHide(), { x: 0, y: 0 }, [item('churu', 0, 0)], 0.05);
  assert.equal(c.hidden, false);
});

test('物陰の一致度は evaluateMotion に渡せる', () => {
  const ev = evaluateMotion([{ t: 0, x: 0, y: 0 }], 0.5, ['hide'], CONFIG, { hide: 0.8 });
  assert.equal(ev.match, 0.8);
  assert.equal(ev.dominant, 'hide');
});

test('隠している間は興奮度・コンボを据え置き、障害物の近くでは下がる量が増える', () => {
  const e = { ...createExcitement(), value: 50 };
  assert.equal(updateExcitement(e, { moving: false, match: 0, paused: true }, 1).value, 50);
  assert.equal(updateExcitement(e, { moving: false, match: 0, decayMul: T.box.decayMul }, 1).value, 50 - 8 * T.box.decayMul);
  let s = createScore();
  for (let i = 0; i < 25; i++) s = updateScore(s, { excitement: 50, matched: true }, 0.1);
  s = updateScore(s, { excitement: 50, matched: false, paused: true }, 1);
  assert.equal(s.combo, 2);
});
