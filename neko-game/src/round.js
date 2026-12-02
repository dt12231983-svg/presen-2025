// ラウンド開始時のランダム設定（純ロジック）
import { CONFIG } from './config.js';

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

/** 得意な動かし方を1〜2個抽選 */
export function pickFavorites(rng = Math.random, cfg = CONFIG) {
  const pool = [...cfg.availablePatterns];
  const count = rng() < cfg.round.twoFavoritesChance ? 2 : 1;
  const out = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** このラウンドで使うおもちゃ・猫の好きなおもちゃ・得意な動かし方 */
export function drawRoundSetup(rng = Math.random, cfg = CONFIG) {
  const keys = Object.keys(cfg.toys);
  const toy = pick(rng, keys);
  const favoriteToy = pick(rng, keys);
  return { toy, favoriteToy, isFavoriteToy: toy === favoriteToy, favorites: pickFavorites(rng, cfg) };
}

/** おもちゃの得意技の一致度を上げる倍率 { pattern: mul } */
export function toyBoosts(toyKey, cfg = CONFIG) {
  return Object.fromEntries(cfg.toys[toyKey].specialties.map((p) => [p, cfg.toySpecialtyMul]));
}
