// 音の再生。モバイルは最初のタップ(unlock)後に再生開始。ミュートは localStorage に保存
import { CONFIG } from './config.js';
import { getSoundData, expectedAssets } from './assets.js';
import { SYNTH, bgmStep } from './synth.js';

export function loadMuted(storage, key = CONFIG.audio.mutedKey) {
  try {
    return storage?.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(storage, muted, key = CONFIG.audio.mutedKey) {
  try {
    storage?.setItem(key, muted ? '1' : '0');
  } catch {
    // 保存できなくても続行
  }
}

/** ゲームのイベント→効果音の名前（鳴らさないものは null） */
export function soundForEvent(e) {
  switch (e.type) {
    case 'meow':
      return `meow_${e.level}`;
    case 'gameover':
      return e.newRecord ? 'record' : 'gameover';
    case 'jump':
      return 'pounce';
    case 'drop':
    case 'count':
      return 'ui';
    case 'go':
      return 'combo';
    case 'special':
      return 'moodup';
    case 'catch':
    case 'timeup':
    case 'combo':
    case 'warn':
    case 'appear':
    case 'sit':
    case 'ui':
    case 'lure':
    case 'moodup':
    case 'wiggle':
    case 'pounce':
    case 'yank':
    case 'bonus':
      return e.type;
    default:
      return null;
  }
}

export function createAudio(storage = null, cfg = CONFIG.audio) {
  let muted = loadMuted(storage, cfg.mutedKey);
  let ctx = null;
  let master = null;
  let se = null;
  let bgm = null;
  const buffers = new Map();
  let bgmNext = 0;
  let bgmIndex = 0;
  let bgmMood = 1; // 猫の気分 0〜3（BGMの速さ・にぎやかさ）
  let bgmSrc = null; // 本物のBGMファイルを流しているとき

  const gain = (v, to) => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  };

  async function decodeAll() {
    for (const name of expectedAssets().sounds) {
      const data = getSoundData(name);
      if (!data) continue;
      try {
        buffers.set(name, await ctx.decodeAudioData(data.slice(0)));
      } catch {
        console.warn(`[audio] 音を再生できない形式です: ${name}`);
      }
    }
  }

  function scheduleBgm() {
    while (bgmNext < ctx.currentTime + cfg.bgmLookaheadSec) {
      const stepSec = cfg.bgmStepSec[bgmMood];
      bgmStep(ctx, bgm, bgmIndex++, bgmNext, stepSec, bgmMood);
      bgmNext += stepSec;
    }
  }

  function startBgm() {
    const buf = buffers.get('bgm');
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = cfg.bgmRate[bgmMood];
      src.connect(bgm);
      src.start();
      bgmSrc = src;
      return;
    }
    bgmNext = ctx.currentTime + 0.1;
    setInterval(scheduleBgm, cfg.bgmTickMs);
  }

  /** 最初のタップで呼ぶ（ブラウザの自動再生制限のため） */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = gain(muted ? 0 : cfg.masterVolume, ctx.destination);
    se = gain(cfg.seVolume, master);
    bgm = gain(cfg.bgmVolume, master);
    decodeAll().then(startBgm);
  }

  function play(name, opts = {}) {
    if (!ctx || muted || !name) return;
    const buf = buffers.get(name);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(se);
      src.start();
    } else SYNTH[name]?.(ctx, se, opts);
  }

  function toggleMute() {
    muted = !muted;
    saveMuted(storage, muted, cfg.mutedKey);
    if (master) master.gain.setTargetAtTime(muted ? 0 : cfg.masterVolume, ctx.currentTime, 0.02);
    return muted;
  }

  /** アプリ切り替え・画面オフで音を止める／戻ったら再開 */
  function setPaused(paused) {
    if (!ctx) return;
    if (paused) ctx.suspend();
    else ctx.resume();
  }

  /** 猫の気分（0〜3）を BGM に反映する。毎フレーム呼んでよい */
  function setMood(level) {
    if (level === bgmMood) return;
    bgmMood = level;
    if (bgmSrc) bgmSrc.playbackRate.setTargetAtTime(cfg.bgmRate[level], ctx.currentTime, 0.3);
  }

  return {
    unlock,
    setMood,
    setPaused,
    toggleMute,
    isMuted: () => muted,
    handle: (events) => events.forEach((e) => play(soundForEvent(e), e)),
  };
}
