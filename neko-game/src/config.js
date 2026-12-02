// 数値はすべてここに集約する（仮値。遊びながら調整する）
export const CONFIG = {
  world: { width: 480, height: 800 },

  toy: {
    radius: 14,
    startX: 240,
    startY: 260,
    tapSpeed: 900, // タップ時に目標地点へ向かう速さ(px/s)
    dragSpeed: 5000, // ドラッグ時に指へ追従する速さ(px/s)
    arriveEpsilon: 0.5,
  },

  cat: {
    radius: 34,
    startX: 240,
    startY: 680,
    baseSpeed: 110, // 基礎スピード(px/s)
    speedJitter: 0.1, // 基礎スピードのランダム幅(±10%)
    steer: 6, // 向きの変わりやすさ（大きいほど機敏）
    catchDistance: 40, // この距離以内で捕まる
  },

  // 年齢ごとの補正（ステップ5で選択式にする。今は成猫固定）
  ages: {
    adult: { name: 'ココ', label: '成猫', excitementMul: 1.0, scoreMul: 1.0, basePointCap: 100 },
  },
  defaultAge: 'adult',

  round: {
    readySec: 1.2, // 開始前の待ち時間
    restartDelaySec: 0.6, // 捕まってから再開タップを受け付けるまで
    twoFavoritesChance: 0.5, // 得意な動かし方が2つになる確率
  },

  // 動かし方の計測
  motion: {
    windowSec: 1.0, // 直近1秒を見る
    stepSec: 1 / 30, // 計測の刻み
    historySec: 1.5, // 保持する履歴
    minSegmentSpeed: 30, // これ未満は「止まっている」(px/s)
    turnAngleDeg: 100, // これ以上向きが変わったら方向転換1回
    maxRotationStepDeg: 90, // 1刻みでこれ以上の向き変化は回転に数えない（折り返し）
    stillWindowSec: 0.3, // 「動かしていない」を見る時間
    stillSpeed: 25, // この速さ未満なら動かしていない(px/s)
  },

  // パターン判定のしきい値。soft はしきい値の手前どれくらいから部分点にするか（割合）
  patterns: {
    soft: 0.4,
    zigzag: { turnsMin: 2, turnsMax: 4, minSpeed: 200, minAmplitude: 100, maxConsistency: 0.5 },
    stopBurst: { stopSec: 0.3, burstSpeed: 450, holdSec: 0.5 },
    circle: { minRotationRad: Math.PI, minConsistency: 0.8, minSpeed: 120 },
    shake: { maxAmplitude: 90, minTurns: 4, minSpeed: 80 },
    drag: { minSpeed: 60, maxSpeed: 260, minStraightness: 0.85, maxSpeedCv: 0.45, minMovingRatio: 0.8 },
  },

  // 抽選対象の動かし方（「物陰」は障害物が入るステップ4から）
  availablePatterns: ['zigzag', 'stopBurst', 'circle', 'shake', 'drag'],

  patternLabels: {
    zigzag: 'ジグザグ',
    stopBurst: '急停止→急加速',
    circle: '円を描く',
    shake: '小刻みに揺らす',
    drag: '長く引きずる',
    hide: '物陰に隠れて出す',
  },

  excitement: {
    max: 100,
    initial: 0,
    matchThreshold: 0.3, // 一致度がこれ以上なら上がる
    gainPerMatch: 6, // 毎秒 一致度×6
    favoriteToyMul: 1.3,
    boredDecay: 4, // 一致度が低いとき毎秒
    idleDecay: 8, // 動かしていないとき毎秒
    obstacleDecayMul: 1.5,
    fatigueGraceSec: 4, // 同じ動きを何秒続けたら弱まり始めるか
    fatigueDecayPerSec: 0.1, // 弱まる速さ
    fatigueMin: 0.3, // 最低倍率
    fatigueRecoverPerSec: 2, // 一致していない間に「続けた時間」が戻る速さ
    maxSpeedMul: 2, // 猫の速さは最大2倍
  },

  score: {
    pointPerExcitement: 1, // 基本点＝興奮度×この値（毎秒）
    comboStepSec: 1, // 一致をこの秒数続けるごとにコンボ+1
    comboMulStep: 0.2, // コンボ1つあたりの倍率上昇
    comboMulMax: 3.0,
    comboGraceSec: 0.3, // 一致が途切れてもこの秒数まではリセットしない
    favoriteToyMul: 1.2,
  },
};
