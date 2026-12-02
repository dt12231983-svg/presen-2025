// 猫の移動（純ロジック）
import { CONFIG } from './config.js';

/** 基礎スピード＝固定値×年齢補正＋少しランダム */
export function createCat(rng = Math.random, cfg = CONFIG.cat, age = {}) {
  const jitter = (rng() * 2 - 1) * cfg.speedJitter;
  return {
    x: cfg.startX, y: cfg.startY, vx: 0, vy: 0, facing: 1, stride: 0, // stride: 歩いた距離（足の動きに使う）
    baseSpeed: cfg.baseSpeed * (age.speedMul ?? 1) * (1 + jitter),
    steer: age.steer ?? cfg.steer,
  };
}

export function createSit() {
  return { sitting: false, outSec: 0, inSec: 0 };
}

/**
 * 老猫の座り込み。sitCfg が null の猫は座らない。
 * toySpeed: 直近1秒のじゃらしの平均速さ。paused（物陰に隠している間）は判定を止める。
 */
export function updateSit(state, toySpeed, dt, sitCfg, paused = false) {
  if (!sitCfg || paused) return state;
  const inRange = toySpeed >= sitCfg.minSpeed && toySpeed <= sitCfg.maxSpeed;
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

/** 猫がじゃらしを捕まえたか */
export function catches(cat, toy, cfg = CONFIG.cat) {
  return Math.hypot(toy.x - cat.x, toy.y - cat.y) <= cfg.catchDistance;
}

/** 猫を target へ向けて dt 秒動かす。target に届いたら true（捕獲判定は catches） */
export function updateCat(cat, target, speed, dt, cfg = CONFIG.cat, world = CONFIG.world) {
  const dx = target.x - cat.x;
  const dy = target.y - cat.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0) {
    const blend = Math.min(1, (cat.steer ?? cfg.steer) * dt);
    cat.vx += ((dx / dist) * speed - cat.vx) * blend;
    cat.vy += ((dy / dist) * speed - cat.vy) * blend;
  }
  const v = Math.hypot(cat.vx, cat.vy);
  if (v > speed) {
    cat.vx *= speed / v;
    cat.vy *= speed / v;
  }
  cat.stride = (cat.stride ?? 0) + Math.min(v, speed) * dt;
  cat.x = Math.max(cfg.radius, Math.min(world.width - cfg.radius, cat.x + cat.vx * dt));
  cat.y = Math.max(cfg.radius, Math.min(world.height - cfg.radius, cat.y + cat.vy * dt));
  if (Math.abs(cat.vx) > 1) cat.facing = Math.sign(cat.vx);
  return Math.hypot(target.x - cat.x, target.y - cat.y) <= cfg.catchDistance;
}
