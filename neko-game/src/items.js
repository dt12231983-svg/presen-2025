// チュール・障害物の出現/消滅、場所倍率、猫への誘惑、物陰判定（純ロジック）
import { CONFIG } from './config.js';
import { atLeast, atMost } from './excitement.js';

const randRange = (rng, [lo, hi]) => lo + (hi - lo) * rng();
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createItemState(rng = Math.random, cfg = CONFIG.items) {
  return { list: [], nextSpawnIn: randRange(rng, cfg.firstSpawnSec), nextId: 1 };
}

function pickType(rng, cfg) {
  const entries = Object.entries(cfg.types);
  const total = entries.reduce((a, [, t]) => a + t.weight, 0);
  let r = rng() * total;
  for (const [key, t] of entries) {
    r -= t.weight;
    if (r < 0) return key;
  }
  return entries[entries.length - 1][0];
}

/** 床の上で、猫・じゃらし・他の要素・タワーの足元から離れた位置を探す（見つからなければ最後の候補） */
function pickPosition(rng, cfg, avoid, type, field) {
  const a = cfg.area;
  const y = field.floorY - cfg.types[type].radius;
  let p = null;
  for (let i = 0; i < cfg.spawnTries; i++) {
    p = { x: a.minX + (a.maxX - a.minX) * rng(), y };
    const farFromTowers = field.towers.every((t) => Math.abs(p.x - t.x) >= cfg.towerGap);
    if (farFromTowers && avoid.every((q) => Math.abs(p.x - q.x) >= cfg.minGap)) break;
  }
  return p;
}

/**
 * dt 秒進める。予告(warn)→出現(active)→寿命で消滅。
 * avoid: 出現位置を避けたい点 [{x,y}]（猫・じゃらし）
 */
export function updateItems(state, dt, rng = Math.random, avoid = [], cfg = CONFIG.items, field = CONFIG.field) {
  const list = [];
  for (const it of state.list) {
    const next = { ...it, age: it.age + dt };
    if (next.phase === 'warn' && next.age >= cfg.warnSec) {
      next.phase = 'active';
      next.age = 0;
    }
    if (next.phase === 'active' && next.age >= next.life) continue; // 消滅
    list.push(next);
  }
  let { nextSpawnIn, nextId } = state;
  nextSpawnIn -= dt;
  if (nextSpawnIn <= 0) {
    if (list.length < cfg.maxCount) {
      const type = pickType(rng, cfg);
      const pos = pickPosition(rng, cfg, [...avoid, ...list], type, field);
      list.push({ id: nextId++, type, x: pos.x, y: pos.y, phase: 'warn', age: 0, life: randRange(rng, cfg.lifeSec) });
    }
    nextSpawnIn = randRange(rng, cfg.spawnIntervalSec);
  }
  return { list, nextSpawnIn, nextId };
}

export const activeItems = (list) => list.filter((it) => it.phase === 'active');

/** pos の近く（nearRadius 以内）で一番近い出現中の要素 */
export function nearestItem(pos, list, cfg = CONFIG.items) {
  let best = null;
  let bestD = Infinity;
  for (const it of activeItems(list)) {
    const d = dist(pos, it);
    if (d <= cfg.types[it.type].nearRadius && d < bestD) {
      best = it;
      bestD = d;
    }
  }
  return best;
}

/** 場所倍率：近くで興奮を維持できているときだけ掛かる */
export function placeMultiplier(item, { excitement, matched }, cfg = CONFIG.items) {
  if (!item || !matched || excitement < cfg.placeMinExcitement) return 1;
  return cfg.types[item.type].placeMul;
}

/**
 * 猫が向かう先。近くの要素に引きつけられ、じゃらしとの間に寄っていく。
 * 興奮度が高いほど（excitementRatio: 0〜1）誘惑に負けにくい。lureMul: 年齢ごとの気の散りやすさ
 */
export function catTarget(cat, toy, list, excitementRatio, cfg = CONFIG.items, lureMul = 1) {
  let lure = null;
  let w = 0;
  for (const it of activeItems(list)) {
    const t = cfg.types[it.type];
    if (dist(cat, it) > t.attractRadius) continue;
    const wi = Math.min(1, t.pull * lureMul * (1 - excitementRatio * cfg.focusByExcitement));
    if (wi > w) {
      w = wi;
      lure = it;
    }
  }
  if (!lure) return { x: toy.x, y: toy.y, lure: null, weight: 0 };
  return { x: toy.x + (lure.x - toy.x) * w, y: toy.y + (lure.y - toy.y) * w, lure, weight: w };
}

export function createHide() {
  return { hidden: false, hiddenSec: 0, lastHiddenSec: 0, sinceExit: Infinity, score: 0 };
}

/** 物陰に隠れて出す：障害物の裏に入れ、少し待ってから出すと一致度が上がる */
export function updateHide(state, toy, list, dt, cfg = CONFIG.items, soft = CONFIG.patterns.soft) {
  const hidden = activeItems(list).some((it) => {
    const t = cfg.types[it.type];
    return t.hides && dist(toy, it) <= t.radius * cfg.hide.radiusRatio;
  });
  let { hiddenSec, lastHiddenSec, sinceExit } = state;
  if (hidden) {
    hiddenSec += dt;
  } else {
    if (state.hidden) {
      lastHiddenSec = hiddenSec;
      sinceExit = 0;
    } else sinceExit += dt;
    hiddenSec = 0;
  }
  const score = hidden ? 0 : atLeast(lastHiddenSec, cfg.hide.minHideSec, soft) * atMost(sinceExit, cfg.hide.holdSec, soft);
  return { hidden, hiddenSec, lastHiddenSec, sinceExit, score };
}
