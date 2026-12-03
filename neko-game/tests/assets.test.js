import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONFIG } from '../src/config.js';
import { expectedAssets, parseManifest, getImage, getSoundData } from '../src/assets.js';
import { SYNTH } from '../src/synth.js';
import { soundForEvent, loadMuted, saveMuted } from '../src/audio.js';
import { createGame, update, meowLevel } from '../src/game.js';
import { keepCatAway } from './helpers.js';

const DT = 1 / 60;
const idle = { target: null, dragging: false, tapped: false };
// 期間中に出たイベントをすべて集める
function collect(g, sec, inp = idle) {
  const out = [];
  for (let i = 0; i < Math.round(sec / DT); i++) {
    update(g, DT, inp);
    out.push(...g.events);
  }
  return out;
}

test('差し替えできる素材：猫 年齢3×柄4（老猫は座り込みも）・おもちゃ3・アイテム3・音', () => {
  const { images, sounds } = expectedAssets();
  assert.equal(images.filter((n) => /^cat_[a-z]+_[a-z]+$/.test(n)).length, 12);
  assert.deepEqual(images.filter((n) => n.endsWith('_sit')).map((n) => n.split('_')[1]), ['senior', 'senior', 'senior', 'senior']);
  assert.deepEqual(images.filter((n) => n.startsWith('toy_')), ['toy_mouse', 'toy_string', 'toy_jarashi']);
  assert.deepEqual(images.filter((n) => n.startsWith('item_')), ['item_churu', 'item_box', 'item_scratcher']);
  assert.ok(sounds.includes('bgm') && sounds.includes('meow_high'));
});

test('素材の無い音はすべて仮の音で鳴る（BGMは別処理）', () => {
  for (const s of expectedAssets().sounds) if (s !== 'bgm') assert.equal(typeof SYNTH[s], 'function', s);
});

test('manifest：知っている名前だけ読み、知らない名前は報告', () => {
  const m = parseManifest({
    images: { cat_adult_mike: 'images/coco.png', dog: 'images/dog.png', toy_mouse: '' },
    sounds: { meow_low: 'sounds/m.mp3' },
  });
  assert.deepEqual(m.images, { cat_adult_mike: 'images/coco.png' });
  assert.deepEqual(m.sounds, { meow_low: 'sounds/m.mp3' });
  assert.deepEqual(m.unknown, ['dog']);
  assert.deepEqual(parseManifest(null), { images: {}, sounds: {}, unknown: [] });
});

test('リポジトリの manifest.json は正しいJSONで、知らない名前が無い', () => {
  const json = JSON.parse(readFileSync(new URL('../assets/manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(parseManifest(json).unknown, []);
});

test('読み込んでいない素材は null（仮図形・仮の音になる）', () => {
  assert.equal(getImage('cat_adult_mike'), null);
  assert.equal(getSoundData('bgm'), null);
});

test('イベント→効果音', () => {
  assert.equal(soundForEvent({ type: 'meow', level: 'high' }), 'meow_high');
  assert.equal(soundForEvent({ type: 'gameover', newRecord: true }), 'record');
  assert.equal(soundForEvent({ type: 'gameover', newRecord: false }), 'gameover');
  assert.equal(soundForEvent({ type: 'catch' }), 'catch');
  assert.equal(soundForEvent({ type: 'unknown' }), null);
});

test('ミュートの保存（保存できない環境でも落ちない）', () => {
  const m = {};
  const st = { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } };
  assert.equal(loadMuted(st), false);
  saveMuted(st, true);
  assert.equal(loadMuted(st), true);
  const broken = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.equal(loadMuted(broken), false);
  saveMuted(broken, true);
});

test('鳴き声は興奮度で変わる', () => {
  const [a, b] = CONFIG.audio.meowLevels;
  assert.equal(meowLevel(0), 'low');
  assert.equal(meowLevel(a), 'mid');
  assert.equal(meowLevel(b), 'high');
  assert.equal(meowLevel(100), 'high');
});

test('プレイ中に鳴き声・アイテムの予告と出現、捕まると catch のイベントが出る', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  const ev = collect(g, 20);
  assert.ok(ev.some((e) => e.type === 'catch'), '捕まった');
  const g2 = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  const ev2 = [];
  for (let i = 0; i < 60 * 8; i++) {
    keepCatAway(g2); // 捕まらないよう猫を隅に置き続ける
    update(g2, DT, idle);
    ev2.push(...g2.events);
  }
  assert.ok(ev2.some((e) => e.type === 'meow' && e.level === 'low'), '鳴き声（興奮度0なら low）');
  assert.ok(ev2.some((e) => e.type === 'warn'), '予告');
  assert.ok(ev2.some((e) => e.type === 'appear'), '出現');
});

test('老猫の座り込み・コンボ・ハイスコア更新のイベント', () => {
  const g = createGame(() => 0.5, { age: 'senior', coat: 'black' });
  assert.ok(collect(g, 3 + CONFIG.round.readySec).some((e) => e.type === 'sit'));

  // 得意な「円を描く」でドラッグし続けるとコンボのイベントが出る
  const c = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  c.favorites = ['circle'];
  const combos = [];
  for (let i = 0; i < 60 * (5 + CONFIG.round.readySec); i++) {
    const a = (i / 60) * 2 * Math.PI;
    keepCatAway(c); // 捕まらないよう猫を隅に置き続ける
    update(c, DT, { target: { x: 240 + 80 * Math.cos(a), y: 350 + 80 * Math.sin(a) }, dragging: true, tapped: i === 0 });
    combos.push(...c.events.filter((e) => e.type === 'combo').map((e) => e.combo));
  }
  assert.ok(combos.length >= 2, `combo events: ${combos}`);
  assert.deepEqual(combos, [...combos].sort((x, y) => x - y), 'コンボ数は増えていく');

  const st = { getItem: () => null, setItem() {} };
  const o = createGame(() => 0.5, { age: 'adult', coat: 'mike' }, CONFIG, st);
  collect(o, CONFIG.round.readySec + 0.1);
  o.round = CONFIG.round.count; // 最終ラウンド
  o.timeLeft = 0.01;
  o.score.raw = 100;
  collect(o, 0.1);
  assert.equal(o.phase, 'result');
  collect(o, 1);
  const ev = collect(o, DT, { ...idle, tapped: true });
  assert.ok(ev.some((e) => e.type === 'gameover' && e.newRecord === true));
  assert.ok(ev.some((e) => e.type === 'ui'));
});
