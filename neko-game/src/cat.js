// 猫の移動（純ロジック）
import { CONFIG } from './config.js';

export function createCat(rng = Math.random, cfg = CONFIG.cat) {
  const jitter = (rng() * 2 - 1) * cfg.speedJitter;
  return { x: cfg.startX, y: cfg.startY, vx: 0, vy: 0, baseSpeed: cfg.baseSpeed * (1 + jitter), facing: 1 };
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
    const blend = Math.min(1, cfg.steer * dt);
    cat.vx += ((dx / dist) * speed - cat.vx) * blend;
    cat.vy += ((dy / dist) * speed - cat.vy) * blend;
  }
  const v = Math.hypot(cat.vx, cat.vy);
  if (v > speed) {
    cat.vx *= speed / v;
    cat.vy *= speed / v;
  }
  cat.x = Math.max(cfg.radius, Math.min(world.width - cfg.radius, cat.x + cat.vx * dt));
  cat.y = Math.max(cfg.radius, Math.min(world.height - cfg.radius, cat.y + cat.vy * dt));
  if (Math.abs(cat.vx) > 1) cat.facing = Math.sign(cat.vx);
  return Math.hypot(target.x - cat.x, target.y - cat.y) <= cfg.catchDistance;
}
