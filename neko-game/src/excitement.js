// 動かし方の判定と興奮度の純ロジック（描画・DOMに依存しない）
import { CONFIG } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ramp = (x, lo, hi) => (hi === lo ? (x >= hi ? 1 : 0) : clamp((x - lo) / (hi - lo), 0, 1));
const DEG = Math.PI / 180;

/** x がしきい値 t 以上なら1。手前 soft の範囲は部分点 */
export const atLeast = (x, t, soft) => ramp(x, t * (1 - soft), t);
/** x がしきい値 t 以下なら1。超えた soft の範囲は部分点 */
export const atMost = (x, t, soft) => 1 - ramp(x, t, t * (1 + soft));
const band = (x, lo, hi, soft) => atLeast(x, lo, soft) * atMost(x, hi, soft);

export function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= 2 * Math.PI;
  while (r <= -Math.PI) r += 2 * Math.PI;
  return r;
}

/** 毎フレームの記録 [{t,x,y}] を一定刻みに並べ直す（直近 windowSec 分） */
export function resample(samples, now, cfg = CONFIG.motion) {
  const n = Math.round(cfg.windowSec / cfg.stepSec);
  const start = now - cfg.windowSec;
  const pts = [];
  let i = 0;
  for (let k = 0; k <= n; k++) {
    const t = start + k * cfg.stepSec;
    while (i + 1 < samples.length && samples[i + 1].t <= t) i++;
    const s = samples[i];
    if (!s || s.t > t) continue;
    pts.push({ t, x: s.x, y: s.y });
  }
  return pts;
}

const EMPTY_METRICS = Object.freeze({
  avgSpeed: 0, recentSpeed: 0, straightness: 0, movingRatio: 0, speedCv: 0,
  turns: 0, turnsPerSec: 0, rotation: 0, consistency: 0, amplitude: 0,
  stopDur: 0, burstPeak: 0, burstDur: 0,
});

/** 直近1秒の速さ・方向転換・急加速・回転などを計算する */
export function analyzeMotion(samples, now, cfg = CONFIG.motion) {
  const pts = resample(samples, now, cfg);
  if (pts.length < 2) return { ...EMPTY_METRICS };
  const dt = cfg.stepSec;
  const segs = [];
  for (let k = 1; k < pts.length; k++) {
    const dx = pts[k].x - pts[k - 1].x;
    const dy = pts[k].y - pts[k - 1].y;
    const dist = Math.hypot(dx, dy);
    const speed = dist / dt;
    segs.push({ t: pts[k].t, dist, speed, heading: Math.atan2(dy, dx), moving: speed >= cfg.minSegmentSpeed });
  }
  const duration = segs.length * dt;
  const pathLen = segs.reduce((a, s) => a + s.dist, 0);
  const first = pts[0];
  const last = pts[pts.length - 1];
  const net = Math.hypot(last.x - first.x, last.y - first.y);

  // 速さのばらつき
  const moving = segs.filter((s) => s.moving);
  const mean = moving.length ? moving.reduce((a, s) => a + s.speed, 0) / moving.length : 0;
  const variance = moving.length ? moving.reduce((a, s) => a + (s.speed - mean) ** 2, 0) / moving.length : 0;

  // 方向転換の回数と回転の向き
  const turnRad = cfg.turnAngleDeg * DEG;
  const maxStep = cfg.maxRotationStepDeg * DEG;
  let turns = 0;
  let ref = null;
  let prev = null;
  let signed = 0;
  let abs = 0;
  for (const s of moving) {
    if (ref === null) ref = s.heading;
    else if (Math.abs(wrapAngle(s.heading - ref)) > turnRad) {
      turns++;
      ref = s.heading;
    }
    if (prev !== null) {
      const d = wrapAngle(s.heading - prev);
      if (Math.abs(d) <= maxStep) {
        signed += d;
        abs += Math.abs(d);
      }
    }
    prev = s.heading;
  }

  // 振れ幅
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const amplitude = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));

  // 最後の「動き」の直前にどれだけ止まっていたか
  let k = segs.length - 1;
  let burstPeak = 0;
  let burstN = 0;
  while (k >= 0 && segs[k].moving) {
    burstPeak = Math.max(burstPeak, segs[k].speed);
    burstN++;
    k--;
  }
  let stopN = 0;
  while (burstN > 0 && k >= 0 && !segs[k].moving) {
    stopN++;
    k--;
  }

  // 「動かしていない」判定用の直近の速さ
  const recent = segs.filter((s) => s.t > now - cfg.stillWindowSec);
  const recentSpeed = recent.length ? recent.reduce((a, s) => a + s.speed, 0) / recent.length : 0;

  return {
    avgSpeed: pathLen / duration,
    recentSpeed,
    straightness: pathLen > 0 ? net / pathLen : 0,
    movingRatio: moving.length / segs.length,
    speedCv: mean > 0 ? Math.sqrt(variance) / mean : 0,
    turns,
    turnsPerSec: turns / duration,
    rotation: signed,
    consistency: abs > 0 ? Math.abs(signed) / abs : 0,
    amplitude,
    stopDur: stopN * dt,
    burstPeak,
    burstDur: burstN * dt,
  };
}

/** 各パターンとの一致度(0〜1) */
export function scorePatterns(m, cfg = CONFIG.patterns) {
  const s = cfg.soft;
  const z = cfg.zigzag;
  const sb = cfg.stopBurst;
  const c = cfg.circle;
  const sh = cfg.shake;
  const d = cfg.drag;
  return {
    zigzag:
      band(m.turnsPerSec, z.turnsMin, z.turnsMax, s) *
      atLeast(m.avgSpeed, z.minSpeed, s) *
      atLeast(m.amplitude, z.minAmplitude, s) *
      atMost(m.consistency, z.maxConsistency, s),
    stopBurst:
      atLeast(m.stopDur, sb.stopSec, s) * atLeast(m.burstPeak, sb.burstSpeed, s) * atMost(m.burstDur, sb.holdSec, s),
    circle:
      atLeast(Math.abs(m.rotation), c.minRotationRad, s) *
      atLeast(m.consistency, c.minConsistency, s) *
      atLeast(m.avgSpeed, c.minSpeed, s),
    shake:
      atMost(m.amplitude, sh.maxAmplitude, s) * atLeast(m.turnsPerSec, sh.minTurns, s) * atLeast(m.avgSpeed, sh.minSpeed, s),
    drag:
      band(m.avgSpeed, d.minSpeed, d.maxSpeed, s) *
      atLeast(m.straightness, d.minStraightness, s) *
      atMost(m.speedCv, d.maxSpeedCv, s) *
      atLeast(m.movingRatio, d.minMovingRatio, s),
    hide: 0, // 物陰は障害物の情報が要るので items.js の updateHide で計算し、extra で渡す
  };
}

/** 猫の得意な動かし方との一致度と、一番合っている動き */
export function matchFavorites(scores, favorites) {
  let match = 0;
  let best = null;
  for (const f of favorites) {
    const v = scores[f] ?? 0;
    if (v > match) {
      match = v;
      best = f;
    }
  }
  return { match, best };
}

/**
 * 記録から「動いているか・一致度・一番合っている動き」をまとめて出す。
 * extra: 外で計算した一致度（物陰）／boosts: パターンごとの倍率（おもちゃの得意技。上限1）
 */
export function evaluateMotion(samples, now, favorites, cfg = CONFIG, extra = {}, boosts = {}) {
  const metrics = analyzeMotion(samples, now, cfg.motion);
  const scores = { ...scorePatterns(metrics, cfg.patterns), ...extra };
  for (const [k, mul] of Object.entries(boosts)) scores[k] = Math.min(1, scores[k] * mul);
  const { match, best } = matchFavorites(scores, favorites);
  const moving = metrics.recentSpeed >= cfg.motion.stillSpeed;
  return { metrics, scores, match, dominant: match >= cfg.excitement.matchThreshold ? best : null, moving };
}

export function createExcitement(cfg = CONFIG.excitement) {
  return { value: cfg.initial, dominant: null, sameSec: 0, fatigue: 1, delta: 0 };
}

/** 同じ動きを続けたときの弱まり（1→fatigueMin） */
export function fatigueFactor(sameSec, cfg = CONFIG.excitement) {
  const over = Math.max(0, sameSec - cfg.fatigueGraceSec);
  return Math.max(cfg.fatigueMin, 1 - over * cfg.fatigueDecayPerSec);
}

/**
 * 興奮度を dt 秒ぶん進める。
 * inp: { moving, match, dominant, favoriteToy, ageMul, nearObstacle, decayMul, paused }
 * paused: じゃらしを物陰に隠している間は増減しない
 */
export function updateExcitement(state, inp, dt, cfg = CONFIG.excitement) {
  let { dominant, sameSec } = state;
  if (inp.dominant && inp.dominant === dominant) sameSec += dt;
  else if (inp.dominant) {
    dominant = inp.dominant;
    sameSec = 0;
  } else sameSec = Math.max(0, sameSec - cfg.fatigueRecoverPerSec * dt);

  const fatigue = fatigueFactor(sameSec, cfg);
  let delta;
  if (inp.paused) delta = 0;
  else if (!inp.moving) delta = -cfg.idleDecay;
  else if (inp.match >= cfg.matchThreshold) {
    const toyMul = inp.favoriteToy ? cfg.favoriteToyMul : 1;
    delta = inp.match * cfg.gainPerMatch * toyMul * (inp.ageMul ?? 1) * fatigue;
  } else delta = -cfg.boredDecay;
  if (delta < 0) delta *= inp.decayMul ?? (inp.nearObstacle ? cfg.obstacleDecayMul : 1);

  const value = clamp(state.value + delta * dt, 0, cfg.max);
  return { value, dominant, sameSec, fatigue, delta };
}

/** 猫の走る速さ＝基礎スピード×(1＋興奮度÷100)（最大2倍） */
export function catSpeed(baseSpeed, excitement, cfg = CONFIG.excitement) {
  return baseSpeed * Math.min(cfg.maxSpeedMul, 1 + excitement / cfg.max);
}

/** 猫の気分の段階 0〜3（表情・頭上のマーク・BGMの速さに使う） */
export function moodLevel(excitement, levels = CONFIG.excitement.moodLevels) {
  return levels.filter((v) => excitement >= v).length;
}
