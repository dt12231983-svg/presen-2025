# 素材リスト（イラスト・音）

素材が無くても、仮図形と仮の音（Web Audio で合成）で遊べる。
用意できたものから `assets/` に置き、`assets/manifest.json` に「名前→ファイル」を1行足すだけで差し替わる。

## 差し替え方

1. ファイルを `assets/images/` または `assets/sounds/` に置く
2. `assets/manifest.json` に名前とパス（`assets/` からの相対パス）を書く

```json
{
  "images": {
    "cat_adult_mike": "images/cat_adult_mike.png",
    "toy_mouse": "images/toy_mouse.png"
  },
  "sounds": {
    "meow_mid": "sounds/meow_mid.mp3",
    "bgm": "sounds/bgm.mp3"
  }
}
```

3. ブラウザを再読み込み。書いていない名前は仮のまま。名前を間違えると、開発者ツールのコンソールに「知らない名前を無視しました」と出る
4. `node --test` で manifest の書き間違いを確認できる（tests/assets.test.js）

## イラスト

- 形式：透過PNG（WebPも可）。**右向き**で描く（左へ走るときは自動で反転する）
- 猫は**全身・横向き**で描く（足元が画像の下端）。表情の差分は不要（気分は頭上のマーク「！」「♪」「♥」「…」で出る）
- 表示サイズ：当たり判定の半径 × `IMAGE_SCALE`（src/sprites.js）の正方形に収まるよう縦の長さを合わせる。横長は比率を保って描く
- 推奨の書き出しサイズ：猫 256×256px、おもちゃ・アイテム 128×128px（高解像度端末向けに表示の約2倍）

### 猫（年齢3種 × 柄4種 ＝ 12枚 ＋ 老猫の座り込み4枚）

| 名前 | 内容 |
|---|---|
| `cat_kitten_mike` / `cat_kitten_white` / `cat_kitten_black` / `cat_kitten_hachiware` | 子猫まる（三毛・白・黒・ハチワレ）。小さめ・元気 |
| `cat_adult_mike` / `cat_adult_white` / `cat_adult_black` / `cat_adult_hachiware` | 成猫ココ（同上） |
| `cat_senior_mike` / `cat_senior_white` / `cat_senior_black` / `cat_senior_hachiware` | 老猫ごん（同上）。少し大きめ・おっとり |
| `cat_senior_mike_sit` ほか `_sit` 付き4枚 | 老猫の座り込み（目を閉じて休憩）。無ければ通常の絵 |

### おもちゃ（3枚）

| 名前 | 内容 |
|---|---|
| `toy_mouse` | ネズミ |
| `toy_string` | ひも（毛糸玉） |
| `toy_jarashi` | じゃらし（羽根・ふさふさ） |

おもちゃは画面右から伸びる棒（ひも）の先に描かれる。棒は仮図形のまま。

### アイテム（3枚）

| 名前 | 内容 |
|---|---|
| `item_churu` | チュール |
| `item_box` | 段ボール（猫・じゃらしが「中に入る」ように手前に重なって描かれる） |
| `item_scratcher` | 爪とぎ（同上） |

## 音

- 形式：mp3（m4a/ogg も多くのブラウザで可）。短い効果音は 0.1〜1秒、無音の頭は詰める
- 音量は config.js の `audio`（masterVolume / seVolume / bgmVolume）で調整
- モバイルでは最初のタップの後から鳴る。右下のボタンでミュート（状態は保存される）

| 名前 | 鳴る場面 |
|---|---|
| `meow_low` | 鳴き声・興奮度が低い（だるそう） |
| `meow_mid` | 鳴き声・ふつう |
| `meow_high` | 鳴き声・興奮度が高い（短く高い） |
| `catch` | 猫がじゃらしを捕まえた |
| `combo` | コンボが増えた（連続で鳴るので短く） |
| `warn` | チュール・障害物の出現予告 |
| `appear` | チュール・障害物が出現 |
| `sit` | 老猫が座り込んだ |
| `ui` | ボタン・画面送りのタップ |
| `timeup` | スタミナ切れ |
| `gameover` | 結果発表 |
| `record` | 結果発表でハイスコア更新 |
| `lure` | 猫が障害物に気を取られた「！」 |
| `moodup` | 猫の気分が一段上がった（きになる→わくわく→大興奮） |
| `wiggle` | おしりプリプリ（飛びかかりの合図） |
| `pounce` | 飛びかかり・ジャンプ |
| `yank` | ダブルタップでじゃらしを引き上げ |
| `bonus` | かわした・ジャンプさせたボーナス |
| `bgm` | BGM（ループ再生。継ぎ目なくループする素材にする） |

鳴き声は3〜6秒ごとに、その時の興奮度で low / mid / high を選んで鳴る（config.js の `audio.meowIntervalSec` / `meowLevels`）。

## 素材の入手方法（未決）

仕様書の「未決」のとおり、入手方法はまだ決めていない。候補：自作・外注・素材サイト（利用規約と商用可否、クレジット表記の要否を確認してから使う）。
使った素材は、出典とライセンスをこのファイルの末尾に追記していく。
