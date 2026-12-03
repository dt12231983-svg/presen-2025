// 猫の体（純ロジック）：横から見た移動・重力・タワーへの着地・捕獲判定・老猫の座り込み
// どう動くか（忍び寄り・プリプリ・飛びかかり）は catAI.js
import { CONFIG } from './config.js';
import { groundBelow } from './field.js';

/**
 * 猫を作る。x,y は足元（部屋の座標）。age: CONFIG.ages の1つ。opts: { x, ageKey, coat }
 * 基礎スピード＝固定値×年齢補正＋少しランダム
 */
export function createCat(rng = Math.random, cfg = CONFIG.cat, age = {}, opts = {}, field = CONFIG.field) {
  const jitter = (rng() * 2 - 1) * cfg.speedJitter;
  return {
    x: opts.x ?? cfg.startX, y: field.floorY, vx: 0, vy: 0, onGround: true, landed: false,
    facing: 1, stride: 0, // stride: 歩いた距離（足の動きに使う）
    age, ageKey: opts.ageKey, coat: opts.coat, size: age.size ?? 1,
    baseSpeed: cfg.baseSpeed * (age.speedMul ?? 1) * (1 + jitter),
    steer: age.steer ?? cfg.steer,
    state: 'chase', stateT: 0, tag: null, jumpCd: 0, dashT: 0,
    sit: createSit(), lure: null, lureId: null, lureSeen: -Infinity, lureSince: 0,
  };
}

/** 猫の頭の位置（捕獲判定・目線） */
export function catHead(cat, cfg = CONFIG.cat) {
  const r = cfg.radius * cat.size;
  return { x: cat.x + cat.facing * cfg.head.x * r, y: cat.y - cfg.head.y * r };
}

/** 猫がじゃらしを捕まえたか（頭とじゃらしの距離） */
export function catches(cat, toy, cfg = CONFIG.cat) {
  const h = catHead(cat, cfg);
  return Math.hypot(toy.x - h.x, toy.y - h.y) <= cfg.catchDistance;
}

/** その場から height の高さまで跳ぶ（横の速さ vx） */
export function jump(cat, height, vx, field = CONFIG.field) {
  cat.vy = -Math.sqrt(2 * field.gravity * Math.max(10, height));
  cat.vx = vx;
  cat.onGround = false;
}

/** height まで跳んだとき、頂上に着くまでの秒数 */
export const apexSec = (height, field = CONFIG.field) => Math.sqrt((2 * Math.max(10, height)) / field.gravity);

/**
 * dt 秒ぶん動かす。地面・段の上を歩き、端から出たら落ちる。落ちてくるときだけ段に着地する（下からはすり抜ける）
 * plats: field.platforms() の結果
 */
export function stepCat(cat, dt, plats, cfg = CONFIG.cat, field = CONFIG.field) {
  const r = cfg.radius * cat.size;
  cat.landed = false;
  const prevY = cat.y;
  if (!cat.onGround) cat.vy += field.gravity * dt;
  cat.x += cat.vx * dt;
  cat.y += cat.vy * dt;
  if (cat.x < r || cat.x > field.width - r) {
    cat.x = Math.max(r, Math.min(field.width - r, cat.x));
    cat.vx = 0;
  }
  if (cat.onGround) {
    const g = groundBelow(cat.x, cat.y, plats, field);
    if (g > cat.y + 1) cat.onGround = false; // 段の端から落ちる
    else cat.y = g;
  } else if (cat.vy >= 0) {
    const g = groundBelow(cat.x, prevY, plats, field);
    if (cat.y >= g) {
      cat.y = g;
      cat.vy = 0;
      cat.onGround = true;
      cat.landed = true;
    }
  }
  if (Math.abs(cat.vx) > 1) cat.facing = Math.sign(cat.vx);
  if (cat.onGround) cat.stride += Math.abs(cat.vx) * dt;
}

/** 今乗っている段（床なら null） */
export function standingOn(cat, plats) {
  if (!cat.onGround) return null;
  return plats.find((p) => Math.abs(p.y - cat.y) < 1 && cat.x >= p.x1 && cat.x <= p.x2) ?? null;
}

export function createSit() {
  return { sitting: false, outSec: 0, inSec: 0 };
}

/**
 * 老猫の座り込み。sitCfg が null の猫は座らない。
 * toySpeed: 直近1秒のじゃらしの平均速さ。paused（物陰に隠している間）は判定を止める。
 */
export function updateSit(state, toySpeed, dt, sitCfg, paused = false, comfy = false) {
  if (!sitCfg || paused) return state;
  // comfy: 長押しで小刻みにゆらしている間は「ちょうどいい」扱い（寝ない）
  const inRange = comfy || (toySpeed >= sitCfg.minSpeed && toySpeed <= sitCfg.maxSpeed);
  let { sitting, outSec, inSec } = state;
  if (sitting) {
    inSec = inRange ? inSec + dt : 0;
    if (inSec >= sitCfg.recoverSec) {
      sitting = false;
      outSec = 0;
      inSec = 0;
    }
  } else {
    outSec = inRange ? 0 : outSec + dt;
    if (outSec >= sitCfg.outSec) {
      sitting = true;
      inSec = 0;
    }
  }
  return { sitting, outSec, inSec };
}

/** 速さの判定：'slow' | 'ok' | 'fast'（老猫のスピードメーター用） */
export function speedZone(toySpeed, sitCfg) {
  if (toySpeed < sitCfg.minSpeed) return 'slow';
  return toySpeed > sitCfg.maxSpeed ? 'fast' : 'ok';
}
