// 数値調整用のシミュレーター：ボットに何ゲームも遊ばせて、ラウンドの長さや得点を集計する
// 使い方: node tools/sim.mjs [ゲーム数=200] [腕前=normal|good|poor]
import { CONFIG } from '../src/config.js';
import { createGame, update } from '../src/game.js';
import { activeItems } from '../src/items.js';

const GAMES = Number(process.argv[2] ?? 200);
const SKILL = process.argv[3] ?? 'normal';
const DT = 1 / 60;
// ボットが逃げ回る楕円（画面の中央。動きの振れ幅ぶん壁から離す）
const LOOP = { cx: 240, cy: 470, rx: 120, ry: 220 };

// 腕前：猫からどれだけ早く逃げるか、動きの正確さ
const SKILLS = {
  poor: { fleeSpeed: 140, noise: 0.35, swapSec: 6 },
  normal: { fleeSpeed: 200, noise: 0.15, swapSec: 10 },
  good: { fleeSpeed: 260, noise: 0.05, swapSec: 14 },
};

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}
const tri = (t, period) => {
  const p = (t / period) % 1;
  return p < 0.5 ? p * 4 - 1 : 3 - p * 4; // -1〜1
};

// 動かし方ごとの「中心からのずれ」。slow は老猫用（ちょうどよい速さの範囲に収める）
function patternOffset(kind, t, slow) {
  const k = slow ? 0.45 : 1;
  switch (kind) {
    case 'circle': {
      const a = (t / (slow ? 2.2 : 1.1)) * 2 * Math.PI;
      return { x: 70 * Math.cos(a), y: 70 * Math.sin(a) };
    }
    case 'zigzag':
      return { x: 110 * tri(t, slow ? 1.0 : 0.66), y: 0 };
    case 'shake':
      return { x: 25 * tri(t, slow ? 0.5 : 0.33), y: 0 };
    case 'drag':
      return { x: 150 * tri(t, slow ? 3.4 : 2.4), y: 0 };
    case 'stopBurst': {
      const c = t % 0.9;
      const dir = Math.floor(t / 0.9) % 2 ? -1 : 1;
      const d = c < 0.45 ? 0 : Math.min(1, (c - 0.45) / 0.2);
      return { x: dir * (-70 + 140 * d) * k + (dir < 0 ? 0 : 0), y: 0 };
    }
    default:
      return { x: 0, y: 0 };
  }
}

/** ボット：猫から遠い場所を目指しつつ、得意な動きをする */
function botInput(g, s, rng, st) {
  // 画面中央を回る楕円の上で、猫の反対側にいようとする（猫の周りを回って逃げる）
  const cat = g.cat;
  const phi = Math.atan2((cat.y - LOOP.cy) / LOOP.ry, (cat.x - LOOP.cx) / LOOP.rx);
  let diff = phi + Math.PI - st.theta;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const maxTurn = (s.fleeSpeed * DT) / ((LOOP.rx + LOOP.ry) / 2);
  st.theta += Math.max(-maxTurn, Math.min(maxTurn, diff));
  st.center = { x: LOOP.cx + LOOP.rx * Math.cos(st.theta), y: LOOP.cy + LOOP.ry * Math.sin(st.theta) };

  // 得意な動きを時々切り替える（飽き対策）
  st.t += DT;
  if (st.t - st.since > s.swapSec) {
    st.pick = (st.pick + 1) % g.favorites.length;
    st.since = st.t;
  }
  let kind = g.favorites[st.pick];
  const box = activeItems(g.items.list).find((it) => CONFIG.items.types[it.type].hides);
  if (kind === 'hide') {
    if (!box) kind = g.favorites.find((f) => f !== 'hide') ?? 'circle';
    else {
      const c = st.t % 1.2; // 0.6秒隠して、外へ出して少し待つ
      return { x: box.x + (c < 0.6 ? 0 : 110), y: box.y };
    }
  }
  const o = patternOffset(kind, st.t, g.age.sit != null);
  const n = s.noise * 30;
  return { x: st.center.x + o.x + (rng() - 0.5) * n, y: st.center.y + o.y + (rng() - 0.5) * n };
}

function playGame(ageKey, seed) {
  const rng = seeded(seed);
  const g = createGame(rng, { age: ageKey, coat: 'mike' });
  const s = SKILLS[SKILL];
  const st = { center: { x: 240, y: 250 }, theta: -Math.PI / 2, t: 0, since: 0, pick: 0 };
  const rounds = [];
  let roundStart = 0;
  let sitSec = 0;
  let playSec = 0;
  let first = true;
  for (let i = 0; i < 60 * 60 * 10; i++) {
    if (g.phase === 'gameover') break;
    if (g.phase === 'result') {
      rounds.push({ ...g.lastResult, sec: g.time - roundStart });
      update(g, 1, { target: null, dragging: false, tapped: false }); // リザルトを読む時間
      update(g, DT, { target: null, dragging: false, tapped: true });
      roundStart = g.time;
      st.theta = -Math.PI / 2;
      first = true;
      continue;
    }
    const p = botInput(g, s, rng, st);
    update(g, DT, { target: p, dragging: !first, tapped: first });
    first = false;
    if (g.phase === 'play') {
      playSec += DT;
      if (g.sit.sitting) sitSec += DT;
    }
  }
  return { total: g.totalScore, rounds, sitRatio: playSec ? sitSec / playSec : 0 };
}

const pct = (arr, p) => {
  const a = [...arr].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
};
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f = (v) => Math.round(v);

console.log(`ゲーム数 ${GAMES}／腕前 ${SKILL}`);
console.log('年齢 | ラウンド数 | ラウンド秒(中央) | ラウンド得点 中央/上位25% | 高得点率 | 合計 中央/上位25%/最高 | 合計高得点率 | 座り込み率');
for (const age of CONFIG.ageOrder) {
  const games = Array.from({ length: GAMES }, (_, i) => playGame(age, i + 1));
  const rounds = games.flatMap((x) => x.rounds);
  const rs = rounds.map((r) => r.roundScore);
  const totals = games.map((x) => x.total);
  const hs = CONFIG.ages[age].highScore;
  const hiR = rs.filter((v) => v >= hs.round).length / rs.length;
  const hiG = totals.filter((v) => v >= hs.game).length / totals.length;
  console.log(
    `${CONFIG.ages[age].label} | ${avg(games.map((x) => x.rounds.length)).toFixed(1)} | ${f(pct(rounds.map((r) => r.sec), 0.5))} | ` +
      `${f(pct(rs, 0.5))}/${f(pct(rs, 0.75))} | ${(hiR * 100).toFixed(0)}% | ${f(pct(totals, 0.5))}/${f(pct(totals, 0.75))}/${f(Math.max(...totals))} | ` +
      `${(hiG * 100).toFixed(0)}% | ${(avg(games.map((x) => x.sitRatio)) * 100).toFixed(0)}%`,
  );
}
