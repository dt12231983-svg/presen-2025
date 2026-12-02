// 起動・画面サイズ合わせ・ゲームループ
import { CONFIG } from './config.js';
import { createGame, update } from './game.js';
import { createInput } from './input.js';
import { draw, muteHit } from './ui.js';
import { createAudio } from './audio.js';
import { loadAssets } from './assets.js';
import { titleHitTest } from './title.js';

const MAX_DT = 0.05; // タブ復帰時などの大きな飛びを抑える

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { scale: 1, ox: 0, oy: 0, dpr: 1 };

function resize() {
  const { width, height } = CONFIG.world;
  const w = window.innerWidth;
  const h = window.innerHeight;
  view.dpr = window.devicePixelRatio || 1;
  view.scale = Math.min(w / width, h / height);
  view.ox = (w - width * view.scale) / 2;
  view.oy = (h - height * view.scale) / 2;
  canvas.width = Math.round(w * view.dpr);
  canvas.height = Math.round(h * view.dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}
window.addEventListener('resize', resize);
resize();

const toWorld = (cx, cy) => ({ x: (cx - view.ox) / view.scale, y: (cy - view.oy) / view.scale });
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
// 調整用：URLに ?debug を付けると window.__game / __audio から状態を見られる
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __game: game, __audio: audio });

// モバイルはタップ後でないと音が出せないので、最初のタップで音を有効にする
canvas.addEventListener('pointerdown', () => audio.unlock());
const input = createInput(canvas, toWorld, CONFIG, (pos) => {
  if (!muteHit(pos)) return false;
  audio.toggleMute();
  return true;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(MAX_DT, (now - last) / 1000);
  last = now;
  const inp = input.read();
  if (game.phase === 'title') inp.actions = inp.taps.map((p) => titleHitTest(p)).filter(Boolean);
  update(game, dt, inp);
  audio.handle(game.events);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const s = view.scale * view.dpr;
  ctx.setTransform(s, 0, 0, s, view.ox * view.dpr, view.oy * view.dpr);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CONFIG.world.width, CONFIG.world.height);
  ctx.clip();
  draw(ctx, game, CONFIG, { muted: audio.isMuted() });
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
