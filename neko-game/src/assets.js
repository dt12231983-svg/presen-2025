// 素材（イラスト・音）の差し替え口。
// assets/manifest.json に「名前→ファイル」を書いたものだけ読み込む。無ければ仮図形・仮の音で動く。
import { CONFIG } from './config.js';

export const ASSET_BASE = 'assets/';
export const MANIFEST_URL = `${ASSET_BASE}manifest.json`;

/** 差し替えできる素材の名前一覧（docs/assets.md と対応） */
export function expectedAssets(cfg = CONFIG) {
  const images = [];
  for (const age of cfg.ageOrder) {
    for (const coat of cfg.coatOrder) {
      images.push(`cat_${age}_${coat}`);
      if (cfg.ages[age].sit) images.push(`cat_${age}_${coat}_sit`); // 座り込み（老猫のみ）
    }
  }
  for (const toy of Object.keys(cfg.toys)) images.push(`toy_${toy}`);
  for (const item of Object.keys(cfg.items.types)) images.push(`item_${item}`);
  const sounds = [
    'meow_low', 'meow_mid', 'meow_high', // 鳴き声（興奮度で変化）
    'catch', 'combo', 'warn', 'appear', 'sit', 'ui', 'timeup', 'gameover', 'record', 'lure', 'moodup', 'wiggle', 'pounce', 'yank', 'bonus', // 効果音
    'bgm',
  ];
  return { images, sounds };
}

/**
 * manifest の中身を検査して、知っている名前だけ残す。
 * 返り値: { images: {name: path}, sounds: {name: path}, unknown: [name] }
 */
export function parseManifest(json, expected = expectedAssets()) {
  const out = { images: {}, sounds: {}, unknown: [] };
  for (const kind of ['images', 'sounds']) {
    const known = new Set(expected[kind]);
    for (const [name, path] of Object.entries(json?.[kind] ?? {})) {
      if (typeof path !== 'string' || !path) continue;
      if (known.has(name)) out[kind][name] = path;
      else out.unknown.push(name);
    }
  }
  return out;
}

const loaded = { images: new Map(), sounds: new Map() };

/** 読み込み済みの画像（無ければ null → 仮図形） */
export const getImage = (name) => loaded.images.get(name) ?? null;
/** 読み込み済みの音データ ArrayBuffer（無ければ null → 仮の音） */
export const getSoundData = (name) => loaded.sounds.get(name) ?? null;

function loadImage(name, path) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      loaded.images.set(name, img);
      resolve();
    };
    img.onerror = () => {
      console.warn(`[assets] 画像を読み込めません: ${path}`);
      resolve();
    };
    img.src = ASSET_BASE + path;
  });
}

async function loadSound(name, path) {
  try {
    const res = await fetch(ASSET_BASE + path);
    if (!res.ok) throw new Error(res.status);
    loaded.sounds.set(name, await res.arrayBuffer());
  } catch {
    console.warn(`[assets] 音を読み込めません: ${path}`);
  }
}

/** manifest を読んで素材を読み込む。失敗しても仮素材で続行する */
export async function loadAssets() {
  let json;
  try {
    const res = await fetch(MANIFEST_URL);
    if (!res.ok) return;
    json = await res.json();
  } catch {
    return;
  }
  const m = parseManifest(json);
  if (m.unknown.length) console.warn(`[assets] 知らない名前を無視しました: ${m.unknown.join(', ')}`);
  await Promise.all([
    ...Object.entries(m.images).map(([n, p]) => loadImage(n, p)),
    ...Object.entries(m.sounds).map(([n, p]) => loadSound(n, p)),
  ]);
}
