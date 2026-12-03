// Pointer Events でタップ・ドラッグ・ダブルタップ・長押しを処理する
import { CONFIG } from './config.js';

/** 前のタップ prev と今のタップ cur（{t秒, x, y}）がダブルタップか */
export function isDoubleTap(prev, cur, cfg = CONFIG.control) {
  if (!prev) return false;
  return cur.t - prev.t <= cfg.doubleTapSec && Math.hypot(cur.x - prev.x, cur.y - prev.y) <= cfg.doubleTapDist;
}

/** 押してから動かさずに longPressSec 経ったか */
export function isLongPress(downT, now, moved, cfg = CONFIG.control) {
  return downT != null && !moved && now - downT >= cfg.longPressSec;
}

/**
 * toWorld: (clientX, clientY) => {x, y}  画面座標→ゲーム画面の座標
 * onUiTap: (pos) => boolean  ミュートボタンなどゲーム外のボタン。true を返したタップはゲームに渡さない
 * read() は { target, dragging, tapped, taps, yank, holding, down } を返す。taps は前回の read 以降のタップ位置（順番どおり）
 */
export function createInput(canvas, toWorld, cfg = CONFIG, onUiTap = null, now = () => performance.now() / 1000) {
  const c = cfg.control;
  const state = {
    target: null, dragging: false, taps: [], pointerId: null,
    downT: null, downPos: null, moved: false, lastTap: null, yank: false,
  };

  const clampToWorld = (p) => ({
    x: Math.max(0, Math.min(cfg.world.width, p.x)),
    y: Math.max(0, Math.min(cfg.world.height, p.y)),
  });

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!e.isPrimary || state.pointerId !== null) return; // 2本目の指は無視（じゃらしが飛ばないように）
    const pos = clampToWorld(toWorld(e.clientX, e.clientY));
    if (onUiTap?.(pos)) return;
    state.pointerId = e.pointerId;
    try {
      canvas.setPointerCapture?.(e.pointerId); // 指が画面外へ出てもドラッグを続ける
    } catch {
      // 捕捉できなくても操作は続ける
    }
    const tap = { t: now(), ...pos };
    if (isDoubleTap(state.lastTap, tap, c)) {
      state.yank = true; // 引き上げ
      state.lastTap = null;
    } else state.lastTap = tap;
    state.target = pos;
    state.dragging = false; // タップ：その位置へ移動
    state.downT = tap.t;
    state.downPos = pos;
    state.moved = false;
    state.taps.push(pos);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();
    const pos = clampToWorld(toWorld(e.clientX, e.clientY));
    // 少しのぶれは長押しのまま。大きく動いたらドラッグ（指に合わせて引きずる）
    if (!state.moved && Math.hypot(pos.x - state.downPos.x, pos.y - state.downPos.y) < c.longPressMove) return;
    state.moved = true;
    state.target = pos;
    state.dragging = true;
  });

  const end = (e) => {
    if (state.pointerId !== e.pointerId) return;
    state.pointerId = null;
    state.dragging = false;
    state.downT = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  return {
    read() {
      const out = {
        target: state.target,
        dragging: state.dragging,
        tapped: state.taps.length > 0,
        taps: state.taps,
        yank: state.yank,
        holding: isLongPress(state.downT, now(), state.moved, c),
        down: state.pointerId !== null,
      };
      state.taps = [];
      state.yank = false;
      return out;
    },
  };
}
