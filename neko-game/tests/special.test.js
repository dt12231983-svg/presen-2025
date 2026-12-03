import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createSpecial, specialState, trySpecial, updateSpecial } from '../src/special.js';
import { createGame, update } from '../src/game.js';
import { putCatOnToy } from './helpers.js';

const S = CONFIG.special;
const DT = 1 / 60;
const idle = { target: null, dragging: false, tapped: false };

test('必殺技：30秒でたまる。猫が乗り気（興味あり以上）のときだけ使える。1ラウンド1回', () => {
  const sp = createSpecial();
  assert.equal(specialState(sp, 29, 2), 'charging');
  assert.equal(trySpecial(sp, 29, 2), false);
  assert.equal(specialState(sp, 30, 0), 'sleepy');
  assert.equal(trySpecial(sp, 31, 0), false, '飽きている猫には効かない');
  assert.equal(trySpecial(sp, 31, S.minMood), true);
  assert.equal(specialState(sp, 31, 3), 'active');
  updateSpecial(sp, S.invisibleSec + 0.1);
  assert.equal(specialState(sp, 40, 3), 'used');
  assert.equal(trySpecial(sp, 40, 3), false, '2回目は無い');
});

test('必殺技の最中：興奮度マックス、猫はじゃらしを見失い捕まえられない', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  for (let i = 0; i < (CONFIG.round.readySec + 0.1) / DT; i++) update(g, DT, idle);
  g.timeLeft = CONFIG.round.sec - S.chargeSec - 1;
  g.excitement.value = 40; // 興味あり
  update(g, DT, idle); // 気分を更新
  update(g, DT, { ...idle, special: true });
  assert.ok(g.events.some((e) => e.type === 'special'));
  assert.equal(g.excitement.value, CONFIG.excitement.max);
  putCatOnToy(g);
  update(g, DT, idle);
  assert.equal(g.phase, 'play', '見えないので捕まらない');
  for (let i = 0; i < S.invisibleSec / DT; i++) update(g, DT, idle);
  assert.equal(g.special.activeT, 0);
});
