#!/usr/bin/env node
'use strict';
/* VP（ビジュアルプログラミング）の単独のアプリを作る。src/manifest.json の html の順に結合して dist/index.html に出す。
   お絵かき本体（animate-painting）は含めない（使う時に、本体の index.html を読み込む。src/shell/paint.js）。
   使い方：  node tools/build.js            作る
             node tools/build.js --check    dist が src とずれていないか確かめる（ずれていれば失敗） */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const mf = JSON.parse(fs.readFileSync(path.join(root, 'src', 'manifest.json'), 'utf8'));
const html = mf.html.map(f => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('');
const out = path.join(root, mf.out);
if (process.argv.includes('--check')) {
  if (!fs.existsSync(out) || !Buffer.from(html).equals(fs.readFileSync(out))) { console.error('OUT_OF_DATE: ' + mf.out); process.exitCode = 1; }
  else console.log('BUILD_MATCH: ' + mf.out);
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log('BUILT: ' + mf.out);
}
