// プレイ中の1フレーム（純ロジック）：スタミナ・アイテム・動きの判定・興奮度・得点・猫たちの動き・かわしボーナス
import { CONFIG } from './config.js';
import { evaluateMotion, updateExcitement, catSpeed, moodLevel } from './excitement.js';
import { stepCat, catches, updateSit } from './cat.js';
import { thinkCat } from './catAI.js';
import { updateScore, addBonus } from './score.js';
import { updateItems, nearestItem, placeMultiplier, catTarget, updateHide } from './items.js';
import { trySpecial, updateSpecial } from './special.js';
import { yankPeakY } from './toy.js';
import { emit, meowLevel, randIn } from './game.js';

const POPUP_SEC = 1.2;

/** かわした（飛びかかりを外させた）・ジャンプさせたボーナス */
function bonus(game, key, cat, cfg) {
  const b = cfg.cat.bonus[key];
  const mul = game.bonusMul[key];
  const pts = addBonus(game.score, b.points * mul);
  const ex = game.excitement;
  ex.value = Math.min(cfg.excitement.max, ex.value + b.excitement * mul);
  game.bonusMul[key] = mul * cfg.cat.bonus.decay;
  const shown = Math.round(pts * game.age.scoreMul);
  game.popups.push({ text: `${b.label} +${shown}`, x: cat.x, y: cat.y - cfg.cat.radius * 2.6, t: 0 });
  emit(game, 'bonus', { kind: key });
}

/** 障害物に気を取られたら「！」。同じ物に一瞬だけ外れて戻ったときは出し直さない */
function lureAlert(game, cat, lure, cfg) {
  cat.lure = lure;
  if (!lure) return;
  if (lure.id !== cat.lureId || game.time - cat.lureSeen > cfg.items.lureAlertGapSec) {
    cat.lureSince = game.time;
    emit(game, 'lure', { item: lure.type });
  }
  cat.lureId = lure.id;
  cat.lureSeen = game.time;
}

/** 必殺技：押されたら発動（使えないときは何もしない）。最中は興奮度をマックスに保つ */
function useSpecial(game, cfg) {
  const sp = game.special;
  const elapsed = cfg.round.sec - game.timeLeft;
  if (game.specialRequested && trySpecial(sp, elapsed, game.mood, cfg.special)) {
    emit(game, 'special');
    game.popups.push({ text: '必殺！', x: game.toy.x, y: game.toy.y - 30, t: 0, big: true });
  } else if (game.specialRequested) emit(game, 'specialNo');
  game.specialRequested = false;
}

/** 返り値: ラウンドが終わる理由 'caught' | 'timeout'、続くなら null */
export function updatePlay(game, dt, cfg = CONFIG) {
  game.timeLeft = Math.max(0, game.timeLeft - dt);
  if (game.timeLeft <= 0) return 'timeout';
  const toy = game.toy;
  useSpecial(game, cfg);
  const cats = game.cats;
  const favToy = game.setup.isFavoriteToy;

  const prevPhase = new Map(game.items.list.map((it) => [it.id, it.phase]));
  game.items = updateItems(game.items, dt, game.rng, [...cats, toy], cfg.items, cfg.field);
  const items = game.items.list;
  for (const it of items) {
    if (!prevPhase.has(it.id)) emit(game, 'warn', { item: it.type });
    else if (prevPhase.get(it.id) === 'warn' && it.phase === 'active') emit(game, 'appear', { item: it.type });
  }
  game.hide = updateHide(game.hide, toy, items, dt, cfg.items, cfg.patterns.soft);
  game.near = nearestItem(toy, items, cfg.items);
  game.eval = evaluateMotion(game.samples, game.time, game.favorites, cfg, { hide: game.hide.score }, game.boosts);

  // 老猫の座り込み（猫ごと）。全員座り込んだら興奮度が下がり、得点は入らない
  for (const cat of cats) {
    const was = cat.sit.sitting;
    cat.sit = updateSit(cat.sit, game.eval.metrics.avgSpeed, dt, cat.age.sit, game.hide.hidden);
    if (cat.sit.sitting && !was) emit(game, 'sit');
  }
  const allSitting = cats.every((c) => c.sit.sitting);

  game.excitement = updateExcitement(
    game.excitement,
    {
      moving: game.eval.moving && !allSitting,
      match: game.eval.match,
      dominant: game.eval.dominant,
      favoriteToy: favToy,
      ageMul: game.age.excitementMul,
      decayMul: game.near ? cfg.items.types[game.near.type].decayMul : 1,
      paused: game.hide.hidden && !allSitting,
    },
    dt,
    cfg.excitement,
  );
  const blind = game.special.activeT > 0; // 必殺技の最中：じゃらしが見えない
  if (blind) game.excitement.value = cfg.excitement.max;
  updateSpecial(game.special, dt);
  game.speedMul = catSpeed(1, game.excitement.value, cfg.excitement);
  const lv = moodLevel(game.excitement.value, cfg.excitement.moodLevels);
  if (lv > game.mood) emit(game, 'moodup', { level: lv });
  game.mood = lv;
  const matched = !allSitting && game.eval.moving && game.eval.match >= cfg.excitement.matchThreshold;
  game.matched = matched;
  game.placeMul = placeMultiplier(game.near, { excitement: game.excitement.value, matched }, cfg.items);
  const prevCombo = game.score.combo;
  game.score = updateScore(
    game.score,
    {
      excitement: allSitting ? 0 : game.excitement.value,
      matched,
      placeMul: game.placeMul,
      favoriteToy: favToy,
      basePointCap: game.age.basePointCap,
      paused: game.hide.hidden && !allSitting,
    },
    dt,
    cfg.score,
  );
  if (game.score.combo > prevCombo) emit(game, 'combo', { combo: game.score.combo });

  game.meowIn -= dt;
  if (game.meowIn <= 0 && !allSitting) {
    emit(game, 'meow', { level: meowLevel(game.excitement.value, cfg.audio) });
    game.meowIn = randIn(game.rng, cfg.audio.meowIntervalSec);
  }

  // 猫たち
  const exRatio = game.excitement.value / cfg.excitement.max;
  const peak = game.yankedNow ? yankPeakY(toy, cfg) : null;
  let caught = false;
  for (const cat of cats) {
    const target = cat.sit.sitting ? null : catTarget(cat, toy, items, exRatio, cfg.items, cat.age.lureMul);
    lureAlert(game, cat, target?.lure ?? null, cfg);
    const env = {
      toy, cfg, rng: game.rng, plats: game.plats, mood: game.mood,
      speed: cat.baseSpeed * game.speedMul, lureX: target?.lure ? target.x : null, yankPeakY: peak, blind,
    };
    for (const e of thinkCat(cat, env, dt)) {
      if (e.type === 'dodge') bonus(game, 'dodge', cat, cfg);
      else if (e.type === 'jumpmiss') bonus(game, 'jump', cat, cfg);
      else emit(game, e.type);
    }
    stepCat(cat, dt, game.plats, cfg.cat, cfg.field);
    if (!blind && catches(cat, toy, cfg.cat)) caught = true;
  }

  const rec = cfg.cat.bonus.recoverPerSec * dt;
  for (const k of Object.keys(game.bonusMul)) game.bonusMul[k] = Math.min(1, game.bonusMul[k] + rec);
  for (const p of game.popups) p.t += dt;
  game.popups = game.popups.filter((p) => p.t < POPUP_SEC);
  return caught ? 'caught' : null;
}
