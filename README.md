# animate-painting-vp

アクションメーカーの**ビジュアルプログラミング（VP）**・**機能コレクション**・**モードの部品（HTMLの取り込み）**を、本体（`animate-painting`）から分けたリポジトリ。
開発は別々に進め、**合わせる作業は人が手で行う**（`AGENTS.md` §0.5）。`AGENTS.md`は本体と同一。

## 構成
- `src/js/`　VPの断片（`2466-vp-lab.js`・`2467v-vp-manual.js`・`2474-mode-parts.js`・`2475〜2480`・`2481-vp-settings.js`）。結合順は`src/manifest.json`
- `src/vp.css`　VPのCSS
- `base/index.base.html`　本体だけのHTML（本体で`node tools/build.js --base`して出る`dist/index.base.html`を置く。VPを差し込む土台）
- `dist/`　生成物（手で直さない）：`vp.js`・`vp.css`（本体へ足す断片）と、試験用の結合`index.html`
- `tools/`　`build.js`（結合）・`check_all.py`（全検査）・`check_*.py`・`feature_*.js`・`CHECKS.md`（検査の説明）

## 使い方
```
node tools/build.js            # dist/ を作る
node tools/build.js --check    # dist/ が src と一致しているか
python3 tools/check_all.py     # 全検査（dist/index.html で）。最後が ALL_OK n/n なら正常
```

## 本体へ合わせる（人が行う）
1. 本体で`node tools/build.js --base` → `dist/index.base.html`を、ここの`base/index.base.html`へ置く
2. ここで`node tools/build.js`
3. `dist/vp.js`・`dist/vp.css`を、本体の`src/ext/vp.js`・`src/ext/vp.css`へ置く
4. 本体で`node tools/build.js`（VP入りの`index.html`ができる。ここの`dist/index.html`と同じ中身になる）

つなぎ口（互いが頼ってよい名前）は`AGENTS.md` §0.5。ここに無い本体の名前（`AC`・`LAYERS`・`snap`・`LIM`など）には触れない。
