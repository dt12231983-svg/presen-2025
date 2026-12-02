// Pointer Events でタップとドラッグを共通処理する
import { CONFIG } from './config.js';

/**
 * toWorld: (clientX, clientY) => {x, y}  画面座標→ゲーム内座標
 * onUiTap: (pos) => boolean  ミュートボタンなどゲーム外のボタン。true を返したタップはゲームに渡さない
 * 返り値 read() は { target, dragging, tapped, taps } を返す。taps は前回の read 以降のタップ位置（順番どおり）
 */
export function createInput(canvas, toWorld, cfg = CONFIG, onUiTap = null) {
  const state = { target: null, dragging: false, taps: [], pointerId: null };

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
    state.target = pos;
    state.dragging = false; // タップ：その位置へ移動
    state.taps.push(state.target);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();
    state.target = clampToWorld(toWorld(e.clientX, e.clientY));
    state.dragging = true; // ドラッグ：指に合わせて引きずる
  });

  const end = (e) => {
    if (state.pointerId !== e.pointerId) return;
    state.pointerId = null;
    state.dragging = false;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  return {
    read() {
      const out = { target: state.target, dragging: state.dragging, tapped: state.taps.length > 0, taps: state.taps };
      state.taps = [];
      return out;
    },
  };
}
