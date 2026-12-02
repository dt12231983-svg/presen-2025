import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createCat, updateCat } from '../src/cat.js';
import { createGame, update, pickFavorites } from '../src/game.js';

const idle = { target: null, dragging: false, tapped: false };

test('猫はじゃらしに近づき、いずれ捕まえる', () => {
  const cat = createCat(() => 0.5);
  const toy = { x: 240, y: 200 };
  let caught = false;
  for (let i = 0; i < 60 * 10 && !caught; i++) caught = updateCat(cat, toy, cat.baseSpeed, 1 / 60);
  assert.ok(caught);
});

test('得意な動かし方は1〜2個、重複なし', () => {
  for (let i = 0; i < 50; i++) {
    const f = pickFavorites();
    assert.ok(f.length >= 1 && f.length <= 2);
    assert.equal(new Set(f).size, f.length);
  }
});

test('タップ・ドラッグでじゃらしが動く', () => {
  const g = createGame(() => 0.5);
  update(g, 1 / 60, { target: { x: 100, y: 300 }, dragging: false, tapped: true });
  for (let i = 0; i < 60; i++) update(g, 1 / 60, { target: { x: 100, y: 300 }, dragging: false, tapped: false });
  assert.deepEqual([g.toy.x, g.toy.y], [100, 300]);
  update(g, 1 / 60, { target: { x: 120, y: 310 }, dragging: true, tapped: false });
  assert.deepEqual([g.toy.x, g.toy.y], [120, 310]);
});

test('放っておくと捕まってラウンド終了、タップで次ラウンド', () => {
  const g = createGame(() => 0.5);
  for (let i = 0; i < 60 * 20 && g.phase !== 'caught'; i++) update(g, 1 / 60, idle);
  assert.equal(g.phase, 'caught');
  for (let i = 0; i < 60; i++) update(g, 1 / 60, idle);
  update(g, 1 / 60, { ...idle, tapped: true });
  assert.equal(g.round, 2);
  assert.equal(g.phase, 'ready');
  assert.ok(CONFIG.round.readySec > 0);
});
