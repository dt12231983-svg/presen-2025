// 起動・画面サイズ合わせ・ゲームループ
import { CONFIG } from './config.js';
import { createGame, update } from './game.js';
import { createInput } from './input.js';
import { draw, muteHit, giveUpHit, specialHit, tutorialSkipHit } from './ui.js';
import { createAudio } from './audio.js';
import { loadAssets } from './assets.js';
import { titleHitTest } from './title.js';

const V = CONFIG.view;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { scale: 1, ox: 0, oy: 0, dpr: 1, landscape: false };
const debug = new URLSearchParams(location.search).has('debug');

function resize() {
  const { width, height } = CONFIG.world;
  // 安全領域（ノッチ等を除いた範囲）＝ body の大きさに合わせる
  const w = document.body.clientWidth || window.innerWidth;
  const h = document.body.clientHeight || window.innerHeight;
  view.dpr = Math.min(V.maxDpr, window.devicePixelRatio || 1);
  view.scale = Math.min(w / width, h / height);
  view.ox = (w - width * view.scale) / 2;
  view.oy = (h - height * view.scale) / 2;
  view.landscape = w / h > V.landscapeRatio && 'ontouchstart' in window; // スマホの横向きだけ案内
  canvas.width = Math.round(w * view.dpr);
  canvas.height = Math.round(h * view.dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

// 画面座標→ゲーム内座標（キャンバスの実際の位置を引く）
const toWorld = (cx, cy) => {
  const r = canvas.getBoundingClientRect();
  return { x: (cx - r.left - view.ox) / view.scale, y: (cy - r.top - view.oy) / view.scale };
};
// localStorage が使えない環境（プライベートブラウズ等）でも動くように
let storage = null;
try {
  storage = window.localStorage;
} catch {
  storage = null;
}
const game = createGame(Math.random, null, CONFIG, storage);
const audio = createAudio(storage);
loadAssets(); // 素材は読み込めたものから順に使われる（無くても遊べる）
// 調整用：URLに ?debug を付けると window.__game / __audio から状態を見られ、FPSを表示する
if (debug) Object.assign(window, { __game: game, __audio: audio });

// モバイルはタップ後でないと音が出せない。iOS は指を離したときでないと許可されない機種があるので両方で呼ぶ
canvas.addEventListener('pointerdown', () => audio.unlock());
canvas.addEventListener('pointerup', () => audio.unlock());
canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // 長押しメニューを出さない
// アプリ切り替え・画面オフで音を止める（ゲームは requestAnimationFrame が止まるので自然に一時停止する）
document.addEventListener('visibilitychange', () => audio.setPaused(document.hidden));

// 「あきらめる」：1回目で確認表示、giveUpConfirmSec 秒以内にもう一度で終了
const giveUp = { armedAt: -Infinity, pending: false };
let specialPending = false; // 必殺技ボタン
let skipPending = false; // チュートリアルのスキップ
const playing = () => game.phase === 'ready' || game.phase === 'play';
const input = createInput(canvas, toWorld, CONFIG, (pos) => {
  if (game.phase === 'tutorial' && tutorialSkipHit(pos)) {
    skipPending = true;
    return true;
  }
  if (game.phase === 'play' && specialHit(pos)) {
    specialPending = true;
    return true;
  }
  if (playing() && giveUpHit(pos)) {
    const t = performance.now() / 1000;
    if (t - giveUp.armedAt <= CONFIG.giveUpConfirmSec) giveUp.pending = true;
    else giveUp.armedAt = t;
    return true;
  }
  if (!muteHit(pos)) return false;
  audio.toggleMute();
  return true;
});

let last = performance.now();
let fps = 60;
function frame(now) {
  const raw = (now - last) / 1000;
  const dt = Math.min(V.maxDt, raw);
  last = now;
  if (raw >= 1 / V.fpsMax) fps += (1 / raw - fps) * V.fpsSmoothing;
  const inp = input.read();
  if (view.landscape) inp.taps = []; // 横向きの案内中は操作しない
  if (game.phase === 'title') inp.actions = inp.taps.map((p) => titleHitTest(p)).filter(Boolean);
  inp.giveUp = giveUp.pending;
  inp.special = specialPending;
  inp.skipTutorial = skipPending;
  specialPending = false;
  skipPending = false;
  giveUp.pending = false;
  if (!playing()) giveUp.armedAt = -Infinity;
  const armed = performance.now() / 1000 - giveUp.armedAt <= CONFIG.giveUpConfirmSec;
  if (!view.landscape) {
    update(game, dt, inp);
    audio.handle(game.events);
    // 遊んでいる間は猫の気分で BGM が変わる。それ以外の画面はふつう（1）
    audio.setMood(game.phase === 'play' ? game.mood : 1);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const s = view.scale * view.dpr;
  ctx.setTransform(s, 0, 0, s, view.ox * view.dpr, view.oy * view.dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CONFIG.world.width, CONFIG.world.height);
  ctx.clip();
  draw(ctx, game, CONFIG, { muted: audio.isMuted(), giveUpArmed: armed, landscape: view.landscape, fps: debug ? fps : null });
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
