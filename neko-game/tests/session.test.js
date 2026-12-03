import { test } from 'node:test';
import { putCatOnToy, keepCatAway } from './helpers.js';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { roundSpeedFactor, mood, loadHighScore, recordHighScore } from '../src/session.js';
import { createGame, update } from '../src/game.js';

const idle = { target: null, dragging: false, tapped: false };
const tap = { ...idle, tapped: true };
const DT = 1 / 60;
const run = (g, sec, inp = idle) => { for (let i = 0; i < Math.round(sec / DT); i++) update(g, DT, inp); };
const runUntil = (g, phase, maxSec = 60) => { for (let i = 0; i < maxSec / DT && g.phase !== phase; i++) update(g, DT, idle); };
// localStorage の代わり
function memStorage(init = {}) {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m };
}
const brokenStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };

test('ラウンド係数：1ラウンド目は1.0、以降 +5%/ラウンド', () => {
  assert.equal(roundSpeedFactor(1), 1);
  assert.ok(Math.abs(roundSpeedFactor(3) - (1 + 2 * CONFIG.difficulty.catSpeedPerRound)) < 1e-9);
});

test('台詞の出し分け', () => {
  assert.equal(mood(800, 800), 'high');
  assert.equal(mood(799, 800), 'low');
  for (const age of Object.values(CONFIG.ages)) assert.ok(age.lines.caught && age.lines.high && age.lines.low);
  assert.equal(CONFIG.ages.senior.lines.low, '……zzzにゃ');
});

test('ハイスコアの読み書き（保存できない環境でも落ちない）', () => {
  const st = memStorage({ [CONFIG.highScoreKey]: '1200' });
  assert.equal(loadHighScore(st), 1200);
  assert.deepEqual(recordHighScore(st, 1000, 1200), { highScore: 1200, isNewRecord: false });
  assert.deepEqual(recordHighScore(st, 1500, 1200), { highScore: 1500, isNewRecord: true });
  assert.equal(st.m[CONFIG.highScoreKey], '1500');
  assert.equal(loadHighScore(memStorage({ [CONFIG.highScoreKey]: 'abc' })), 0);
  assert.equal(loadHighScore(brokenStorage), 0);
  assert.deepEqual(recordHighScore(brokenStorage, 10, 0), { highScore: 10, isNewRecord: true });
  assert.equal(loadHighScore(null), 0);
});

test('3・2・1 のカウントダウンのあと、1ラウンドは60秒。時間はプレイ中だけ減る', () => {
  assert.equal(CONFIG.round.sec, 60);
  assert.equal(CONFIG.round.readySec, 3);
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  const counts = [];
  for (let i = 0; i < (CONFIG.round.readySec + 0.1) / DT; i++) {
    update(g, DT, idle);
    counts.push(...g.events.filter((e) => e.type === 'count').map((e) => e.n));
    if (i === 0) assert.equal(g.timeLeft, 60, 'カウント中は減らない');
  }
  assert.deepEqual(counts, [3, 2, 1]);
  assert.equal(g.phase, 'play');
  run(g, 1);
  assert.ok(Math.abs(g.timeLeft - (60 - 1 - (0.1 - DT))) < 0.1);
});

test('時間切れでタイムアップ。リザルト中は減らない', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  run(g, CONFIG.round.readySec + 0.1);
  g.timeLeft = 0.5;
  for (let i = 0; i < 60; i++) {
    keepCatAway(g);
    update(g, DT, idle);
  }
  assert.equal(g.phase, 'result');
  assert.equal(g.lastResult.reason, 'timeout');
  run(g, 1);
  assert.equal(g.phase, 'result');
});

test('リザルト→次のラウンドで猫が速くなり、合計は持ち越す', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  const base1 = g.cat.baseSpeed;
  runUntil(g, 'result');
  g.totalScore = 300;
  run(g, 1);
  update(g, DT, tap);
  assert.equal(g.round, 2);
  assert.equal(g.phase, 'ready');
  assert.equal(g.totalScore, 300);
  assert.ok(Math.abs(g.cat.baseSpeed / base1 - roundSpeedFactor(2)) < 1e-9);
});

test('3ラウンド目が終わったら結果発表→ハイスコア保存→タイトル→新しいゲーム', () => {
  const st = memStorage({ [CONFIG.highScoreKey]: '100', [CONFIG.tutorial.doneKey]: '1' }); // チュートリアルは見たことにする
  const g = createGame(() => 0.5, { age: 'senior', coat: 'white' }, CONFIG, st);
  assert.equal(g.highScore, 100);
  for (let r = 1; r <= CONFIG.round.count; r++) {
    assert.equal(g.round, r);
    run(g, CONFIG.round.readySec + 0.1);
    g.timeLeft = 0.5;
    g.score.raw = r === CONFIG.round.count ? 200 : 0; // 老猫×1.5 → 300点
    run(g, 0.6);
    assert.equal(g.phase, 'result');
    run(g, 1);
    update(g, DT, tap);
  }
  assert.equal(g.phase, 'gameover');
  assert.equal(g.gameResult.total, 300);
  assert.equal(g.gameResult.rounds, 3);
  assert.equal(g.gameResult.isNewRecord, true);
  assert.equal(st.m[CONFIG.highScoreKey], '300');
  update(g, DT, tap);
  assert.equal(g.phase, 'gameover', '表示直後のタップは無視');
  run(g, 1);
  update(g, DT, tap);
  assert.equal(g.phase, 'title');
  update(g, DT, { ...idle, actions: [{ kind: 'start', key: 'start' }] });
  assert.deepEqual([g.phase, g.round, g.totalScore, g.timeLeft], ['ready', 1, 0, 60]);
});

test('捕まったらそのラウンドは終わり、次のラウンドへ（3ラウンド目なら結果発表）', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  run(g, CONFIG.round.readySec + 0.1);
  putCatOnToy(g);
  update(g, DT, idle);
  assert.equal(g.lastResult.reason, 'caught');
  run(g, 1);
  update(g, DT, tap);
  assert.equal(g.phase, 'ready');
  assert.equal(g.round, 2);
  g.round = CONFIG.round.count;
  run(g, CONFIG.round.readySec + 0.1);
  putCatOnToy(g);
  update(g, DT, idle);
  run(g, 1);
  update(g, DT, tap);
  assert.equal(g.phase, 'gameover');
});
