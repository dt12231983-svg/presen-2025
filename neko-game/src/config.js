// 数値はすべてここに集約する（仮値。遊びながら調整する）
export const CONFIG = {
  world: { width: 480, height: 800 },

  // 画面表示（スマホ向け）
  view: {
    maxDpr: 2, // 高解像度端末でも描画倍率をここまでに抑えて軽くする
    maxDt: 0.05, // タブ復帰時などの大きな時間の飛びを抑える
    landscapeRatio: 1.1, // 横÷縦 がこれを超えたら「縦向きで遊んでね」
    fpsSmoothing: 0.05, // ?debug のFPS表示のなめらかさ
    fpsMax: 240, // これを超える瞬間値はFPS計算に入れない（同じ時刻のフレーム対策）
  },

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
    baseSpeed: 95, // 基礎スピード(px/s)（tools/sim.mjs で調整：110→95）
    speedJitter: 0.1, // 基礎スピードのランダム幅(±10%)
    steer: 6, // 向きの変わりやすさ（大きいほど機敏）
    catchDistance: 40, // この距離以内で捕まる
  },

  // 年齢ごとの補正。食いつき＝機敏さ(steer)と、チュールや障害物への気の散りやすさ(lureMul)
  ages: {
    kitten: {
      name: 'まる', label: '子猫', desc: 'よく遊ぶ・すぐ興奮', excitementMul: 1.3, scoreMul: 0.7, basePointCap: 60,
      speedMul: 1.1, steer: 8, lureMul: 0.7, size: 0.8, sit: null,
      // highScore: 「高得点」の台詞を出す得点（年齢倍率を掛けた後。tools/sim.mjs の上手なボットの上位25%くらい）
      highScore: { round: 200, game: 1500 },
      lines: { caught: 'つかまえたにゃ！', high: 'たのしかったにゃー！もっかいやろー！', low: 'ねむくなっちゃったにゃ…' },
    },
    adult: {
      name: 'ココ', label: '成猫', desc: 'ふつう', excitementMul: 1.0, scoreMul: 1.0, basePointCap: 100,
      speedMul: 1.0, steer: 6, lureMul: 1.0, size: 1.0, sit: null,
      highScore: { round: 400, game: 4000 },
      lines: { caught: 'とったにゃ', high: 'なかなかやるにゃ', low: 'ちょっと物足りないにゃ' },
    },
    senior: {
      name: 'ごん', label: '老猫', desc: '座り込みがち・高得点', excitementMul: 0.6, scoreMul: 1.5, basePointCap: 100,
      speedMul: 0.8, steer: 4, lureMul: 1.3, size: 1.1,
      // じゃらしの速さ(直近1秒の平均px/s)がこの範囲を outSec 外れると座り込み、範囲内を recoverSec 続けると復帰
      sit: { minSpeed: 100, maxSpeed: 300, outSec: 1.2, recoverSec: 2.0 },
      highScore: { round: 600, game: 2500 },
      lines: { caught: 'やっと…つかまえたにゃ', high: 'ふぅ…まだまだ現役にゃ', low: '……zzzにゃ', sit: 'ちょっと休憩にゃ…' },
    },
  },
  ageOrder: ['kitten', 'adult', 'senior'],
  defaultAge: 'adult',

  // 柄は見た目のみ
  coats: { mike: { label: '三毛' }, white: { label: '白' }, black: { label: '黒' }, hachiware: { label: 'ハチワレ' } },
  coatOrder: ['mike', 'white', 'black', 'hachiware'],
  defaultCoat: 'mike',

  // おもちゃと得意な動かし方。得意な動きは一致度を toySpecialtyMul 倍（上限1）
  toys: {
    mouse: { label: 'ネズミ', specialties: ['zigzag', 'stopBurst'] },
    string: { label: 'ひも', specialties: ['drag', 'circle'] },
    jarashi: { label: 'じゃらし', specialties: ['shake', 'hide'] },
  },
  toySpecialtyMul: 1.25,

  // スタミナ＝1ゲームの持ち時間（全猫共通・全ラウンド共通で消費）
  stamina: {
    totalSec: 180,
    caughtPenaltySec: 10, // 捕まったときに減る量（仮値）
  },

  // ラウンドが進むほど難しく（仮：猫の速さ +5%/ラウンド）
  difficulty: { catSpeedPerRound: 0.05 },

  highScoreKey: 'jarenyanko.highScore', // localStorage のキー

  // 音（素材が無い間は synth.js の仮の音を鳴らす）
  audio: {
    masterVolume: 0.8,
    seVolume: 0.5,
    bgmVolume: 0.12,
    meowIntervalSec: [3, 6], // 鳴き声の間隔（最小,最大）
    meowLevels: [34, 67], // 興奮度がこれ未満なら low、次の値未満なら mid、それ以上は high
    mutedKey: 'jarenyanko.muted',
    bgmStepSec: [0.36, 0.28, 0.22, 0.17], // 仮BGMの1音の長さ（猫の気分 0〜3。興奮するほど速く）
    bgmRate: [0.9, 1, 1.08, 1.16], // 本物のBGMファイルの再生速度（気分 0〜3）
    bgmLookaheadSec: 0.6, // 仮BGMを先読みで予約する長さ
    bgmTickMs: 100,
  },

  round: {
    readySec: 1.2, // 開始前の待ち時間
    restartDelaySec: 0.6, // リザルト・ゲーム終了画面でタップを受け付けるまで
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

  // 抽選対象の動かし方
  availablePatterns: ['zigzag', 'stopBurst', 'circle', 'shake', 'drag', 'hide'],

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
    // 猫の気分（表情・マーク・BGM）の段階：興奮度がこれ未満なら 0 たいくつ / 1 きになる / 2 わくわく / それ以上 3 大興奮
    moodLevels: [25, 50, 75],
    moodLabels: ['たいくつ', 'きになる', 'わくわく', '大興奮！'],
  },

  score: {
    pointPerExcitement: 1, // 基本点＝興奮度×この値（毎秒）
    comboStepSec: 1, // 一致をこの秒数続けるごとにコンボ+1
    comboMulStep: 0.2, // コンボ1つあたりの倍率上昇
    comboMulMax: 3.0,
    comboGraceSec: 0.3, // 一致が途切れてもこの秒数まではリセットしない
    favoriteToyMul: 1.2,
  },

  // チュール・障害物
  items: {
    firstSpawnSec: [2, 4], // ラウンド開始から最初の出現まで（最小,最大）
    spawnIntervalSec: [3, 6], // 次の出現まで
    lifeSec: [6, 10], // 出ている時間
    warnSec: 1.5, // 出現前の予告
    blinkSec: 1.5, // 消える前に点滅する時間
    maxCount: 2, // 同時に出る数（予告中を含む）
    area: { minX: 60, maxX: 420, minY: 240, maxY: 720 },
    minGap: 120, // 猫・じゃらし・他の要素との最低距離
    spawnTries: 10,
    placeMinExcitement: 30, // この興奮度以上を保てているときだけ場所倍率
    focusByExcitement: 0.7, // 興奮度が高いほど誘惑に負けにくい（最大で引力を7割減）
    lureAlertGapSec: 1.0, // 気を取られるのがこの秒数以上途切れたら、次は「！」を出し直す
    hide: { radiusRatio: 0.9, minHideSec: 0.4, holdSec: 0.8 }, // 物陰に隠れて出す
    types: {
      churu: { label: 'チュール', weight: 1, radius: 18, nearRadius: 90, placeMul: 2.0, pull: 0.9, attractRadius: 240, decayMul: 1, hides: false },
      box: { label: '段ボール', weight: 1, radius: 42, nearRadius: 100, placeMul: 1.8, pull: 0.7, attractRadius: 170, decayMul: 2.0, hides: true },
      scratcher: { label: '爪とぎ', weight: 1, radius: 30, nearRadius: 90, placeMul: 1.3, pull: 0.5, attractRadius: 150, decayMul: 1.5, hides: true },
    },
  },
};
