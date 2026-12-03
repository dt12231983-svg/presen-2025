import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createGame, update, pickFavorites } from '../src/game.js';
import { controlToField } from '../src/field.js';

const idle = { target: null, dragging: false, tapped: false };

test('得意な動かし方は1〜2個、重複なし', () => {
  for (let i = 0; i < 50; i++) {
    const f = pickFavorites();
    assert.ok(f.length >= 1 && f.length <= 2);
    assert.equal(new Set(f).size, f.length);
  }
});

test('タップ・ドラッグでじゃらしが動く（指より下にぶら下がる）', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  const cam = g.camX;
  update(g, 1 / 60, { target: { x: 240, y: 300 }, dragging: false, tapped: true });
  const want = controlToField({ x: 240, y: 300 }, cam);
  for (let i = 0; i < 60; i++) update(g, 1 / 60, { target: { x: 240, y: 300 }, dragging: false, tapped: false });
  assert.ok(Math.abs(g.toy.x - want.x) < 1 && Math.abs(g.toy.y - want.y) < 1);
  assert.ok(g.toy.y > 300, '指より下');
  update(g, 1 / 60, { target: { x: 250, y: 310 }, dragging: true, tapped: false });
  const want2 = controlToField({ x: 250, y: 310 }, g.camX);
  assert.ok(Math.abs(g.toy.x - want2.x) < 6 && Math.abs(g.toy.y - want2.y) < 1);
});

test('放っておくと捕まってラウンド終了、タップで次ラウンド', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  for (let i = 0; i < 60 * 20 && g.phase !== 'result'; i++) update(g, 1 / 60, idle);
  assert.equal(g.phase, 'result');
  for (let i = 0; i < 60; i++) update(g, 1 / 60, idle);
  update(g, 1 / 60, { ...idle, tapped: true });
  assert.equal(g.round, 2);
  assert.equal(g.phase, 'ready');
  assert.ok(CONFIG.round.readySec > 0);
});

test('捕まるとラウンド得点が確定して合計に加算、次ラウンドで得点は0から', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  for (let i = 0; i < 60 * 3; i++) update(g, 1 / 60, idle);
  g.score.raw = 123.4; // 得点が入っている状態を作る
  for (let i = 0; i < 60 * 20 && g.phase !== 'result'; i++) update(g, 1 / 60, idle);
  assert.equal(g.phase, 'result');
  assert.equal(g.lastResult.roundScore, Math.round(123.4 * g.age.scoreMul));
  assert.equal(g.totalScore, g.lastResult.roundScore);
  for (let i = 0; i < 60; i++) update(g, 1 / 60, idle);
  update(g, 1 / 60, { ...idle, tapped: true });
  assert.equal(g.score.raw, 0);
  assert.equal(g.totalScore, Math.round(123.4 * g.age.scoreMul));
});

test('ラウンド開始のタップ位置にはじゃらしが飛ばない（次の操作から動く）', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  const stale = { target: { x: 240, y: 650 }, dragging: false, tapped: false };
  for (let i = 0; i < 30; i++) update(g, 1 / 60, stale);
  assert.deepEqual([g.toy.x, g.toy.y], [CONFIG.toy.startX, CONFIG.toy.startY]);
  update(g, 1 / 60, { target: { x: 240, y: 300 }, dragging: false, tapped: true });
  assert.notDeepEqual([g.toy.tx, g.toy.ty], [CONFIG.toy.startX, CONFIG.toy.startY]);
});

test('画面設定の値（スマホ向け）', () => {
  assert.ok(CONFIG.view.maxDpr >= 1 && CONFIG.view.maxDpr <= 3);
  assert.ok(CONFIG.view.maxDt > 0 && CONFIG.view.maxDt <= 0.1);
});

test('あきらめる：今の得点までで結果発表へ（遊んでいる間だけ）', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  g.score.raw = 123;
  update(g, 1 / 60, { ...idle, giveUp: true });
  assert.equal(g.phase, 'gameover');
  assert.ok(g.gameResult.total > 0);
  update(g, 1 / 60, { ...idle, giveUp: true });
  assert.equal(g.phase, 'gameover', '結果画面では効かない');
});
