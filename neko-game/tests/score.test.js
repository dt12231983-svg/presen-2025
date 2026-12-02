import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createScore, updateScore, finalizeRound, comboMultiplier, basePoint } from '../src/score.js';

const S = CONFIG.score;
const inp = { excitement: 50, matched: false, placeMul: 1, favoriteToy: false, basePointCap: Infinity };
const near = (a, b) => Math.abs(a - b) < 1e-6;

// dt刻みで sec 秒進める
function run(state, input, sec, dt = 0.1) {
  let s = state;
  for (let i = 0; i < Math.round(sec / dt); i++) s = updateScore(s, input, dt);
  return s;
}

test('基本点＝興奮度×定数（上限あり）', () => {
  assert.equal(basePoint(50), 50 * S.pointPerExcitement);
  assert.equal(basePoint(100, 40), 40);
});

test('コンボ倍率は ×1.0〜×3.0', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.ok(near(comboMultiplier(1), 1 + S.comboMulStep));
  assert.equal(comboMultiplier(1000), S.comboMulMax);
});

test('一致が続くとコンボが上がり、毎秒の加算が増える', () => {
  const s = run(createScore(), { ...inp, matched: true }, 3.05);
  assert.equal(s.combo, 3);
  assert.ok(near(s.gainPerSec, 50 * comboMultiplier(3)));
  assert.equal(s.maxCombo, 3);
});

test('外すとリセット（猶予時間を過ぎたら）、最高コンボは残る', () => {
  let s = run(createScore(), { ...inp, matched: true }, 3.05);
  s = updateScore(s, inp, S.comboGraceSec / 2);
  assert.equal(s.combo, 3, '猶予内は維持');
  s = updateScore(s, inp, S.comboGraceSec);
  assert.equal(s.combo, 0);
  assert.equal(s.comboMul, 1);
  assert.equal(s.maxCombo, 3);
});

test('場所倍率と好きなおもちゃボーナス(×1.2)が掛かる', () => {
  const s = updateScore(createScore(), { ...inp, placeMul: 2, favoriteToy: true }, 1);
  assert.ok(near(s.raw, 50 * 2 * S.favoriteToyMul));
});

test('興奮度0なら得点は増えない', () => {
  assert.equal(run(createScore(), { ...inp, excitement: 0, matched: true }, 2).raw, 0);
});

test('ラウンド得点は年齢倍率を掛けて確定', () => {
  const s = updateScore(createScore(), inp, 1); // 50点
  assert.deepEqual(finalizeRound(s, 1.5), { roundScore: 75, maxCombo: 0 });
});
