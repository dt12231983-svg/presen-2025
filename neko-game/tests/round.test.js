import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { drawRoundSetup, toyBoosts } from '../src/round.js';
import { evaluateMotion } from '../src/excitement.js';
import { createCat, createSit, updateSit, updateCat } from '../src/cat.js';
import { catTarget } from '../src/items.js';
import { createGame, update } from '../src/game.js';
import { titleLayout, titleHitTest } from '../src/title.js';

const A = CONFIG.ages;
const idle = { target: null, dragging: false, tapped: false };
const center = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

test('年齢ごとの倍率は仕様どおり（得点・興奮の上がりやすさ・子猫は基本点の上限が低い）', () => {
  assert.deepEqual([A.kitten.scoreMul, A.adult.scoreMul, A.senior.scoreMul], [0.7, 1.0, 1.5]);
  assert.deepEqual([A.kitten.excitementMul, A.adult.excitementMul, A.senior.excitementMul], [1.3, 1.0, 0.6]);
  assert.ok(A.kitten.basePointCap < A.adult.basePointCap);
  assert.deepEqual([A.kitten.name, A.adult.name, A.senior.name], ['まる', 'ココ', 'ごん']);
});

test('子猫は速く機敏、老猫は遅い（食いつき：子猫は気が散りにくい）', () => {
  const rng = () => 0.5;
  const k = createCat(rng, CONFIG.cat, A.kitten);
  const a = createCat(rng, CONFIG.cat, A.adult);
  const s = createCat(rng, CONFIG.cat, A.senior);
  assert.ok(k.baseSpeed > a.baseSpeed && a.baseSpeed > s.baseSpeed);
  assert.ok(k.steer > a.steer && a.steer > s.steer);
  const toy = { x: 400, y: 200 };
  const cat = { x: 100, y: 600 };
  const churu = { id: 1, type: 'churu', x: 120, y: 600, phase: 'active', age: 0, life: 10 };
  const wk = catTarget(cat, toy, [churu], 0.5, CONFIG.items, A.kitten.lureMul).weight;
  const ws = catTarget(cat, toy, [churu], 0.5, CONFIG.items, A.senior.lureMul).weight;
  assert.ok(wk < ws);
});

test('基礎スピードは固定値＋少しランダム', () => {
  const lo = createCat(() => 0, CONFIG.cat, A.adult).baseSpeed;
  const hi = createCat(() => 0.999, CONFIG.cat, A.adult).baseSpeed;
  assert.ok(lo < CONFIG.cat.baseSpeed && hi > CONFIG.cat.baseSpeed);
  assert.ok(hi / lo < (1 + CONFIG.cat.speedJitter) / (1 - CONFIG.cat.speedJitter) + 1e-9);
});

test('ラウンドの抽選：おもちゃ・好きなおもちゃ・得意な動き1〜2個', () => {
  const toys = Object.keys(CONFIG.toys);
  let fav = 0;
  for (let i = 0; i < 200; i++) {
    const s = drawRoundSetup();
    assert.ok(toys.includes(s.toy) && toys.includes(s.favoriteToy));
    assert.equal(s.isFavoriteToy, s.toy === s.favoriteToy);
    assert.ok(s.favorites.length >= 1 && s.favorites.length <= 2);
    if (s.isFavoriteToy) fav++;
  }
  assert.ok(fav > 20 && fav < 120, `好きなおもちゃに当たる回数 ${fav}`);
});

test('おもちゃの得意技は一致しやすい（上限1）', () => {
  assert.deepEqual(Object.keys(toyBoosts('mouse')), ['zigzag', 'stopBurst']);
  assert.deepEqual(Object.keys(toyBoosts('string')), ['drag', 'circle']);
  assert.deepEqual(Object.keys(toyBoosts('jarashi')), ['shake', 'hide']);
  const s = [{ t: 0, x: 0, y: 0 }];
  assert.equal(evaluateMotion(s, 0.5, ['hide'], CONFIG, { hide: 0.6 }, toyBoosts('jarashi')).match, 0.6 * CONFIG.toySpecialtyMul);
  assert.equal(evaluateMotion(s, 0.5, ['hide'], CONFIG, { hide: 0.95 }, toyBoosts('jarashi')).match, 1);
  assert.equal(evaluateMotion(s, 0.5, ['hide'], CONFIG, { hide: 0.6 }, toyBoosts('mouse')).match, 0.6);
});

test('老猫：速すぎ・遅すぎが続くと座り込み、ちょうどよい速さを数秒続けると復帰', () => {
  const sit = A.senior.sit;
  const ok = (sit.minSpeed + sit.maxSpeed) / 2;
  let s = createSit();
  s = updateSit(s, sit.maxSpeed * 2, sit.outSec - 0.1, sit);
  assert.equal(s.sitting, false, 'すぐには座らない');
  s = updateSit(s, sit.maxSpeed * 2, 0.2, sit);
  assert.equal(s.sitting, true, '速すぎて座り込み');
  s = updateSit(s, ok, sit.recoverSec - 0.5, sit);
  s = updateSit(s, 0, 0.1, sit); // 途中で外れるとやり直し
  s = updateSit(s, ok, sit.recoverSec - 0.1, sit);
  assert.equal(s.sitting, true);
  s = updateSit(s, ok, 0.2, sit);
  assert.equal(s.sitting, false, '復帰');
  assert.equal(updateSit(createSit(), 0, 10, A.adult.sit).sitting, false, '成猫は座らない');
  assert.equal(updateSit(createSit(), 0, 10, sit, true).sitting, false, '物陰に隠している間は判定しない');
});

test('座り込み中の老猫は追わず、得点が入らず、興奮度が下がる', () => {
  const g = createGame(() => 0.5, { age: 'senior', coat: 'black' });
  for (let i = 0; i < 60 * 3; i++) update(g, 1 / 60, idle); // 放置→遅すぎて座り込み
  assert.equal(g.sit.sitting, true);
  g.excitement.value = 50;
  g.score.raw = 10;
  const pos = [g.cat.x, g.cat.y];
  for (let i = 0; i < 60; i++) update(g, 1 / 60, idle);
  assert.ok(Math.hypot(g.cat.x - pos[0], g.cat.y - pos[1]) < 1);
  assert.equal(g.score.raw, 10);
  assert.ok(g.excitement.value < 50);
  assert.equal(g.phase, 'play');
});

test('タイトル：年齢と柄を選んで始める', () => {
  const g = createGame(() => 0.5);
  assert.equal(g.phase, 'title');
  const L = titleLayout();
  const btn = (kind, key) => center(L.find((b) => b.kind === kind && b.key === key));
  assert.deepEqual(titleHitTest(btn('age', 'kitten')), { kind: 'age', key: 'kitten' });
  assert.equal(titleHitTest({ x: -10, y: -10 }), null);
  update(g, 1 / 60, { ...idle, tapped: true, actions: [titleHitTest(btn('age', 'senior')), titleHitTest(btn('coat', 'hachiware'))] });
  assert.equal(g.phase, 'title');
  update(g, 1 / 60, { ...idle, tapped: true, actions: [titleHitTest(btn('start', 'start'))] });
  assert.equal(g.phase, 'ready');
  assert.equal(g.age, A.senior);
  assert.equal(g.coat, 'hachiware');
  for (const b of L) assert.ok(b.x >= 0 && b.x + b.w <= CONFIG.world.width, `${b.key} が画面内`);
});

test('止まった猫は動かない（速さ0）', () => {
  const c = createCat(() => 0.5, CONFIG.cat, A.adult);
  updateCat(c, { x: 0, y: 0 }, 0, 1);
  assert.deepEqual([c.x, c.y], [CONFIG.cat.startX, CONFIG.cat.startY]);
});
