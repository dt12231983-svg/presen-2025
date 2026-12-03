// 数値調整用のシミュレーター：ボットに何ゲームも遊ばせて、ラウンドの長さや得点を集計する
// 使い方: node tools/sim.mjs [ゲーム数=200] [腕前=normal|good|poor] [normal|hard]
import { CONFIG } from '../src/config.js';
import { createGame, update } from '../src/game.js';
import { fieldToControl } from '../src/field.js';

const GAMES = Number(process.argv[2] ?? 200);
const SKILL = process.argv[3] ?? 'normal';
const MODE = process.argv[4] ?? 'normal'; // normal | hard
const DT = 1 / 60;
const F = CONFIG.field;

// 腕前：指を動かせる速さ、猫との間合い、プリプリを見てよける確率、ダブルタップを使うか
const SKILLS = {
  poor: { handSpeed: 500, keep: 180, dodge: 0.3, yank: 0, noise: 0.35, swapSec: 6 },
  normal: { handSpeed: 800, keep: 230, dodge: 0.6, yank: 0.3, noise: 0.15, swapSec: 10 },
  good: { handSpeed: 1100, keep: 260, dodge: 0.9, yank: 0.6, noise: 0.05, swapSec: 14 },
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
  switch (kind) {
    case 'circle': {
      const a = (t / (slow ? 2.2 : 1.1)) * 2 * Math.PI;
      return { x: 60 * Math.cos(a), y: 60 * Math.sin(a) };
    }
    case 'zigzag':
      return { x: 100 * tri(t, slow ? 2.0 : 0.66), y: 30 * tri(t, 0.5) };
    case 'drag':
      return { x: 140 * tri(t, slow ? 3.4 : 2.4), y: 0 };
    case 'stopBurst': {
      const c = t % 0.9;
      const dir = Math.floor(t / 0.9) % 2 ? -1 : 1;
      const d = c < 0.45 ? 0 : Math.min(1, (c - 0.45) / 0.2);
      return { x: dir * (-60 + 120 * d) * (slow ? 0.45 : 1), y: 0 };
    }
    default:
      return { x: 0, y: 0 };
  }
}

/** ボット：一番近い猫から間合いを取り、得意な動きをする。プリプリを見たら大きくよける */
function botInput(g, s, rng, st) {
  const toy = g.toy;
  const active = g.cats.filter((c) => !c.sit.sitting);
  const near = (active.length ? active : g.cats).reduce((a, c) => (Math.abs(c.x - toy.x) < Math.abs(a.x - toy.x) ? c : a));
  st.t += DT;
  if (st.t - st.since > s.swapSec) {
    st.pick = (st.pick + 1) % g.favorites.length;
    st.since = st.t;
  }
  // 間合い：猫と反対側へ。壁際に追い詰められたら上を通って反対側へ回る
  let dir = Math.sign(st.cx - near.x) || 1;
  let want = near.x + dir * s.keep;
  if (want < 80 || want > F.width - 80) {
    dir = -dir;
    want = near.x + dir * s.keep;
  }
  const crossing = Math.sign(toy.x - near.x) !== dir;
  let cy = crossing ? CONFIG.control.toyTop + 10 : 520;
  // プリプリ・飛びかかりを見たら（確率で）大きく逃げる
  const threat = g.cats.find((c) => c.state === 'wiggle' || (c.state === 'air' && c.tag));
  if (threat && (st.reacted === threat || rng() < s.dodge * DT * 6)) {
    st.reacted = threat;
    want = threat.x + Math.sign(toy.x - threat.x || 1) * (s.keep + 150);
    cy = CONFIG.control.toyTop + 10;
  } else if (!threat) st.reacted = null;
  const seniorSit = g.cats.find((c) => c.age.sit)?.age.sit;
  const step = (seniorSit && MODE !== 'hard' ? Math.min(s.handSpeed, seniorSit.maxSpeed * 0.8) : s.handSpeed) * DT;
  st.cx += Math.max(-step, Math.min(step, Math.max(60, Math.min(F.width - 60, want)) - st.cx));
  st.cy += Math.max(-step, Math.min(step, cy - st.cy));

  let kind = g.favorites[st.pick];
  if (kind === 'hide' || kind === 'shake') kind = g.favorites.find((f) => f !== kind && f !== 'hide' && f !== 'shake') ?? 'circle';
  const slow = g.cats.some((c) => c.age.sit); // 老猫がいるときは「ちょうどいい速さ」に収める
  const holding = g.favorites[st.pick] === 'shake' && !threat && !slow; // 長押しで小刻みにゆらす
  const o = holding ? { x: 0, y: 0 } : patternOffset(kind, st.t, slow);
  const n = s.noise * 30;
  const p = { x: st.cx + o.x + (rng() - 0.5) * n, y: st.cy + o.y + (rng() - 0.5) * n };
  const yank = !threat && near.onGround && Math.abs(near.x - toy.x) < 150 && rng() < s.yank * DT * 3;
  const special = s.yank > 0; // 必殺技はたまったらすぐ使う（下手なボットは使わない）
  return { target: fieldToControl(p, g.camX), dragging: !holding, tapped: false, yank, holding, down: true, special };
}

function playGame(ageKey, seed) {
  const rng = seeded(seed);
  const g = createGame(rng, { age: ageKey, coat: 'mike', mode: MODE });
  const s = SKILLS[SKILL];
  const fresh = () => ({ cx: g.toy.x, cy: g.toy.y, t: 0, since: 0, pick: 0, reacted: null });
  let st = fresh();
  const rounds = [];
  let roundStart = 0;
  let sitSec = 0;
  let playSec = 0;
  let dodges = 0;
  for (let i = 0; i < 60 * 60 * 10; i++) {
    if (g.phase === 'gameover') break;
    if (g.phase === 'result') {
      rounds.push({ ...g.lastResult, sec: g.time - roundStart });
      update(g, 1, { target: null, dragging: false, tapped: false }); // リザルトを読む時間
      update(g, DT, { target: null, dragging: false, tapped: true });
      roundStart = g.time;
      st = fresh();
      continue;
    }
    const inp = botInput(g, s, rng, st);
    update(g, DT, i === 0 || g.waitInput ? { ...inp, tapped: true } : inp);
    dodges += g.events.filter((e) => e.type === 'bonus').length;
    if (g.phase === 'play') {
      playSec += DT;
      if (g.cats.some((c) => c.sit.sitting)) sitSec += DT;
    }
  }
  return { total: g.totalScore, rounds, sitRatio: playSec ? sitSec / playSec : 0, dodges };
}

const pct = (arr, p) => {
  const a = [...arr].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
};
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f = (v) => Math.round(v);

console.log(`ゲーム数 ${GAMES}／腕前 ${SKILL}／${MODE}`);
console.log('年齢 | ラウンド数 | ラウンド秒(中央) | ラウンド得点 中央/上位25% | 高得点率 | 合計 中央/上位25%/最高 | 合計高得点率 | 座り込み率 | かわし回数/ゲーム');
for (const age of MODE === 'hard' ? ['adult'] : CONFIG.ageOrder) {
  const games = Array.from({ length: GAMES }, (_, i) => playGame(age, i + 1));
  const rounds = games.flatMap((x) => x.rounds);
  const rs = rounds.map((r) => r.roundScore);
  const totals = games.map((x) => x.total);
  const prof = MODE === 'hard' ? CONFIG.modes.hard.profile : CONFIG.ages[age];
  const hs = prof.highScore;
  const hiR = rs.filter((v) => v >= hs.round).length / rs.length;
  const hiG = totals.filter((v) => v >= hs.game).length / totals.length;
  console.log(
    `${prof.label} | ${avg(games.map((x) => x.rounds.length)).toFixed(1)} | ${f(pct(rounds.map((r) => r.sec), 0.5))} | ` +
      `${f(pct(rs, 0.5))}/${f(pct(rs, 0.75))} | ${(hiR * 100).toFixed(0)}% | ${f(pct(totals, 0.5))}/${f(pct(totals, 0.75))}/${f(Math.max(...totals))} | ` +
      `${(hiG * 100).toFixed(0)}% | ${(avg(games.map((x) => x.sitRatio)) * 100).toFixed(0)}% | ${avg(games.map((x) => x.dodges)).toFixed(1)}`,
  );
}
