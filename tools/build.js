#!/usr/bin/env node
'use strict';
/* VP（ビジュアルプログラミング）の断片を結合する。
   出力：
     dist/vp.js   ＝ src/manifest.json の js の順に結合したもの（本体の `src/ext/vp.js` に置く）
     dist/vp.css  ＝ css を結合したもの（本体の `src/ext/vp.css` に置く）
     dist/index.html ＝ 本体だけのHTML（base/index.base.html）の印へ、上の2つを差し込んだもの（VPを試す・検査する用）
   使い方：  node tools/build.js            作る
             node tools/build.js --check    dist が src とずれていないか確かめる（ずれていれば失敗）
   base/index.base.html は、本体のリポジトリで `node tools/build.js --base` を実行して出る `dist/index.base.html` を置く（本体が変わったら置き換える）。 */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const mf = JSON.parse(fs.readFileSync(path.join(root, 'src', 'manifest.json'), 'utf8'));
const rd = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const js = mf.js.map(rd).join('');
const css = mf.css.map(rd).join('');
const basePath = path.join(root, mf.base);
if (!fs.existsSync(basePath)) { console.error('NO_BASE: ' + mf.base + ' がありません（本体で node tools/build.js --base を実行して出る dist/index.base.html を置く）'); process.exit(1); }
let html = fs.readFileSync(basePath, 'utf8');
const MJ = '/*@EXT ext/vp.js*/\n', MC = '/*@EXT ext/vp.css*/\n';   /* 印は改行ごと置き換える（本体のbuild.jsが、断片の中身をそのまま並べるのと同じ結果にするため） */
for (const m of [MJ, MC]) if (html.split(m).length !== 2) { console.error('BASE_MISMATCH: ' + mf.base + ' に差し込みの印 ' + m + ' が1つだけ無い（本体が古い／新しすぎる。本体の dist/index.base.html を置き直す）'); process.exit(1); }
html = html.split(MJ).join(js).split(MC).join(css);
const outs = [[mf.out.js, js], [mf.out.css, css], [mf.out.html, html]];
if (process.argv.includes('--check')) {
  let bad = 0;
  for (const [f, t] of outs) {
    const p = path.join(root, f);
    if (!fs.existsSync(p) || !Buffer.from(t).equals(fs.readFileSync(p))) { console.error('OUT_OF_DATE: ' + f); bad = 1; }
  }
  if (bad) process.exitCode = 1; else console.log('BUILD_MATCH: ' + outs.map(o => o[0]).join(', '));
} else {
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  for (const [f, t] of outs) fs.writeFileSync(path.join(root, f), t);
  console.log('BUILT: ' + outs.map(o => o[0]).join(', '));
}
