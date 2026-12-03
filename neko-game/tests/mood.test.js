// 猫の気分（表情・マーク・BGM）と「！」のイベント
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { moodLevel } from '../src/excitement.js';
import { createCat, stepCat } from '../src/cat.js';
import { platforms } from '../src/field.js';
import { keepCatAway } from './helpers.js';
import { createGame, update } from '../src/game.js';

const idle = { target: null, dragging: false, tapped: false };

function playing(seed = 0.3) {
  const g = createGame(() => seed, { age: 'adult', coat: 'mike' });
  g.phase = 'play';
  g.items.nextSpawnIn = 999; // 勝手にアイテムが出ないように
  return g;
}

test('気分の段階は興奮度で 0〜3', () => {
  const [a, b, c] = CONFIG.excitement.moodLevels;
  assert.equal(moodLevel(0), 0);
  assert.equal(moodLevel(a), 1);
  assert.equal(moodLevel(b + 1), 2);
  assert.equal(moodLevel(c), 3);
  assert.equal(moodLevel(100), 3);
  assert.equal(CONFIG.excitement.moodLabels.length, 4);
  assert.equal(CONFIG.audio.bgmStepSec.length, 4);
  assert.equal(CONFIG.audio.bgmRate.length, 4);
});

test('猫が歩いた距離（足の動き）が増える', () => {
  const cat = createCat(() => 0.5);
  cat.vx = 100;
  for (let i = 0; i < 30; i++) stepCat(cat, 1 / 60, platforms());
  assert.ok(cat.stride > 0);
});

test('興奮度の段階が上がると moodup が出る', () => {
  const g = playing();
  g.excitement.value = CONFIG.excitement.moodLevels[1] + 5;
  keepCatAway(g);
  update(g, 1 / 60, idle);
  const e = g.events.find((x) => x.type === 'moodup');
  assert.ok(e, 'moodup が出る');
  assert.equal(g.mood, 2);
  keepCatAway(g);
  update(g, 1 / 60, idle);
  assert.ok(!g.events.some((x) => x.type === 'moodup'), '同じ段階では出し直さない');
});

test('障害物に気を取られると lure（！）が1回だけ出る', () => {
  const g = playing();
  keepCatAway(g);
  const floor = CONFIG.field.floorY;
  g.items.list.push({ id: 99, type: 'churu', x: g.cat.x - 60, y: floor - 18, phase: 'active', age: 0, life: 99 });
  update(g, 1 / 60, idle);
  assert.equal(g.cat.lure?.id, 99);
  assert.ok(g.events.some((x) => x.type === 'lure' && x.item === 'churu'));
  const since = g.cat.lureSince;
  update(g, 1 / 60, idle);
  assert.ok(!g.events.some((x) => x.type === 'lure'), '続けて気になっている間は出し直さない');
  assert.equal(g.cat.lureSince, since);
});
