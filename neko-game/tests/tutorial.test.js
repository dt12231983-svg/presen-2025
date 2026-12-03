import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { createGame, update } from '../src/game.js';
import { titleLayout } from '../src/title.js';
import { createTutorial, updateTutorial, tutorialKey, TUTORIAL_STEPS } from '../src/tutorial.js';

const T = CONFIG.tutorial;
const DT = 1 / 60;
const idle = { target: null, dragging: false, tapped: false, yank: false, holding: false, down: false, actions: [] };
const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
const startAction = (kind) => {
  const b = titleLayout().find((x) => x.kind === kind);
  return { kind: b.kind, key: b.key };
};

/** 「できた！」の表示を待って次の手順へ */
function waitClear(tut) {
  let r = null;
  for (let i = 0; i < (T.clearSec + 0.1) / DT && r !== 'next' && r !== 'done'; i++) r = updateTutorial(tut, {}, DT, T);
  return r;
}

test('チュートリアル：やってみる手順はできたら次へ、説明はタップで次へ', () => {
  const tut = createTutorial();
  assert.equal(tutorialKey(tut), 'goal');
  assert.equal(updateTutorial(tut, { tapped: true }, DT, T), null, '出てすぐのタップでは進まない');
  for (let i = 0; i < T.infoMinSec / DT; i++) updateTutorial(tut, {}, DT, T);
  assert.equal(updateTutorial(tut, { tapped: true }, DT, T), 'next');
  assert.equal(tutorialKey(tut), 'move');
  assert.equal(updateTutorial(tut, { moveDist: T.moveDist / 2 }, DT, T), null);
  assert.equal(updateTutorial(tut, { moveDist: T.moveDist / 2 }, DT, T), 'clear');
  assert.equal(waitClear(tut), 'next');
  assert.equal(tutorialKey(tut), 'up');
  assert.equal(updateTutorial(tut, { raised: false }, DT, T), null);
  assert.equal(updateTutorial(tut, { raised: true }, DT, T), 'clear');
  waitClear(tut);
  assert.equal(tutorialKey(tut), 'down');
  assert.equal(updateTutorial(tut, { raised: true }, DT, T), null);
  assert.equal(updateTutorial(tut, { raised: false }, DT, T), 'clear');
  waitClear(tut);
  assert.equal(tutorialKey(tut), 'hold');
  let r = null;
  for (let i = 0; i < (T.holdSec + 0.1) / DT && r !== 'clear'; i++) r = updateTutorial(tut, { holding: true }, DT, T);
  assert.equal(r, 'clear');
  waitClear(tut);
  for (const key of ['special', 'dodge']) {
    assert.equal(tutorialKey(tut), key);
    for (let i = 0; i < T.infoMinSec / DT + 1; i++) updateTutorial(tut, {}, DT, T);
    r = updateTutorial(tut, { tapped: true }, DT, T);
  }
  assert.equal(r, 'done');
  assert.equal(tut.done, true);
  assert.equal(TUTORIAL_STEPS.length, 7);
});

test('初めての「あそぶ」はチュートリアル、スキップでカウントダウン、2回目からは出ない', () => {
  const storage = memStorage();
  const g = createGame(() => 0.5, null, CONFIG, storage);
  update(g, DT, { ...idle, tapped: true, actions: [startAction('start')] });
  assert.equal(g.phase, 'tutorial');
  for (let i = 0; i < 120; i++) update(g, DT, idle);
  assert.equal(g.phase, 'tutorial', '待っていても勝手には進まない');
  update(g, DT, { ...idle, skipTutorial: true });
  assert.equal(g.phase, 'ready');
  assert.equal(g.round, 1);

  const g2 = createGame(() => 0.5, null, CONFIG, storage);
  update(g2, DT, { ...idle, tapped: true, actions: [startAction('start')] });
  assert.equal(g2.phase, 'ready', '一度見たら出ない');
  const g3 = createGame(() => 0.5, null, CONFIG, storage);
  update(g3, DT, { ...idle, tapped: true, actions: [startAction('help')] });
  assert.equal(g3.phase, 'tutorial', '❓ならもう一度見られる');
});

test('チュートリアル中：2回タップで実際にじゃらしが上がって手順が進む、猫は動かない', () => {
  const g = createGame(() => 0.5, null, CONFIG, memStorage());
  update(g, DT, { ...idle, tapped: true, actions: [startAction('help')] });
  g.tutorial.step = 2; // 'up'
  const catX = g.cats[0].x;
  update(g, DT, { ...idle, tapped: true, target: { x: 240, y: 300 } });
  update(g, DT, { ...idle, yank: true });
  assert.equal(g.toy.raised, true);
  assert.equal(g.tutorial.clearT > 0, true);
  for (let i = 0; i < 60; i++) update(g, DT, idle);
  assert.equal(tutorialKey(g.tutorial), 'down');
  assert.equal(g.cats[0].x, catX);
});
