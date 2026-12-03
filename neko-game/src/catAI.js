// 猫の動き方（純ロジック）。緩急をつける：
//   chase（追う。ときどきダッシュ）→ stalk（低く忍び寄る）→ wiggle（おしりプリプリ＝飛びかかりの合図）
//   → air（飛びかかり）→ recover（ひと休み＝反撃のチャンス）→ chase
// じゃらしが高いとタワーに登る。引き上げ（ダブルタップ）に釣られるとジャンプ。
import { CONFIG } from './config.js';
import { catHead, jump, apexSec, standingOn } from './cat.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const randIn = (rng, [lo, hi]) => lo + (hi - lo) * rng();

/** 登ると近づける段（今より高く、跳んで届く段のうち、じゃらしに横から近いもの） */
export function bestPlatform(cat, toy, plats, reach) {
  let best = null;
  let bestScore = Infinity;
  for (const p of plats) {
    const up = cat.y - p.y;
    if (up < 5 || up > reach) continue;
    const cx = (p.x1 + p.x2) / 2;
    const score = Math.abs(cx - toy.x) + Math.abs(cx - cat.x) * 0.5 + p.y * 0.2;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** 飛びかかり：pounceSec 秒後に頭がじゃらしに届くよう、横と縦の速さを決める */
export function pounce(cat, toy, cfg = CONFIG) {
  const C = cfg.cat;
  const R = C.rhythm;
  const r = C.radius * cat.size;
  const g = cfg.field.gravity;
  const T = R.pounceSec;
  cat.facing = toy.x >= cat.x ? 1 : -1;
  const tx = toy.x - cat.facing * C.head.x * r;
  const dx = clamp(tx - cat.x, -R.pounceMaxDist, R.pounceMaxDist);
  const dy = Math.max(-R.pounceMaxHeight, toy.y + C.head.y * r - cat.y);
  cat.vx = dx / T;
  cat.vy = (dy - 0.5 * g * T * T) / T;
  cat.onGround = false;
  cat.state = 'air';
  cat.tag = 'pounce';
}

/** 引き上げに釣られてジャンプ：頭が peakY に届く高さ（上限あり） */
function yankJump(cat, toy, peakY, env) {
  const C = env.cfg.cat;
  const r = C.radius * cat.size;
  const reach = C.jumpReach * (cat.age.jumpMul ?? 1) * C.yankJumpMul;
  const h = clamp(cat.y - peakY - C.head.y * r, 40, reach);
  const vx = clamp((toy.x - cat.x) / apexSec(h, env.cfg.field), -env.speed * 2, env.speed * 2);
  jump(cat, h, vx, env.cfg.field);
  cat.state = 'air';
  cat.tag = 'jump';
}

/**
 * 1フレーム分の判断。cat.vx を決め、跳ぶときは jump/pounce を呼ぶ。移動そのものは stepCat。
 * env: { toy, speed, mood(0〜3), rng, plats, cfg, lureX(気を取られた先のx|null), yankPeakY(引き上げた瞬間だけ),
 *        blind(必殺技でじゃらしが見えない) }
 * 返り値: イベント [{ type: 'wiggle'|'pounce'|'jump'|'dodge'|'jumpmiss' }]
 */
export function thinkCat(cat, env, dt) {
  const { toy, cfg, rng } = env;
  const C = cfg.cat;
  const R = C.rhythm;
  const ev = [];
  const r = C.radius * cat.size;
  const reach = C.jumpReach * (cat.age.jumpMul ?? 1);
  const blend = Math.min(1, cat.steer * dt);
  cat.jumpCd = Math.max(0, cat.jumpCd - dt);
  cat.dashT = Math.max(0, cat.dashT - dt);
  const faceToy = () => {
    cat.facing = toy.x >= cat.x ? 1 : -1;
  };

  if (cat.sit.sitting) {
    cat.state = 'sit';
    cat.vx *= Math.exp(-10 * dt);
    return ev;
  }
  if (cat.state === 'sit') cat.state = 'chase';

  if (cat.state === 'air') {
    if (!cat.landed) return ev;
    // 着地：飛びかかり・引き上げジャンプで捕まえられなかった＝かわした
    if (cat.tag === 'pounce') ev.push({ type: 'dodge' });
    if (cat.tag === 'jump') ev.push({ type: 'jumpmiss' });
    cat.state = cat.tag ? 'recover' : 'chase';
    cat.stateT = R.recoverSec;
    cat.tag = null;
    cat.vx *= 0.3;
    return ev;
  }

  // 必殺技：じゃらしを見失って、その場でキョロキョロ
  if (env.blind) {
    cat.state = 'chase';
    cat.vx *= Math.exp(-6 * dt);
    cat.searchT = (cat.searchT ?? 0) + dt;
    if (cat.searchT >= cfg.special.searchTurnSec) {
      cat.searchT = 0;
      cat.facing = -cat.facing;
    }
    return ev;
  }

  // ダブルタップの引き上げ：近くの猫は釣られて跳ぶ
  if (env.yankPeakY != null && cat.onGround && cat.state !== 'recover' && Math.abs(toy.x - cat.x) <= C.yankRangeX) {
    yankJump(cat, toy, env.yankPeakY, env);
    ev.push({ type: 'jump' });
    return ev;
  }

  if (cat.state === 'recover') {
    cat.vx *= Math.exp(-8 * dt);
    cat.stateT -= dt;
    if (cat.stateT <= 0) cat.state = 'chase';
    return ev;
  }
  if (cat.state === 'wiggle') {
    // おしりプリプリ：止まってためる。終わったら飛びかかる
    cat.vx = 0;
    faceToy();
    cat.stateT -= dt;
    if (cat.stateT <= 0) {
      pounce(cat, toy, cfg);
      ev.push({ type: 'pounce' });
    }
    return ev;
  }

  const head = catHead(cat, C);
  const gapUp = head.y - toy.y; // じゃらしが頭より上にある高さ
  const dxToy = toy.x - cat.x;
  if (cat.state === 'stalk') {
    // 低い姿勢でゆっくり近づく
    cat.vx += (Math.sign(dxToy) * env.speed * R.stalkSpeedMul - cat.vx) * blend;
    cat.stateT -= dt;
    if (cat.stateT <= 0) {
      const ok = Math.abs(dxToy) <= R.pounceMaxDist && gapUp <= R.pounceMaxHeight;
      cat.state = ok ? 'wiggle' : 'chase';
      cat.stateT = cat.age.wiggleSec ?? C.rhythm.recoverSec;
      cat.vx = 0;
      if (ok) ev.push({ type: 'wiggle' });
    }
    return ev;
  }

  // ---- chase ----
  let speed = env.speed * (env.mood === 0 ? R.lazyMul : 1);
  if (cat.dashT <= 0 && rng() < R.dashChancePerSec[env.mood] * dt) cat.dashT = R.dashSec;
  if (cat.dashT > 0) speed *= R.dashMul;
  let tx = env.lureX ?? toy.x;
  const on = standingOn(cat, env.plats);

  if (env.lureX == null && cat.onGround) {
    if (gapUp > reach) {
      // 高すぎる：届く段に登る
      const p = bestPlatform(cat, toy, env.plats, reach);
      if (p) {
        const inside = clamp(cat.x, p.x1 + C.climbMargin, p.x2 - C.climbMargin);
        tx = inside;
        if (Math.abs(inside - cat.x) <= C.jumpTriggerX && cat.jumpCd <= 0) {
          const h = cat.y - p.y + C.climbMargin;
          jump(cat, h, (inside - cat.x) / (apexSec(h, cfg.field) * 1.6), cfg.field);
          cat.state = 'air';
          cat.jumpCd = C.jumpCooldownSec;
          return ev;
        }
      }
    } else if (gapUp > C.hopMin && Math.abs(toy.x - head.x) < C.jumpTriggerX && cat.jumpCd <= 0) {
      // 真上：その場で跳びつく
      jump(cat, gapUp + 10, (toy.x - head.x) * 2, cfg.field);
      cat.state = 'air';
      cat.jumpCd = C.jumpCooldownSec;
      return ev;
    }
    if (on) {
      // 段の上：真下なら端から降りる。横にあれば、届くなら段の端からプリプリして飛びかかる。遠ければ降りる
      const below = toy.y > cat.y + r;
      const over = toy.x > on.x1 && toy.x < on.x2;
      if (below && over) tx = toy.x < (on.x1 + on.x2) / 2 ? on.x1 - r : on.x2 + r;
      else if (!over && Math.abs(dxToy) <= R.pounceMaxDist && gapUp < R.pounceMaxHeight) {
        cat.state = 'wiggle';
        cat.stateT = cat.age.wiggleSec ?? R.recoverSec;
        cat.vx = 0;
        faceToy();
        ev.push({ type: 'wiggle' });
        return ev;
      } else if (over) tx = clamp(tx, on.x1 + 6, on.x2 - 6);
    }
    // 近くで、気分が乗っていれば忍び寄りを始める
    const near = Math.abs(dxToy) < R.stalkRange && gapUp < R.pounceMaxHeight && gapUp > -R.pounceMaxHeight;
    if (near && rng() < R.stalkChancePerSec[env.mood] * dt) {
      cat.state = 'stalk';
      cat.stateT = randIn(rng, R.stalkSec);
      faceToy();
      return ev;
    }
  }
  const dx = tx - cat.x;
  const want = Math.abs(dx) > 6 ? Math.sign(dx) * speed : 0;
  if (cat.onGround) cat.vx += (want - cat.vx) * blend;
  if (want === 0 && cat.onGround) faceToy();
  return ev;
}
