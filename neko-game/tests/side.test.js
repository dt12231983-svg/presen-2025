// 横から見た部屋：操作（指の下にぶら下がる・ダブルタップ・長押し）、猫の緩急、タワー、3匹モード
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { platforms, groundBelow, controlToField, fieldToControl, updateCamera } from '../src/field.js';
import { createToy, startYank, updateToy } from '../src/toy.js';
import { isDoubleTap, isLongPress } from '../src/input.js';
import { createCat, stepCat, catches, speedZone, createSit, updateSit } from '../src/cat.js';
import { thinkCat, pounce } from '../src/catAI.js';
import { createGame, update } from '../src/game.js';
import { putCatOnToy, keepCatAway } from './helpers.js';

const F = CONFIG.field;
const DT = 1 / 60;
const idle = { target: null, dragging: false, tapped: false };

test('指の位置→じゃらし：いつも指より下にぶら下がり、床より上', () => {
  for (const y of [0, CONFIG.control.top, 300, CONFIG.control.bottom, 790]) {
    const p = controlToField({ x: 100, y }, 200);
    assert.equal(p.x, 300, 'カメラの分ずれる');
    assert.ok(p.y > y || p.y >= CONFIG.control.toyBottom - 1, `y=${y}`);
    assert.ok(p.y <= CONFIG.control.toyBottom && p.y >= CONFIG.control.toyTop);
  }
  const back = fieldToControl(controlToField({ x: 120, y: 300 }, 50), 50);
  assert.ok(Math.abs(back.x - 120) < 1e-9 && Math.abs(back.y - 300) < 1e-9);
});

test('カメラはじゃらしが端に寄ったら追い、部屋の外は映さない', () => {
  let cam = 0;
  for (let i = 0; i < 300; i++) cam = updateCamera(cam, 900, DT);
  assert.ok(900 - cam <= F.camera.deadRight + 1);
  for (let i = 0; i < 600; i++) cam = updateCamera(cam, F.width, DT);
  assert.equal(Math.round(cam), F.width - CONFIG.world.width);
});

test('ダブルタップと長押しの判定', () => {
  const c = CONFIG.control;
  assert.equal(isDoubleTap({ t: 0, x: 0, y: 0 }, { t: c.doubleTapSec - 0.01, x: 10, y: 10 }), true);
  assert.equal(isDoubleTap({ t: 0, x: 0, y: 0 }, { t: c.doubleTapSec + 0.1, x: 0, y: 0 }), false, '遅い');
  assert.equal(isDoubleTap({ t: 0, x: 0, y: 0 }, { t: 0.1, x: 200, y: 0 }), false, '離れている');
  assert.equal(isLongPress(0, c.longPressSec + 0.01, false), true);
  assert.equal(isLongPress(0, c.longPressSec + 0.01, true), false, '動かしたらドラッグ');
  assert.equal(isLongPress(null, 10, false), false, '離している');
});

test('ダブルタップ：引き上げ→もう一度で床に下ろす／長押し：その場で小刻みにゆれる', () => {
  const toy = createToy();
  const run = (n) => {
    for (let i = 0; i < n; i++) updateToy(toy, DT, false);
  };
  assert.equal(startYank(toy), 'up');
  assert.equal(startYank(toy), null, '続けて押しすぎは無視');
  run(60);
  assert.equal(toy.y, CONFIG.toy.yank.topY, '上まで上がって止まる');
  assert.equal(startYank(toy), 'down');
  run(60);
  assert.equal(toy.y, CONFIG.field.floorY - CONFIG.toy.radius, '床に下りる');
  run(40);
  assert.equal(startYank(toy), 'up', 'また上げられる');
  const xs = [];
  for (let i = 0; i < 60; i++) {
    updateToy(toy, DT, true);
    xs.push(toy.x);
  }
  const amp = (Math.max(...xs) - Math.min(...xs)) / 2;
  assert.ok(Math.abs(amp - CONFIG.toy.shake.amp) < 2, `ゆれ幅 ${amp}`);
});

test('猫は重力で落ち、タワーの段に上から着地する（下からはすり抜ける）', () => {
  const plats = platforms();
  const p = plats[0];
  assert.equal(groundBelow((p.x1 + p.x2) / 2, p.y - 50, plats), p.y);
  assert.equal(groundBelow(5, 0, plats), F.floorY);
  const cat = createCat(() => 0.5);
  cat.x = (p.x1 + p.x2) / 2;
  cat.y = F.floorY;
  cat.vy = -Math.sqrt(2 * F.gravity * (F.floorY - p.y + 30));
  cat.onGround = false;
  let landed = null;
  for (let i = 0; i < 120 && landed == null; i++) {
    stepCat(cat, DT, plats);
    if (cat.landed) landed = cat.y;
  }
  assert.equal(landed, p.y, '段に乗る');
  cat.vx = 300; // 端から歩いて落ちる
  for (let i = 0; i < 120; i++) stepCat(cat, DT, plats);
  assert.equal(cat.y, F.floorY);
});

test('緩急：忍び寄り→おしりプリプリ→飛びかかり→ひと休み。外れたら「かわした」', () => {
  const cat = createCat(() => 0.5, CONFIG.cat, CONFIG.ages.adult, { ageKey: 'adult' });
  const toy = { x: cat.x + 150, y: F.floorY - 60 };
  const env = { toy, cfg: CONFIG, rng: () => 0, plats: platforms(), mood: 2, speed: 100, lureX: null, yankPeakY: null };
  const seen = [];
  for (let i = 0; i < 60 * 6; i++) {
    const ev = thinkCat(cat, env, DT);
    stepCat(cat, DT, env.plats);
    if (!seen.includes(cat.state)) seen.push(cat.state);
    if (ev.some((e) => e.type === 'pounce')) toy.x += 400; // 飛びかかった瞬間に逃げる
    if (ev.some((e) => e.type === 'dodge')) break;
  }
  const order = ['stalk', 'wiggle', 'air', 'recover'].map((st) => seen.indexOf(st));
  assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), `順番: ${seen}`);
});

test('飛びかかりは、逃げなければじゃらしに届く', () => {
  const cat = createCat(() => 0.5, CONFIG.cat, CONFIG.ages.adult);
  const toy = { x: cat.x + 180, y: F.floorY - 120 };
  pounce(cat, toy);
  let hit = false;
  for (let i = 0; i < 60 && !hit; i++) {
    stepCat(cat, DT, []);
    hit = catches(cat, toy);
  }
  assert.ok(hit);
});

test('ダブルタップで引き上げると近くの猫がジャンプし、外れるとボーナス', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  for (let i = 0; i < (CONFIG.round.readySec + 0.1) / DT; i++) update(g, DT, idle);
  g.cat.x = g.toy.x - 120;
  g.cat.y = F.floorY;
  g.cat.onGround = true;
  g.cat.state = 'chase';
  g.toy.by = g.toy.ty = F.floorY - 150;
  g.waitInput = false;
  update(g, DT, { ...idle, yank: true });
  assert.ok(g.events.some((e) => e.type === 'yank'));
  assert.ok(g.events.some((e) => e.type === 'jump'), '猫がジャンプ');
  g.toy.bx = g.toy.tx = g.toy.x + 400; // 逃げる
  const raw = g.score.raw;
  let bonus = false;
  for (let i = 0; i < 90 && g.phase === 'play'; i++) {
    update(g, DT, idle);
    bonus ||= g.events.some((e) => e.type === 'bonus');
  }
  assert.ok(bonus);
  assert.ok(g.score.raw > raw);
  assert.ok(g.popups.length > 0, '「ジャンプ！+点」が浮かぶ');
});

test('むずかしい：3匹（子猫・成猫・老猫）、得点×1.8、どの猫に捕まっても終わり', () => {
  const g = createGame(() => 0.5, { age: 'kitten', coat: 'black', mode: 'hard' });
  assert.deepEqual(g.cats.map((c) => c.ageKey), CONFIG.ageOrder);
  assert.equal(new Set(g.cats.map((c) => c.coat)).size, 3, '柄は別々');
  assert.equal(g.cats[0].coat, 'black');
  assert.equal(g.age.scoreMul, 1.8);
  for (let i = 0; i < (CONFIG.round.readySec + 0.1) / DT; i++) update(g, DT, idle);
  putCatOnToy(g, g.cats[2]);
  g.cats[2].sit.sitting = false;
  update(g, DT, idle);
  assert.equal(g.phase, 'result');
});

test('老猫のスピードメーター：おそい／ちょうどいい／はやい', () => {
  const sit = CONFIG.ages.senior.sit;
  assert.equal(speedZone(sit.minSpeed - 1, sit), 'slow');
  assert.equal(speedZone((sit.minSpeed + sit.maxSpeed) / 2, sit), 'ok');
  assert.equal(speedZone(sit.maxSpeed + 1, sit), 'fast');
});

test('長押しでゆらしている間は老猫が寝ない', () => {
  const sit = CONFIG.ages.senior.sit;
  let s = createSit();
  s = updateSit(s, 0, sit.outSec + 1, sit, false, true);
  assert.equal(s.sitting, false, 'ゆらし中は遅くても寝ない');
  s = updateSit(s, 0, sit.outSec + 0.1, sit);
  assert.equal(s.sitting, true, 'やめて遅いままなら寝る');
  const g = createGame(() => 0.5, { age: 'senior', coat: 'white' });
  for (let i = 0; i < (CONFIG.round.readySec + 0.1) / DT; i++) update(g, DT, idle);
  g.waitInput = false;
  for (let i = 0; i < 60 * (sit.outSec + 2); i++) {
    keepCatAway(g);
    update(g, DT, { ...idle, holding: true, down: true });
  }
  assert.equal(g.cat.sit.sitting, false);
});

test('長押しをやめた直後は、少しの間じゃらしを動かせない', () => {
  const g = createGame(() => 0.5, { age: 'adult', coat: 'mike' });
  for (let i = 0; i < (CONFIG.round.readySec + 0.1) / DT; i++) update(g, DT, idle);
  g.waitInput = false;
  for (let i = 0; i < 30; i++) {
    keepCatAway(g);
    update(g, DT, { ...idle, holding: true, down: true });
  }
  const bx = g.toy.bx;
  const far = { x: 50, y: 200 };
  keepCatAway(g);
  update(g, DT, { ...idle, target: far, tapped: true });
  for (let i = 0; i < 10; i++) {
    keepCatAway(g);
    update(g, DT, { ...idle, target: far, dragging: true, down: true });
  }
  assert.equal(g.toy.bx, bx, 'やめた直後は動かない');
  for (let i = 0; i < CONFIG.control.holdReleaseLockSec / DT + 10; i++) {
    keepCatAway(g);
    update(g, DT, { ...idle, target: far, dragging: true, down: true });
  }
  assert.notEqual(g.toy.bx, bx, 'しばらくすると動く');
});
