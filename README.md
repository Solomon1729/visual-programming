# visual-programming（VP）

アクションメーカーの**ビジュアルプログラミング（VP）**・**機能コレクション**・**モードの部品（HTMLの取り込み）**の、**単独のアプリ**。
お絵かき本体（`animate-painting`）のコードは、ここに入っていない。使う人が選んだ本体の`index.html`を、実行時に枠で開き、本体の受け渡し口`amLink`だけで話す（`AGENTS.md` §0.5）。`AGENTS.md`は本体と同一。

## 構成
- `src/shell/`　アプリの殻：`head.html`・`body.html`・`tail.html`・`base.css`（本体の`styles.css`から抜き出した写し。`tools/mkcss.py`）・`paint.css`・`common.js`（コンソールの枠・モード欄・設定の窓口・マニュアルの枠）・`paint.js`（本体の読み込み・覚える・受け渡し）・`boot.js`
- `src/js/`　VPの断片（`2466-vp-lab.js`・`2467v-vp-manual.js`・`2474-mode-parts.js`・`2475〜2480`・`2481-vp-settings.js`）
- `src/vp.css`　VPのCSS
- `src/manifest.json`　結合順（`html`の並び）
- `dist/index.html`　生成物（手で直さない）。単独で動くVPのアプリ
- `tools/`　`build.js`（結合）・`check_all.py`（全検査）・`check_*.py`・`paintfx.py`（検査で本体を読み込む道具）・`feature_*.js`・`CHECKS.md`（検査の説明）

## 使い方
```
node tools/build.js            # dist/index.html を作る
node tools/build.js --check    # dist/ が src と一致しているか
python3 tools/check_all.py     # 全検査。最後が ALL_OK n/n なら正常
```
検査は、お絵かき本体の`index.html`も使う。場所は、環境変数`AM_PAINT`、無ければ隣の`../animate-painting/index.html`。無ければ、その検査は`SKIP`と出て終わる。

## 本体を使う（人が行う）
1. `dist/index.html`を開く
2. モード一覧の「📂 本体を読み込む・入れ替える」（または、始めの画面の「本体を選ぶ」）で、本体の`index.html`を選ぶ。端末に覚え、次からは自動で開く
3. 本体を新しくした時は、2をやり直す（自動では新しくならない）
4. VPのモード「📜 本体のコードをVPで開く」で、いま読み込んでいる本体のコードをVPで読める

本体が出す受け渡し口（`amLink`）は`AGENTS.md` §0.5。ここに無い本体の名前（`AC`・`LAYERS`・`snap`・`LIM`など）には触れない。
