/* ===== ビジュアルプログラミングの試作（コンソールの中。台帳Z-231・Z-232。2026-10-30）=====
   目的：ビューワー（動いている画面）と、その中身のソースコードが、Chromeの開発者ツール（F12）のように、対応して見えること。
   最初の到達点：メモ帳のようなテキストエディタが、ここで見えること（見本＝VP_SAMPLE。本物のHTML・CSS・JavaScript）。
   ・「コード」は、実際に動いているHTML・CSS・JavaScriptそのもの（日本語に書き換えた独自の書き方は使わない。台帳Z-232）。
   ・ビューワー＝隔離した枠（iframe。sandbox="allow-scripts"だけ。同じ出所ではない）。ここで動くコードは、本体（このアプリ）の中身・作品・保存に触れない。
     外への通信もできない（CSP）。保存（localStorage）だけ、枠の中の差し替え窓口（vplShim）を通して、`am_vplab_s_*` に預かる。
   ・対応の表示：①部品（idのある要素）を「調べる」で選ぶと、そのidが出てくるソースの行が光る　②行を押すと、その行が使う部品の枠が出る
     ③動かすと、動いた処理（addEventListenerで付けた関数の範囲）・書き換えを行った行・書き換わった部品が一瞬光り、下に記録が出る。
   ・どの行がどの部品を使うかは、ソースの文字を読んで決める（id="…"・'…'・#…・const x = document.getElementById('…') の x）。実行中の対応は、枠の中で実際に起きたことを知らせてもらう。
   ・ソースは「編集」で書き換えられ、「反映」で動き直す。書き換えたソースは、この端末にだけ覚える（`am_vplab`）。
   ・コンソールの決まり：本体の作品・Undo・保存（snap／ser／US／AC／LAYERS／DOC）には触れない。保存先は `am_vplab*` だけ（メモ帳の `am_memo` にも触れない）。
     ただし例外が1つだけ：本体の設定の窓口 SETAPI（本体の2481-setapi.js。上限・見た目・動画の重さ。台帳Z-308）。VP自身の上限は、窓口の `SETAPI.onInit` で足す（2481-vp-settings.js）。枠の中のページは appSettings で、範囲を確かめたうえで読み書きできる（変えるには、動かすたびに初回だけ許可を聞き、ログに残す）。
   ・ソース・名前・記録の文字は、必ず textContent で出す（HTMLとして解釈しない）。 */
/* VP自身の上限（ソースの文字数 vps／保存する1つの値 vpv／保存先の数 vpk。0＝制限なし）。本体の上限設定（LIM）とは別に、VPが自分で覚える（`am_vplab_cfg`）。
   変える場所＝VPの「⚙ 本体の設定」の「上限」（2481-vp-settings.js）。知らないキーは捨てずに残す。
   旧い版は、本体の `am_limits` に置いていた。この端末で `am_vplab_cfg` が無い時だけ、そこから1回読み移す（`am_limits` の値は、そのまま残す）。 */
const VPCFG={LS:'am_vplab_cfg',K:['vps','vpv','vpk'],v:{vps:0,vpv:0,vpk:0},x:{}};
(function(){
  const ok=n=>n!==undefined&&n!==null&&n!==''&&Number.isFinite(+n)&&+n>=0;
  try{
    const raw=localStorage.getItem(VPCFG.LS);let q=null;
    if(raw!==null){try{q=JSON.parse(raw)}catch(_){q=null}}
    if(q&&typeof q==='object'&&!Array.isArray(q)){for(const k in q){if(VPCFG.K.indexOf(k)>=0){if(ok(q[k]))VPCFG.v[k]=Math.round(+q[k])}else VPCFG.x[k]=q[k]}}
    else if(raw===null){
      let o=null;try{o=JSON.parse(localStorage.getItem('am_limits')||'null')}catch(_){}
      if(o&&typeof o==='object'){let any=false;for(const k of VPCFG.K)if(ok(o[k])){VPCFG.v[k]=Math.round(+o[k]);any=true}
        if(any)localStorage.setItem(VPCFG.LS,JSON.stringify(Object.assign({},VPCFG.x,VPCFG.v)))}
    }
  }catch(_){}
})();
function vpCfgSave(){try{localStorage.setItem(VPCFG.LS,JSON.stringify(Object.assign({},VPCFG.x,VPCFG.v)))}catch(_){}}
const vplLimOr=k=>VPCFG.v[k]>0?VPCFG.v[k]:Infinity;
const VPL={LS:'am_vplab',LSS:'am_vplab_s_',LSB:'am_vplab_bad',get MAXSRC(){return vplLimOr('vps')},get MAXVAL(){return vplLimOr('vpv')},get MAXKEYS(){return vplLimOr('vpk')},   /* 既定は制限なし。設定した時だけ働く（台帳Z-295。上限はVPCFG） */
  src:'',an:null,frame:null,ready:false,mode:'run',editing:false,selId:null,selLine:null,H:{},B:null,bt:0,log:[],el:null,name:''};

/* 見本のソース（本物のHTML・CSS・JavaScript。そのまま動く） */
const VP_SAMPLE=`<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<style>
  body { font: 15px/1.5 sans-serif; margin: 0; padding: 12px; color: #111; background: #fff; }
  h1 { font-size: 17px; margin: 0 0 8px; }
  textarea { display: block; width: 100%; height: 140px; box-sizing: border-box; font: inherit; padding: 6px; }
  #count { margin: 4px 0 8px; color: #555; }
  button { font: inherit; padding: 6px 10px; margin: 0 6px 6px 0; }
  #status { min-height: 1.5em; color: #067a3b; }
</style>
</head>
<body>
<h1 id="title">テキストエディタ（見本）</h1>
<textarea id="editor" placeholder="ここに書きます。書いた文字は、自動でこの端末に保存されます。"></textarea>
<div id="count">0字</div>
<button id="save">💾 保存</button>
<button id="load">📂 読み込む</button>
<button id="clear">🗑 すべて消す</button>
<div id="status"></div>
<script>
const KEY = 'text';
const editor = document.getElementById('editor');
const count = document.getElementById('count');
const saveBtn = document.getElementById('save');
const loadBtn = document.getElementById('load');
const clearBtn = document.getElementById('clear');
const msg = document.getElementById('status');

function updateCount() {
  count.textContent = [...editor.value].length + '字';
}

editor.addEventListener('input', () => {
  updateCount();
  localStorage.setItem(KEY, editor.value);
  msg.textContent = '';
});

saveBtn.addEventListener('click', () => {
  localStorage.setItem(KEY, editor.value);
  msg.textContent = '保存しました';
});

loadBtn.addEventListener('click', () => {
  const saved = localStorage.getItem(KEY);
  if (saved === null) {
    msg.textContent = 'まだ保存されていません';
    return;
  }
  editor.value = saved;
  updateCount();
  msg.textContent = '読み込みました';
});

clearBtn.addEventListener('click', () => {
  if (editor.value === '') return;
  editor.value = '';
  updateCount();
  msg.textContent = 'すべて消しました';
});

const first = localStorage.getItem(KEY);
if (first !== null) {
  editor.value = first;
  updateCount();
}
<\/script>
</body>
</html>`;

/* 見本2：お絵かき＋簡単な物理（本物のHTML・CSS・JavaScript。線を引くと、落ちるボールが線の上で跳ねる。台帳Z-248）。本体のお絵かき・物理エンジンそのものではなく、始めるための小さな叩き台 */
const VP_PAINT=`<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<style>
  body { font: 15px/1.5 sans-serif; margin: 0; padding: 12px; color: #111; background: #fff; }
  h1 { font-size: 17px; margin: 0 0 8px; }
  #board { display: block; width: 100%; max-width: 480px; height: auto; border: 1px solid #999; touch-action: none; }
  .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 8px 0; }
  button { font: inherit; padding: 6px 10px; }
  #status { min-height: 1.5em; color: #067a3b; }
</style>
</head>
<body>
<h1 id="title">お絵かきと物理（見本）</h1>
<canvas id="board" width="480" height="300"></canvas>
<div class="tools">
  <input id="color" type="color" value="#2563eb" aria-label="色">
  <input id="size" type="range" min="1" max="24" value="5" aria-label="太さ">
  <button id="drop">⚪ ボールを落とす</button>
  <button id="clear">🗑 全部消す</button>
</div>
<div id="status">線を引くと、落ちてくるボールが線の上で跳ねます。</div>
<script>
const board = document.getElementById('board');
const ctx = board.getContext('2d');
const colorInput = document.getElementById('color');
const sizeInput = document.getElementById('size');
const dropBtn = document.getElementById('drop');
const clearBtn = document.getElementById('clear');
const msg = document.getElementById('status');

const ink = document.createElement('canvas');
ink.width = board.width;
ink.height = board.height;
const inkCtx = ink.getContext('2d', { willReadFrequently: true });
inkCtx.lineCap = 'round';
inkCtx.lineJoin = 'round';

let balls = [];
let pen = null;

function pos(e) {
  const r = board.getBoundingClientRect();
  return { x: (e.clientX - r.left) * board.width / r.width, y: (e.clientY - r.top) * board.height / r.height };
}

board.addEventListener('pointerdown', (e) => {
  pen = pos(e);
  board.setPointerCapture(e.pointerId);
  inkCtx.fillStyle = colorInput.value;
  inkCtx.beginPath();
  inkCtx.arc(pen.x, pen.y, sizeInput.value / 2, 0, Math.PI * 2);
  inkCtx.fill();
});

board.addEventListener('pointermove', (e) => {
  if (!pen) return;
  const p = pos(e);
  inkCtx.strokeStyle = colorInput.value;
  inkCtx.lineWidth = sizeInput.value;
  inkCtx.beginPath();
  inkCtx.moveTo(pen.x, pen.y);
  inkCtx.lineTo(p.x, p.y);
  inkCtx.stroke();
  pen = p;
});

board.addEventListener('pointerup', () => { pen = null; });
board.addEventListener('pointercancel', () => { pen = null; });

dropBtn.addEventListener('click', () => {
  if (balls.length >= 40) balls.shift();
  balls.push({ x: 40 + Math.random() * (board.width - 80), y: 14, vx: (Math.random() - 0.5) * 2, vy: 0, r: 10 });
  msg.textContent = 'ボールを落としました（' + balls.length + '個）';
});

clearBtn.addEventListener('click', () => {
  inkCtx.clearRect(0, 0, ink.width, ink.height);
  balls = [];
  msg.textContent = '全部消しました';
});

function touchesInk(x, y) {
  if (x < 0 || y < 0 || x >= ink.width || y >= ink.height) return false;
  return inkCtx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data[3] > 40;
}

function hitInk(x, y0, y1) {
  for (let y = y0; y <= y1; y += 2) {
    if (touchesInk(x, y)) return y;
  }
  return touchesInk(x, y1) ? y1 : -1;
}

function step() {
  for (const b of balls) {
    const prev = b.y;
    b.vy += 0.35;
    b.x += b.vx;
    b.y += b.vy;
    if (b.x < b.r) { b.x = b.r; b.vx = -b.vx * 0.8; }
    if (b.x > board.width - b.r) { b.x = board.width - b.r; b.vx = -b.vx * 0.8; }
    if (b.y > board.height - b.r) { b.y = board.height - b.r; b.vy = -b.vy * 0.7; }
    if (b.vy > 0) {
      const hit = hitInk(b.x, prev + b.r, b.y + b.r);
      if (hit >= 0) { b.y = hit - b.r - 1; b.vy = -b.vy * 0.6; }
    }
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, board.width, board.height);
  ctx.drawImage(ink, 0, 0);
  ctx.fillStyle = '#e11d48';
  for (const b of balls) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  requestAnimationFrame(step);
}
step();
<\/script>
</body>
</html>`;

const vplLs={get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch(_){return false}},del(k){try{localStorage.removeItem(k)}catch(_){}}};
const vplQ=s=>VPL.el&&VPL.el.querySelector(s);
const vplMk=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const vplEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const vplRange=(a,b)=>a===b?(a+1)+'行目':(a+1)+'〜'+(b+1)+'行目';

/* ---- 枠の中で動く差し替え窓口（vplShim）。この関数の文字そのものを、枠の先頭へ入れる ----
   ・注意：改行を空白に直して1行にするので、`//` の注釈は使わず、文の終わりには必ず `;` を付ける（行番号をずらさないため）。
   ・本物のlocalStorageは、隔離した枠では使えないので、親の預かり（INIT.ls）を元にした同じ形の物を差し込む。
   ・書き換え（textContent・innerHTML・innerText・value）・addEventListener・localStorageが呼ばれた行を、スタックから読んで親へ知らせる。 */
function vplShim(INIT){
  var P=parent,EA=EventTarget.prototype.addEventListener,ER=EventTarget.prototype.removeEventListener,q=0;
  var send=function(m){try{m.vp=1;P.postMessage(m,'*')}catch(e){}};
  var where=function(d){try{var s=new Error().stack.split('\n');for(var i=d;i<s.length;i++){var m=/:(\d+):\d+\)?\s*$/.exec(s[i]);if(m)return +m[1]}}catch(e){}return 0};
  var idOf=function(el){while(el&&el.nodeType===1){var i=el.id;if(i&&String(i).indexOf('__vp')!==0)return String(i);el=el.parentNode}return ''};
  var mode='run',selIds=[],ov=null;
  var ensure=function(){if(ov&&ov.parentNode)return ov;q=1;ov=document.createElement('div');ov.id='__vp_ov';ov.style.cssText='position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:2147483647';var st=document.createElement('style');st.textContent='#__vp_ov div{position:absolute;box-sizing:border-box;pointer-events:none}#__vp_ov .s{border:3px solid '+INIT.acc+';background:rgba(37,99,235,.10)}#__vp_ov .f{background:'+INIT.acc+';opacity:.45;animation:__vpf 1s ease-out forwards}@keyframes __vpf{to{opacity:0}}';ov.appendChild(st);document.documentElement.appendChild(ov);q=0;return ov};
  var box=function(el,cls){var r=el.getBoundingClientRect(),b=document.createElement('div');b.className=cls;b.style.left=(r.left+pageXOffset)+'px';b.style.top=(r.top+pageYOffset)+'px';b.style.width=r.width+'px';b.style.height=r.height+'px';return b};
  var render=function(){var o=ensure();[].slice.call(o.querySelectorAll('.s')).forEach(function(n){n.remove()});selIds.forEach(function(id){var e=document.getElementById(id);if(e)o.appendChild(box(e,'s'))})};
  var flash=function(ids){var o=ensure();ids.forEach(function(id){var e=document.getElementById(id);if(!e)return;var b=box(e,'f');o.appendChild(b);setTimeout(function(){b.remove()},1100)})};
  /* localStorageの代わり */
  var data=Object.create(null);Object.keys(INIT.ls||{}).forEach(function(k){data[k]=String(INIT.ls[k])});
  var shim={getItem:function(k){k=String(k);send({k:'ls',op:'get',key:k,line:where(3)});return k in data?data[k]:null},
    setItem:function(k,v){k=String(k);v=String(v);data[k]=v;send({k:'ls',op:'set',key:k,val:v,line:where(3)})},
    removeItem:function(k){k=String(k);delete data[k];send({k:'ls',op:'del',key:k,line:where(3)})},
    clear:function(){data=Object.create(null);send({k:'ls',op:'clear',line:where(3)})},
    key:function(i){var a=Object.keys(data);return i<a.length?a[i]:null}};
  Object.defineProperty(shim,'length',{get:function(){return Object.keys(data).length}});
  try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return shim}})}catch(e){}
  /* 書き換えを見張る（どの行が、どの部品を書き換えたか） */
  var wrote=function(el,what,line){var id=idOf(el&&el.nodeType===1?el:el&&el.parentNode);send({k:'w',id:id,what:what,line:line});if(id)flash([id])};
  var wrap=function(proto,prop){var d=Object.getOwnPropertyDescriptor(proto,prop);if(!d||!d.set)return;Object.defineProperty(proto,prop,{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){var l=where(3);d.set.call(this,v);if(!q)wrote(this,prop,l)}})};
  wrap(Node.prototype,'textContent');wrap(Element.prototype,'innerHTML');wrap(HTMLElement.prototype,'innerText');
  wrap(HTMLTextAreaElement.prototype,'value');wrap(HTMLInputElement.prototype,'value');wrap(HTMLSelectElement.prototype,'value');
  /* 処理の登録を見張る（関数の中身の文字を親へ渡し、親がソースの何行目〜何行目かを探す） */
  var W=new WeakMap(),HID=0,cap=function(o){return typeof o==='boolean'?o:!!(o&&o.capture)};
  EventTarget.prototype.addEventListener=function(type,fn,opt){
    if(typeof fn!=='function')return EA.call(this,type,fn,opt);
    var list=W.get(fn);if(!list){list=[];W.set(fn,list)}
    var c=cap(opt);for(var i=0;i<list.length;i++){if(list[i].t===this&&list[i].y===type&&list[i].c===c)return}
    var h=++HID,line=where(3),text=Function.prototype.toString.call(fn);
    var w=function(e){send({k:'run',h:h,type:String(e.type)});return fn.apply(this,arguments)};
    list.push({t:this,y:type,c:c,w:w});
    send({k:'reg',h:h,type:String(type),id:idOf(this),line:line,text:text.slice(0,6000)});
    return EA.call(this,type,w,opt);
  };
  EventTarget.prototype.removeEventListener=function(type,fn,opt){
    var list=typeof fn==='function'&&W.get(fn);
    if(list){var c=cap(opt);for(var i=0;i<list.length;i++){var r=list[i];if(r.t===this&&r.y===type&&r.c===c){list.splice(i,1);return ER.call(this,type,r.w,opt)}}}
    return ER.call(this,type,fn,opt);
  };
  /* 利用者の操作 */
  ['click','input','change'].forEach(function(t){EA.call(window,t,function(e){if(mode==='insp')return;var id=idOf(e.target);send({k:'ev',type:t,id:id});if(id)flash([id])},true)});
  /* 「調べる」の間は、部品を動かさず、押した部品を知らせるだけ（touchは止めない：止めると、指で押してもclickが起きない） */
  var stop=function(e){if(mode!=='insp')return;if(String(e.type).indexOf('touch')!==0)e.preventDefault();e.stopImmediatePropagation()};
  ['mousedown','mouseup','pointerdown','pointerup','touchstart','touchend','keydown','keypress','keyup','dblclick','contextmenu','submit','dragstart'].forEach(function(t){EA.call(window,t,stop,{capture:true,passive:false})});
  EA.call(window,'click',function(e){if(mode!=='insp')return;e.preventDefault();e.stopImmediatePropagation();var t=e.target;send({k:'pick',id:idOf(t),tag:String(t&&t.tagName||'').toLowerCase()})},{capture:true,passive:false});
  /* そのほかの変化（要素の追加・属性など）。読み込み中の変化は知らせない */
  var pend={},sch=0,live=0;
  var flush=function(){sch=0;var a=Object.keys(pend);pend={};if(a.length){send({k:'mut',ids:a.slice(0,50)});flash(a);if(selIds.length)render()}};
  var mo=new MutationObserver(function(l){if(!live)return;for(var i=0;i<l.length;i++){var t=l[i].target;var id=idOf(t.nodeType===1?t:t.parentNode);if(id)pend[id]=1}if(!sch){sch=1;Promise.resolve().then(flush)}});
  mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
  EA.call(window,'error',function(e){send({k:'err',msg:String(e.message||'error').slice(0,300),line:e.lineno|0})});
  EA.call(window,'unhandledrejection',function(e){send({k:'err',msg:'Promise: '+String(e.reason&&e.reason.message||e.reason).slice(0,300),line:0})});
  EA.call(window,'resize',function(){if(selIds.length)render()});
  EA.call(window,'scroll',function(){if(selIds.length)render()},true);
  EA.call(window,'load',function(){live=1;var a=[].slice.call(document.querySelectorAll('[id]')).map(function(e){return String(e.id)}).filter(function(i){return i.indexOf('__vp')!==0}).slice(0,200);send({k:'ready',ids:a})});
  /* 本体の設定の窓口（台帳Z-308）：appSettings.list()／get(id)／set(id,値)。返事は Promise（{ok:true,…}か{ok:false,reason}）。出力したHTMLには無いので、使う前に typeof appSettings で確かめる */
  var rq=0,pr={};
  var ask=function(op,id,v){return new Promise(function(res){var r=++rq;pr[r]=res;send({k:'cfg',op:op,id:id,v:v,rid:r})})};
  try{Object.defineProperty(window,'appSettings',{configurable:true,value:Object.freeze({list:function(){return ask('list')},get:function(id){return ask('get',String(id))},set:function(id,v){return ask('set',String(id),v)}})})}catch(e){}
  /* 親からの指示 */
  EA.call(window,'message',function(e){if(e.source!==P)return;var d=e.data;if(!d||d.vp!==1)return;
    if(d.k==='cfgr'){var f=pr[d.rid];if(f){delete pr[d.rid];f(d.res)}return}
    if(d.k==='mode'){mode=d.m==='insp'?'insp':'run';try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}catch(x){}}
    else if(d.k==='sel'){selIds=Array.isArray(d.ids)?d.ids.map(String).slice(0,50):[];render()}
  });
}

/* ---- 枠へ入れる文書を作る：先頭（<head>の直後）に、通信を止める印（CSP）と差し替え窓口を足す。行数は変えない ---- */
function vplSnap(){
  const o={};
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf(VPL.LSS)===0&&Object.keys(o).length<VPL.MAXKEYS)o[k.slice(VPL.LSS.length)]=localStorage.getItem(k)}}catch(_){}
  return o;
}
function vplAcc(){
  let c='';try{c=getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()}catch(_){}
  return /^(#[0-9a-f]{3,8}|rgb\([\d\s,.%]+\))$/i.test(c)?c:'#2563eb';
}
function vplInject(src){
  const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; base-uri \'none\'; form-action \'none\'">';
  const init=JSON.stringify({ls:vplSnap(),acc:vplAcc()}).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const shim='<script>('+vplShim.toString().replace(/\n\s*/g,' ')+')('+init+')<\/script>';
  const add=csp+shim;
  const m=/<head(\s[^>]*)?>/i.exec(src)||/<html(\s[^>]*)?>/i.exec(src);
  if(m){const e=m.index+m[0].length;return src.slice(0,e)+add+src.slice(e)}
  const d=/^\s*<!doctype[^>]*>/i.exec(src);
  if(d)return src.slice(0,d[0].length)+add+src.slice(d[0].length);
  return add+src;
}

/* ---- ソースの文字を読んで、どの行が、どの部品（id）を使っているかを決める ---- */
function vplAnalyze(src){
  const lines=src.split('\n'),ids=[],def=new Map(),tag=new Map(),alias=new Map();
  lines.forEach((t,i)=>{
    for(const m of t.matchAll(/\bid\s*=\s*(["'])([A-Za-z_][\w:.-]{0,63})\1/g)){const id=m[2];if(!def.has(id)){def.set(id,i);ids.push(id)}}
    for(const m of t.matchAll(/<([A-Za-z][\w-]*)\b[^<>]*?\bid\s*=\s*(["'])([A-Za-z_][\w:.-]{0,63})\2/g))if(!tag.has(m[3]))tag.set(m[3],m[1].toLowerCase());
  });
  lines.forEach(t=>{
    for(const m of t.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:document\s*\.\s*)?(?:getElementById|querySelector|\$)\(\s*(["'`])#?([A-Za-z_][\w:.-]*)\2\s*\)/g))if(def.has(m[3])&&!alias.has(m[1]))alias.set(m[1],m[3]);
  });
  const idRe=ids.map(id=>[id,new RegExp('(["\'`]'+vplEsc(id)+'["\'`])|(#'+vplEsc(id)+'(?![\\w-]))')]);
  const alRe=[...alias].map(([a,id])=>[id,new RegExp('(^|[^\\w$.])'+vplEsc(a)+'(?![\\w$])')]);
  const refs=lines.map(t=>{const s=new Set();for(const[id,re]of idRe)if(re.test(t))s.add(id);for(const[id,re]of alRe)if(re.test(t))s.add(id);return[...s]});
  const by=new Map();refs.forEach((a,i)=>a.forEach(id=>{if(!by.has(id))by.set(id,[]);by.get(id).push(i)}));
  return{lines,ids,def,tag,alias,refs,by};
}

/* ---- 読み込み・実行（枠を作り直す） ---- */
function vplLoadSrc(){
  const raw=vplLs.get(VPL.LS);let s=null;
  if(raw!=null&&raw!==''){
    if(/^\s*</.test(raw)&&raw.length<=VPL.MAXSRC)s=raw.replace(/\r\n?/g,'\n');
    else vplLs.set(VPL.LSB,raw);   /* 読めない中身は、消さずに別のキーへ残す */
  }
  VPL.src=s||VP_SAMPLE;
}
function vplRun(){
  VPL.an=vplAnalyze(VPL.src);VPL.H={};VPL.ready=false;VPL.B=null;VPL.cfgOk=null;   /* 設定を変える許可は、動かし直すたびに聞き直す（台帳Z-308） */
  const box=vplQ('#vpView');box.innerHTML='';
  const f=document.createElement('iframe');
  f.setAttribute('sandbox','allow-scripts');   /* 同じ出所にしない（本体に触れさせない） */
  f.id='vpFrame';f.className='vpframe';f.title='ビューワー（動いている画面）';
  f.srcdoc=vplInject(VPL.src);
  VPL.frame=f;box.appendChild(f);
}
function vplSend(m){try{if(VPL.frame&&VPL.frame.contentWindow)VPL.frame.contentWindow.postMessage(Object.assign({vp:1},m),'*')}catch(_){}}

/* ---- ソースの行 ---- */
/* 編集に入っても、読む表示と同じ見た目のまま（台帳Z-294）：行番号の列・字・行の高さ・欄の高さ・スクロール位置を変えない。
   読む表示（.vpl）と同じ字・行の高さの「行番号の列＋入力欄」を、同じ欄（#vpScript）の中へ置く。入力欄は中身の大きさに合わせて伸ばし（縦＝行数×行の高さ、
   横＝長い行の幅）、スクロールは欄が受け持つ（読む表示と同じ）。ID（#vpEditTa）と、書き換える・反映・やめるの動きは今までどおり。 */
function vplEditFit(ta,g){
  const L=ta.value.split('\n'),n=L.length,cs=getComputedStyle(ta),lh=parseFloat(cs.lineHeight)||20;
  if(g.dataset.n!==String(n)){g.dataset.n=String(n);let s='1';for(let i=2;i<=n;i++)s+='\n'+i;g.textContent=s}
  ta.style.height=Math.ceil(n*lh)+'px';
  const c=vplEditFit.c||(vplEditFit.c=document.createElement('canvas').getContext('2d'));c.font=cs.fontSize+' '+cs.fontFamily;
  let best=[];for(let i=0;i<n;i++){const k=L[i].length;if(best.length<6||k>best[best.length-1][0]){best.push([k,i]);best.sort((a,b)=>b[0]-a[0]);if(best.length>6)best.pop()}}
  let w=0;for(const[,i]of best)w=Math.max(w,c.measureText(L[i].replace(/\t/g,'        ')).width);
  ta.style.width=(Math.ceil(w)+28)+'px';   /* 長い行の幅＋余白（全角と半角で幅が違うので、文字数でなく、同じ字で測る） */
  ta.scrollTop=0;ta.scrollLeft=0;   /* 入力欄の中では動かさない（欄の外側が動く） */
  return{L,lh,c}
}
/* 点滅するカーソルが、欄の見える範囲に入るようにする（欄が受け持つスクロール。入力欄は伸びているので、ブラウザは中で動かさない） */
function vplEditReveal(sc,ta,fit){
  const v=ta.value,p=ta.selectionStart,li=v.slice(0,p).split('\n').length-1,f=fit||vplEditFit(ta,ta.previousSibling),lh=f.lh;
  const y=4+li*lh;if(y<sc.scrollTop)sc.scrollTop=Math.max(0,y-lh);else if(y+lh>sc.scrollTop+sc.clientHeight)sc.scrollTop=y+lh-sc.clientHeight+4;
  const ls=v.lastIndexOf('\n',p-1)+1,x=ta.offsetLeft+f.c.measureText(v.slice(ls,p).replace(/\t/g,'        ')).width;
  if(x<sc.scrollLeft)sc.scrollLeft=Math.max(0,x-40);else if(x+16>sc.scrollLeft+sc.clientWidth)sc.scrollLeft=x+16-sc.clientWidth}
function vplCode(keep){
  const sc=vplQ('#vpScript'),top=sc.scrollTop,left=sc.scrollLeft;
  vplQ('#vpEdit').hidden=VPL.editing;vplQ('#vpApply').hidden=!VPL.editing;vplQ('#vpCancel').hidden=!VPL.editing;
  sc.classList.toggle('ved',!!VPL.editing);
  if(VPL.editing){
    const w=vplMk('div','vped'),g=vplMk('div','vpgut'),ta=vplMk('textarea','vpedit');
    g.setAttribute('aria-hidden','true');
    ta.id='vpEditTa';ta.value=VPL.src;ta.spellcheck=false;ta.wrap='off';ta.setAttribute('aria-label','ソースコード（HTML・CSS・JavaScript）を書き換える');
    ta.setAttribute('autocapitalize','off');ta.setAttribute('autocorrect','off');ta.setAttribute('autocomplete','off');
    w.append(g,ta);sc.replaceChildren(w);   /* いったん空にしない（欄の高さが縮んで、画面が動くのを防ぐ） */
    vplEditFit(ta,g);
    ta.addEventListener('input',()=>{vplEditReveal(sc,ta,vplEditFit(ta,g))});
    ta.addEventListener('keyup',e=>{if(e.key.indexOf('Arrow')===0||e.key==='Home'||e.key==='End'||e.key==='PageUp'||e.key==='PageDown')vplEditReveal(sc,ta)});
    sc.scrollTop=top;sc.scrollLeft=left;
    return;
  }
  const fr=document.createDocumentFragment();
  VPL.an.lines.forEach((t,i)=>{
    const d=vplMk('div','vpl');d.append(vplMk('span','vpn',String(i+1)),vplMk('span','vpt',t));
    d.dataset.n=String(i);d.dataset.ids=VPL.an.refs[i].join(' ');d.tabIndex=0;d.setAttribute('role','button');
    fr.appendChild(d);
  });
  sc.replaceChildren(fr);
  if(keep){sc.scrollTop=top;sc.scrollLeft=left}
}
/* 「✎ 編集」：いま見ている所（選んだ行があればその行、なければ見えている先頭の行）にカーソルを置いて、そのまま書ける状態にする（見た目・位置は変えない） */
function vplEditStart(){
  const sc=vplQ('#vpScript'),top=sc.scrollTop,left=sc.scrollLeft,l0=sc.querySelector('.vpl'),lh=(l0&&parseFloat(getComputedStyle(l0).lineHeight))||20;
  const li=VPL.selLine!=null?VPL.selLine:Math.max(0,Math.ceil((top-4)/lh));
  VPL.editing=true;vplMsg('');vplCode(true);
  const ta=vplQ('#vpEditTa');if(!ta)return;
  const L=ta.value.split('\n');let pos=0;for(let i=0;i<Math.min(li,L.length-1);i++)pos+=L[i].length+1;
  try{ta.focus({preventScroll:true});ta.setSelectionRange(pos,pos)}catch(_){}
  sc.scrollTop=top;sc.scrollLeft=left;
}
function vplLineEls(){const sc=vplQ('#vpScript');return sc?[...sc.querySelectorAll('.vpl')]:[]}
function vplFl(el,cls){if(!el)return;cls=cls||'vpfl';el.classList.remove('vpfl','vpng');void el.offsetWidth;el.classList.add(cls);clearTimeout(el._vt);el._vt=setTimeout(()=>el.classList.remove('vpfl','vpng'),1000)}
function vplFlashLines(idx,cls){const els=vplLineEls();if(!els.length)return;for(const i of idx)if(i>=0&&i<els.length)vplFl(els[i],cls)}
const vplLn=n=>{n=Math.floor(+n)||0;return n>=1&&n<=VPL.an.lines.length?n-1:-1};   /* 枠が言う行番号（1から）→ 行の位置（0から）。範囲外は-1 */

/* ---- 選ぶ・対応を光らせる ---- */
function vplSync(scroll){
  const els=vplLineEls(),an=VPL.an;els.forEach(l=>l.classList.remove('sel','hl'));
  let ids=[],first=null;
  if(VPL.selId){
    ids=[VPL.selId];const used=an.by.get(VPL.selId)||[];
    used.forEach(i=>{if(els[i]){els[i].classList.add('hl');if(first==null)first=els[i]}});
    const d=an.def.get(VPL.selId);if(d!=null&&els[d]){els[d].classList.add('sel');first=els[d]}
  }else if(VPL.selLine!=null){
    const i=VPL.selLine;if(els[i]){els[i].classList.add('sel');ids=an.refs[i]}
  }
  vplSend({k:'sel',ids});
  if(scroll&&first)first.scrollIntoView({block:'nearest'});
  vplInfo();
}
function vplSelId(id){VPL.selLine=null;VPL.selId=(!id||VPL.selId===id)?null:id;vplSync(true)}
function vplSelLine(n){VPL.selId=null;VPL.selLine=VPL.selLine===n?null:n;vplSync(false)}
function vplInfo(){
  const el=vplQ('#vpInfo');if(!el)return;const an=VPL.an;let t='';
  if(VPL.selId){
    const id=VPL.selId,used=(an.by.get(id)||[]).map(i=>i+1),d=an.def.get(id);
    t='選んだ部品：#'+id+(an.tag.get(id)?'（'+an.tag.get(id)+'）':'')+'\n'
      +(d!=null?'HTMLに書かれた行：'+(d+1)+'行目\nこの部品が出てくる行：'+used.join('、')+'（'+used.length+'行）':'この部品の id は、ソースに書かれていません（スクリプトが後から作った部品かもしれません）。');
  }else if(VPL.selLine!=null){
    const i=VPL.selLine,ids=an.refs[i];
    t='選んだ行：'+(i+1)+'行目\n'+(ids.length?'この行が使う部品：'+ids.map(x=>'#'+x).join('、'):'この行は、部品の id を使っていません。');
  }else t=VPL.mode==='insp'?'ビューワーの部品を押すと、その部品が出てくるソースの行が光ります。ソースの行を押すと、その行が使う部品に枠が出ます。':'「🔍 調べる」にすると、部品を押して選べます。ソースの行を押すと、その行が使う部品に枠が出ます。';
  el.textContent=t;
}
function vplMsg(t,bad){const m=vplQ('#vpMsg');if(!m)return;m.textContent=t||'';m.hidden=!t;m.style.color=bad?'#c0392b':''}
function vplMode(m){
  VPL.mode=m;vplQ('#vpView').classList.toggle('insp',m==='insp');vplSend({k:'mode',m});
  for(const[id,v]of[['#vpRun','run'],['#vpInsp','insp']]){const b=vplQ(id);b.classList.toggle('on',m===v);b.setAttribute('aria-pressed',m===v)}
  vplInfo();
}

/* ---- 枠からの知らせ（枠の中のコードは信用しない：型・長さ・範囲を確かめてから使う） ---- */
function vplLocate(text){
  if(typeof text!=='string'||text.length<6)return null;
  const i=VPL.src.indexOf(text);if(i<0)return null;
  const a=VPL.src.slice(0,i).split('\n').length-1;return[a,a+text.split('\n').length-1];
}
function vplBatch(){
  if(!VPL.B)VPL.B={ev:null,start:false,runs:[],w:new Map(),ls:[],mut:new Set(),err:null};
  clearTimeout(VPL.bt);VPL.bt=setTimeout(vplBatchEnd,90);return VPL.B;
}
function vplBatchEnd(){
  const B=VPL.B;VPL.B=null;if(!B)return;
  const nm=id=>id?'#'+id:'（id の無い所）';
  const evT=B.start?'画面を読み込んだ（スクリプトを上から実行した）':B.ev?(B.ev.type==='click'?nm(B.ev.id)+'を押した':B.ev.type==='input'?nm(B.ev.id)+'に入力した':nm(B.ev.id)+'が変わった'):'スクリプトが動いた';
  const parts=[];
  if(B.runs.length)parts.push('動いた処理：'+B.runs.map(r=>r.type+'（'+(r.r?vplRange(r.r[0],r.r[1]):'場所不明')+'）').join('、'));
  else if(B.ev)parts.push('動いた処理：なし（この部品に付けた処理はありません）');
  if(B.w.size)parts.push('書き換えた部品：'+[...B.w.values()].map(w=>nm(w.id)+'の'+w.what+(w.line>=0?'（'+(w.line+1)+'行目）':'')).join('、'));
  const wid=new Set([...B.w.values()].map(w=>w.id));const mo=[...B.mut].filter(i=>!wid.has(i));
  if(mo.length)parts.push('ほかに変わった部品：'+mo.map(i=>'#'+i).join('、'));
  if(B.ls.length)parts.push('端末への保存：'+B.ls.map(l=>'「'+l.key+'」を'+(l.op==='get'?'読んだ':l.op==='set'?'書いた':'消した')+(l.line>=0?'（'+(l.line+1)+'行目）':'')).join('、'));
  if(B.err)parts.push('誤り：'+B.err);
  vplLogAdd(evT+(parts.length?' → '+parts.join('／'):''));
}
function vplLogAdd(t){
  VPL.log.unshift(t);if(VPL.log.length>10)VPL.log.length=10;
  const box=vplQ('#vpLog');if(!box)return;box.innerHTML='';box.appendChild(vplMk('b','',VPL.log.length?'実行の記録（新しい順）':''));
  for(const s of VPL.log)box.appendChild(vplMk('div','',s));
}
function vplOnMsg(e){
  if(!VPL.frame||!VPL.an||e.source!==VPL.frame.contentWindow)return;
  const m=e.data;if(!m||m.vp!==1||typeof m.k!=='string')return;
  const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
  switch(m.k){
    case'ready':{VPL.ready=true;vplSend({k:'mode',m:VPL.mode});vplSync(false);vplBatch().start=true;break}
    case'reg':{
      const h=Math.floor(+m.h);if(!(h>0&&h<=5000)||Object.keys(VPL.H).length>=500)break;
      VPL.H[h]={type:str(m.type,40),id:str(m.id,64),line:vplLn(m.line),r:vplLocate(m.text)};break}
    case'run':{
      const H=VPL.H[Math.floor(+m.h)];if(!H)break;const B=vplBatch();B.runs.push({type:H.type,r:H.r});
      if(H.r){const idx=[];for(let i=H.r[0];i<=H.r[1];i++)idx.push(i);vplFlashLines(idx)}
      else if(H.line>=0)vplFlashLines([H.line]);
      break}
    case'w':{
      const line=vplLn(m.line),id=str(m.id,64),B=vplBatch();
      if(B.w.size<60)B.w.set(id+'|'+str(m.what,20)+'|'+line,{id,what:str(m.what,20),line});
      if(line>=0)vplFlashLines([line]);
      if(id&&VPL.an.def.has(id))vplFlashLines([VPL.an.def.get(id)]);
      break}
    case'ls':{
      const op=m.op==='get'||m.op==='set'||m.op==='del'||m.op==='clear'?m.op:'',key=str(m.key,64),line=vplLn(m.line),B=vplBatch();
      if(!op)break;
      if(op==='set'){
        const val=str(m.val,VPL.MAXVAL+1);
        if(val.length>VPL.MAXVAL)vplMsg('保存できません：1つの値が長すぎます（'+VPL.MAXVAL+'字まで）。（ビジュアルプログラミングの「⚙ 本体の設定」の「上限」で変えられます）',1);
        else if(vplSnapKeys(key)>=VPL.MAXKEYS)vplMsg('保存できません：保存先の数が多すぎます（'+VPL.MAXKEYS+'個まで）。（ビジュアルプログラミングの「⚙ 本体の設定」の「上限」で変えられます）',1);
        else if(!vplLs.set(VPL.LSS+key,val))vplMsg('この端末では覚えられないので、画面を閉じると保存した文字は消えます。',1);
      }else if(op==='del')vplLs.del(VPL.LSS+key);
      else if(op==='clear'){try{for(const k of Object.keys(localStorage))if(k.indexOf(VPL.LSS)===0)localStorage.removeItem(k)}catch(_){}}
      if(B.ls.length<30)B.ls.push({op,key,line});
      if(line>=0)vplFlashLines([line]);
      break}
    case'ev':{const B=vplBatch();B.ev={type:str(m.type,12),id:str(m.id,64)};break}
    case'mut':{
      const B=vplBatch();(Array.isArray(m.ids)?m.ids:[]).slice(0,50).forEach(i=>{i=str(i,64);if(i){B.mut.add(i);if(VPL.an.def.has(i))vplFlashLines([VPL.an.def.get(i)])}});break}
    case'pick':{
      if(VPL.mode!=='insp')break;const id=str(m.id,64);
      if(id)vplSelId(id);
      else{VPL.selId=null;VPL.selLine=null;vplSync(false);vplQ('#vpInfo').textContent='この部品には id が付いていないので、ソースの行と結べません'+(str(m.tag,20)?'（'+str(m.tag,20)+'）':'')+'。'}
      break}
    case'cfg':{vplCfgReq(m);break}   /* 本体の設定の窓口（台帳Z-308）。読むのは自由、変えるのは、動かすたびに初回だけ許可を聞く */
    case'err':{
      const line=vplLn(m.line),msg=str(m.msg,300);
      vplMsg('実行中の誤り'+(line>=0?'（'+(line+1)+'行目）':'')+'：'+msg,1);
      if(line>=0)vplFlashLines([line],'vpng');
      vplBatch().err=msg+(line>=0?'（'+(line+1)+'行目）':'');break}
  }
}
function vplCfgReq(m){
  const rid=Math.floor(+m.rid),reply=res=>vplSend({k:'cfgr',rid,res});
  if(!(rid>0))return;
  if(typeof SETAPI==='undefined'){reply({ok:false,reason:'設定の窓口が使えません'});return}
  const op=m.op,id=typeof m.id==='string'?m.id.slice(0,64):'';
  if(op==='list'){reply({ok:true,items:SETAPI.list()});return}
  if(op==='get'){reply(SETAPI.get(id));return}
  if(op!=='set'){reply({ok:false,reason:'知らない操作です'});return}
  if(typeof m.v!=='number'&&typeof m.v!=='string'){reply({ok:false,reason:'値は、数か文字で渡してください'});return}
  const it=SETAPI.item(id);
  if(!it){reply({ok:false,reason:'知らない設定です：'+id});return}
  if(VPL.cfgOk==null)VPL.cfgOk=confirm('このページが、本体の設定（上限・見た目・動画の重さ）を変えようとしています。許可しますか？\n\n許可すると、このページを動かしている間、設定を変えられます。変わった設定は端末に覚えられ、背景・出力タブの「⚙ 動作」などで元に戻せます。（読むだけなら、確認はありません）');
  if(!VPL.cfgOk){reply({ok:false,reason:'このページには、設定を変えることを許可していません'});return}
  const r=SETAPI.set(id,m.v);reply(r);
  if(r.ok&&r.before!==r.value)vplLogAdd('本体の設定「'+it.label+'」を、このページが '+r.before+' → '+r.value+' に変えた');
}
function vplSnapKeys(key){let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.indexOf(VPL.LSS)===0&&k!==VPL.LSS+key)n++}}catch(_){}return n}
addEventListener('message',vplOnMsg);

/* ---- 編集・反映・見本に戻す ---- */
/* ソースを差し替えて、動き直す（反映・始め方・HTMLの読み込みで共通）。keep＝端末に覚える（見本の「テキストエディタ」だけ覚えない＝見本が更新されたら追従する）。覚えられたかを返す */
function vplSetSource(s,keep){
  VPL.src=s;const saved=keep?vplLs.set(VPL.LS,s):(vplLs.del(VPL.LS),true);
  VPL.editing=false;VPL.selId=null;VPL.selLine=null;
  vplRun();vplCode();vplSync(false);
  return saved;
}
function vplApply(){
  const ta=vplQ('#vpEditTa');if(!ta)return;
  const s=ta.value.replace(/\r\n?/g,'\n');
  if(!s.trim()){vplMsg('反映できません：中身が空です。',1);return}
  if(s.length>VPL.MAXSRC){vplMsg('反映できません：長すぎます（'+VPL.MAXSRC+'字まで）。（ビジュアルプログラミングの「⚙ 本体の設定」の「上限」で変えられます）',1);return}
  const sc=vplQ('#vpScript'),st=sc.scrollTop,sl=sc.scrollLeft;   /* 反映しても、いま見ている所から動かさない */
  const saved=vplSetSource(s,true);sc.scrollTop=st;sc.scrollLeft=sl;
  vplMsg('反映しました。動き直しています。'+(saved?'':'（この端末では覚えられないので、画面を閉じると元に戻ります）'),saved?0:1);
  vplLogAdd('ソースを書き換えて、動き直した');
}
function vplReset(){
  if(!confirm('見本のソースに戻します。書き換えたソースと、端末に保存した文字は消えます。'))return;
  vplLs.del(VPL.LS);
  try{for(const k of Object.keys(localStorage))if(k.indexOf(VPL.LSS)===0)localStorage.removeItem(k)}catch(_){}
  VPL.src=VP_SAMPLE;VPL.name='';VPL.editing=false;VPL.selId=null;VPL.selLine=null;VPL.log=[];
  vplRun();vplCode();vplSync(false);vplQ('#vpLog').innerHTML='';vplMsg('見本に戻しました。',0);
}

/* ---- 始め方（テキストエディタ／お絵かき／ファイルを読み込む）・HTMLの読み込みと出力（台帳Z-248）----
   ・読み込んだHTMLも、見本と同じ道（vplSetSource→vplRun）で動く＝ビューワーとソースの連動はそのまま使える（部品はidのある要素。idが無い所は連動しない）。
   ・隔離した枠なので、外への通信（CDNなど）はCSPで止まる。読み込む時に、外を指す記述があれば知らせる。
   ・出力は、いま動いているソース（VPL.src）そのまま（差し替え窓口vplShimは入らない。単独で開ける本物のHTML）。 */
function vplClearStored(){try{for(const k of Object.keys(localStorage))if(k.indexOf(VPL.LSS)===0)localStorage.removeItem(k)}catch(_){}}
/* いまのソースが見本のままでなく、または、枠の中で保存した文字がある時は、差し替える前に確かめる */
function vplCustom(){return (VPL.src!==VP_SAMPLE&&VPL.src!==VP_PAINT)||vplSnapKeys('')>0}
function vplStart(kind){
  const s=kind==='paint'?VP_PAINT:VP_SAMPLE,nm=kind==='paint'?'お絵かき':'テキストエディタ';
  if(VPL.src===s&&vplSnapKeys('')===0){vplMsg('いま、'+nm+'の見本です。',0);return}
  if(vplCustom()&&!confirm('いまのソースと、端末に保存した文字は消えます。'+nm+'の見本に切り替えますか？'))return;
  vplClearStored();VPL.name='';
  const saved=vplSetSource(s,kind==='paint');
  vplMsg(nm+'の見本にしました。'+(saved?'':'（この端末では覚えられないので、画面を閉じると元に戻ります）'),saved?0:1);
  vplLogAdd(nm+'の見本に切り替えた');
}
async function vplImportFile(f,more){
  if(!f)return;
  if(!CONSOLE.isOpen()||CONSOLE.cur!=='vp')modeSet('cons2');   /* ビジュアルプログラミングを開く（まだ開いていなければ、ここで作る） */
  const bad=t=>{vplMsg(t,1);note(t)};
  if(f.size>VPL.MAXSRC*4){bad('読み込めません：ファイルが大きすぎます（'+Math.round(f.size/1024)+'KB）。ソースは'+VPL.MAXSRC+'字までです。（ビジュアルプログラミングの「⚙ 本体の設定」の「上限」で変えられます）');return}
  let s;try{s=memoDecode(new Uint8Array(await f.arrayBuffer()))}catch(_){bad('読み込めません：ファイルを読み取れませんでした。');return}
  if(!/<\s*(!doctype|html|head|body|script|style|canvas|svg|div|p|h[1-6]|button|input|textarea|form|table|ul|ol|a|img|span|section|main)\b/i.test(s.slice(0,20000))){bad('読み込めません：HTMLファイルではないようです。');return}
  if(s.length>VPL.MAXSRC){bad('読み込めません：ソースが長すぎます（'+s.length+'字。'+VPL.MAXSRC+'字まで）。（ビジュアルプログラミングの「⚙ 本体の設定」の「上限」で変えられます）');return}
  if(vplCustom()&&!confirm('いまのソースと、端末に保存した文字は消えます。「'+(f.name||'HTML')+'」を読み込みますか？'))return;
  vplClearStored();VPL.name=(f.name||'').slice(0,60);
  const saved=vplSetSource(s,true);
  const ext=/\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i.test(s)||/\bimport\s*[^;]*\bfrom\s*["']https?:/i.test(s);
  vplMsg('「'+(VPL.name||'HTML')+'」を読み込みました（'+VPL.an.lines.length+'行）。'+(ext?'外のサイトを指す記述があります。安全のため外への通信は止めているので、その部分は動きません。':'')+(saved?'':'（この端末では覚えられないので、画面を閉じると元に戻ります）'),(ext||!saved)?1:0);
  vplLogAdd('HTMLファイル「'+(VPL.name||'HTML')+'」を読み込んだ');
  if(more>0)note('HTMLは1つずつ読み込みます（ほか'+more+'個は読み込んでいません）');
}
function vplExport(){
  const ta=vplQ('#vpEditTa'),pending=!!(VPL.editing&&ta&&ta.value.replace(/\r\n?/g,'\n')!==VPL.src);
  const base=(VPL.name||'visual-programming').replace(/\.x?html?$/i,'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim().slice(0,40)||'visual-programming';
  memoDownload(new Blob([VPL.src],{type:'text/html;charset=utf-8'}),base+'.html');
  vplMsg('HTMLで出力しました（ダウンロード）。'+(pending?'反映していない書き換えは含まれていません。':''),pending?1:0);
  vplLogAdd('ソースをHTMLで出力した');
}

/* モード欄の「コンソール2（ビジュアルプログラミング）」：本体のモード表には固定の行を置かず、VPが実行時に足す（取り込んだHTMLの `2474-mode-parts.js` と同じ形）。並びは、いままでどおり（編集・コンソール1・2・3） */
if(typeof MODES!=='undefined'&&!MODES.some(m=>m.id==='cons2')){
  const e={id:'cons2',con:true,ico:'🧩',name:'コンソール2（ビジュアルプログラミング）',note:'本体の作品に触れずに試す、ビジュアルプログラミングの試作です（動く画面とソースコードが対応して見えます）。',open(){CONSOLE.open('vp')}};
  const i=MODES.findIndex(m=>m.id==='cons3');if(i>=0)MODES.splice(i,0,e);else MODES.push(e);
}
CONSOLE.reg({id:'vp',no:2,mode:'cons2',ico:'🧩',name:'ビジュアルプログラミング',
  mount(el){
    VPL.el=el;
    el.innerHTML='<div class="vpbar vpstart" role="group" aria-label="始め方"><b>始め方</b>'
      +'<button type="button" id="vpStText" aria-label="テキストエディタの見本から始める">📝 テキストエディタ</button>'
      +'<button type="button" id="vpStPaint" aria-label="お絵かきと物理の見本から始める">🎨 お絵かき</button>'
      +'<label class="file" aria-label="HTMLファイルを読み込む（この画面へ落としても読み込めます）">📂 HTMLを読み込む<input id="vpFile" type="file" accept=".html,.htm,text/html"></label>'
      +'<button type="button" id="vpSave" aria-label="いまのソースをHTMLファイルで出力する">💾 HTMLで出力</button></div>'
      +'<details class="vphelp" id="vpHelp"><summary>📖 使い方（はじめに読む）</summary><ol>'
      +'<li>上の「始め方」で、見本か、自分のHTML（📂）を開きます。左が動く画面、右がそのソースです。</li>'
      +'<li>🔍調べる：画面の部品を押すと、その部品のソースの行が光ります。行を押すと、画面の部品が光ります。</li>'
      +'<li>✎編集で書き換えて、✔反映で動き直します。↺見本に戻す、💾HTMLで出力もできます。</li>'
      +'<li>🧰機能コレクション（下）：開いているHTMLから、ひとまとまりの機能を取り出して、別のHTMLへ足せます。</li>'
      +'<li>外のサイト（CDNなど）を読み込む記述は動きません。大きなHTMLは重くなります（文字数の制限は初めは無し）。</li>'
      +'</ol><button type="button" id="vpHelpMan" aria-label="マニュアルのビジュアルプログラミングの説明を開く">📖 マニュアルを開く</button></details>'
      +'<div id="ftHost"></div>'
      +'<div class="vpgrid">'
      +'<section class="vpcol"><div class="vpbar"><b>ビューワー</b>'
      +'<span class="vpseg" role="group" aria-label="ビューワーの使い方"><button type="button" id="vpRun" class="on" aria-pressed="true" aria-label="部品を、実際に動かす">▶ 動かす</button><button type="button" id="vpInsp" aria-pressed="false" aria-label="部品を押すと、その部品が出てくるソースの行が光る（部品は動かない）">🔍 調べる</button></span>'
      +'<button type="button" id="vpReset" aria-label="見本のソースに戻す（書き換えたソースと、保存した文字は消える）">↺ 見本に戻す</button></div>'
      +'<div class="vpview" id="vpView"></div><div class="vpgrab" id="vpGrabV" role="separator" tabindex="0" aria-label="ビューワーの高さ。ドラッグで変える（矢印キーでも変えられます。ダブルクリックで元の高さ）" title="ドラッグで、ビューワーの高さを変える（ダブルクリックで元に戻す）"></div><div class="note vpinfo" id="vpInfo"></div></section>'
      +'<section class="vpcol"><div class="vpbar"><b>ソースコード</b><span class="note" style="margin:0">HTML・CSS・JavaScript（動いているものそのまま）</span>'
      +'<button type="button" id="vpEdit" aria-label="ソースコードを書き換える">✎ 編集</button><button type="button" id="vpApply" hidden aria-label="書き換えたソースコードを反映する">✔ 反映</button><button type="button" id="vpCancel" hidden aria-label="書き換えをやめる">✕ やめる</button></div>'
      +'<div class="note" id="vpMsg" style="margin:0" hidden></div><div class="vpscript vpcode" id="vpScript"></div><div class="vpgrab" id="vpGrabS" role="separator" tabindex="0" aria-label="ソースの欄の高さ。ドラッグで変える（矢印キーでも変えられます。ダブルクリックで元の高さ）" title="ドラッグで、ソースの欄の高さを変える（ダブルクリックで元に戻す）"></div><div class="vplog note" id="vpLog"></div></section></div>';
    vplLoadSrc();vplRun();vplCode();vplInfo();
    {const hp=vplQ('#vpHelp');let seen=null;try{seen=localStorage.getItem('am_vplab_help')}catch(_){}
      hp.open=seen==null&&innerWidth>=700;if(seen==null){try{localStorage.setItem('am_vplab_help','seen')}catch(_){}}   /* 初めて開く時だけ（広い画面で）開いておく。スマホは、縦の場所が貴重なので畳んだまま（見出しは残る） */
      vplQ('#vpHelpMan').onclick=()=>{if(typeof manOpen==='function')manOpen('vp')}}
    vplQ('#vpStText').onclick=()=>vplStart('text');vplQ('#vpStPaint').onclick=()=>vplStart('paint');vplQ('#vpSave').onclick=vplExport;
    vplQ('#vpFile').onchange=e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(f)vplImportFile(f)};
    vplQ('#vpRun').onclick=()=>vplMode('run');vplQ('#vpInsp').onclick=()=>vplMode('insp');vplQ('#vpReset').onclick=vplReset;
    vplQ('#vpEdit').onclick=vplEditStart;
    vplQ('#vpCancel').onclick=()=>{VPL.editing=false;vplMsg('');vplCode(true);vplSync(false)};
    vplQ('#vpApply').onclick=vplApply;
    /* ソース：行を押す（キーボードのEnter・スペースも） */
    const sc=vplQ('#vpScript');
    sc.addEventListener('click',e=>{const d=e.target.closest('.vpl');if(d)vplSelLine(+d.dataset.n)});
    sc.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList&&e.target.classList.contains('vpl')){e.preventDefault();vplSelLine(+e.target.dataset.n)}});
    paneGrab(vplQ('#vpGrabV'),{host:el,name:'--vpfh',key:'vpfh',measure:()=>vplQ('#vpFrame')?vplQ('#vpFrame').offsetHeight:340,min:120});
    paneGrab(vplQ('#vpGrabS'),{host:el,name:'--vpsh',key:'vpsh',measure:()=>vplQ('#vpScript').offsetHeight,min:100});
    if(typeof vpCfgMount==='function')vpCfgMount(vplQ('#ftHost'));   /* 本体の設定の窓口（台帳Z-308）：畳んだ枠を1つ足す（上の列は変えない） */
    if(typeof ftMount==='function')ftMount(vplQ('#ftHost'));   /* 機能コレクション（台帳Z-288）：上の列は変えず、畳んだ枠を1つ足す */
    armTips(el);
  }
});
/* ===== ビジュアルプログラミング・機能コレクションのマニュアル（VP側。本体のマニュアルの表 MANPAGES へ足す）=====
   本体のマニュアル（2467-manual.js）は、ページを表MANPAGESに足すだけで増える作り。ここは、そこへ足す2ページ（vp・feat）。 */
if(typeof MANPAGES!=='undefined')MANPAGES.push(
  {id:'vp',title:'ビジュアルプログラミング（使い方）',
   html:()=>
`<p>コンソール2の「ビジュアルプログラミング」は、<b>HTML・CSS・JavaScriptそのもの</b>を、動かしながら読んで、書き換えられる場所です。左に動く画面（ビューワー）、右にソースコードが出ます。画面の部品とソースの行が結びついているので、「この部品はどの行か」がすぐ分かります。<b>本体の作品・元に戻す・保存には一切触れません</b>（別の枠で動きます）。</p>
<h4>はじめ方（上の3つのどれか）</h4>
<ul>
<li><b>📝 テキストエディタ／🎨 お絵かき</b>：小さな見本から始めます（見本のHTMLです。本体のお絵かきそのものではありません）。</li>
<li><b>📂 HTMLを読み込む</b>：自分のHTMLファイルを選ぶか、画面へ落とします。<b>文字数の制限はありません</b>（本体そのもののような100万字超のHTMLも読み込めます。大きいほど、開くのに数秒かかります）。読み込んだものは、この端末に覚えます（別のページに切り替えるまで）。</li>
</ul>
<h4>見る</h4>
<ul>
<li><b>▶ 動かす</b>：画面を実際に動かします。<b>🔍 調べる</b>：画面の部品を押すと、その部品が出てくるソースの行が光ります（部品は動きません）。ソースの行を押すと、画面の部品が光ります。</li>
<li>動いた処理・書き換わった行・誤りの行番号は、ログに出ます。</li>
</ul>
<h4>書き換える</h4>
<ul>
<li><b>✎ 編集</b>を押すと、同じ場所・同じ行番号のまま、そのまま打ち込めます。<b>✔ 反映</b>で、新しいソースで動き直します。<b>✕ やめる</b>で、書き換えを捨てます。</li>
<li><b>↺ 見本に戻す</b>：見本のソースに戻ります（書き換えたものと、画面が保存した文字は消えます。押す前に確かめます）。</li>
<li>反映できない時（空・文法の誤り・上限を入れている場合の長さ）は、理由がソースの上に出ます。</li>
</ul>
<h4>出す</h4>
<ul><li><b>💾 HTMLで出力</b>：いま動いているソースそのままを、1つのHTMLファイルとして保存します（反映していない書き換えは含まれません）。単独でブラウザで開けます。</li></ul>
<h4>モード一覧との行き来</h4>
<ul>
<li>右の縁から出す<b>モード一覧</b>の「📥 HTMLを足す」で、拾ってきた・自分で作ったHTMLを、そのまま1つのモードとして足せます（複数ファイルを一度に）。足したモードは、各項目の「💾 HTMLで出力」で、元のHTMLそのままの単品として書き出せます。</li>
<li>各項目の「🧩 ビジュアルプログラミングで開く」で、そのモードのソースを読んで書き換えられます。逆に、ビジュアルプログラミングのいまのソースは、モード一覧の「🧩 ビジュアルプログラミングのいまのソースを足す」でモードにできます。足したモードは「🗑」で外せます。</li>
<li>足したモードは、隔離した枠で動きます。本体には触れず、外へも通信しません。</li>
</ul>
<h4>できること／まだできないこと（正直に）</h4>
<ul>
<li><b>できる</b>：HTML・CSS・JavaScriptを動かしながら読む／部品とソースの行を結んで調べる／ソースを書き換えて反映する／HTMLで出力する／モード一覧との行き来／機能コレクション（取り出す・貯める・足す・派生する・外す）／本体の設定（上限・見た目・動画の重さ）を、ここから調べて変える。</li>
<li><b>まだできない</b>：処理をブロックと線で並べ替える編集／ゲームを作るための専用部品／本体のお絵かき・編集・アニメーション・物理を、最新のまま参照してこの場で直す・出力を編集する／組み込みのモードを1つずつ書き出す・合体する／外のサイト（CDN）を許す切り替え／本体の設定のうち、上限・見た目・動画の重さ以外（ペン・色調整・液体など）を、ビジュアルプログラミングから操作すること。いずれも作る予定として控えてあり、作る前に、何をどこまで渡してよいか確かめます。</li>
<li>本体（お絵かきそのもの）は、ここで読み込んでも<b>動かして試すだけ</b>で、本体の画面や保存には反映されません。</li>
</ul>
<h4>⚙ 本体の設定を、ここから調べる・変える</h4>
<ul>
<li>ビジュアルプログラミングの「⚙ 本体の設定」（畳んだ欄）を開くと、<b>上限・見た目・動画の重さ</b>の設定が一覧で出て、そのまま数や選択肢を変えられます（背景・出力タブの「⚙ 動作」と同じ設定です。端末に覚えられます）。範囲外・数でない値は変わらず、理由が出ます。目安を超える上限や「0＝制限なし」にする時は、確認が出ます（やめると変わりません）。</li>
<li><b>ビジュアルプログラミングの文字数・保存する値・保存先の数</b>：制限はありません（初めは0＝制限なし）。大きなHTML（本体そのものなど）も読み込めますが、大きいほど開くのに時間がかかります。数を入れると、超えた時に止めて、理由を知らせます。この3つの数は、この「⚙ 本体の設定」の「上限」だけにあります。</li>
<li>ビューワーとソース欄の高さは、境目の帯をつかんで上下に変えられます。</li>
<li>画面の中で動かしているページからは、<code>appSettings.list()</code>（一覧）・<code>appSettings.get("limit.cv")</code>（いまの値）・<code>appSettings.set("limit.cv", 6000)</code>（変える）で使えます。どれも結果を待つ書き方（Promise）で、<code>{ok:true,…}</code>か<code>{ok:false,reason}</code>が返ります。<b>読むのは確認なし、変えるのは、ページを動かすたびに初回だけ「許可しますか？」</b>と聞きます（許可しないと変わりません）。変えた内容は、ログに残ります。</li>
<li>💾で出力したHTMLには、<code>appSettings</code>は入りません（本体の外では動かないため）。使う前に<code>typeof appSettings</code>で確かめてください。</li>
<li>使えるのは、この一覧の設定だけです。作品・Undo・保存には触れません。</li>
</ul>
<h4>🧰 機能コレクション</h4>
<p>開いているHTMLから、ひとまとまりの機能（例：計算の部品・ペン先の処理）を取り出して貯め、別のHTMLへ足せます。くわしくは、マニュアルの「機能コレクション」を見てください（🧰を開くと、最初に手順も出ます）。</p>
<h4>注意（碌でもないことになりやすい所）</h4>
<ul>
<li><b>外のサイトを読み込む記述（CDN・外のフォント・画像のURLなど）は動きません</b>。安全のため、外への通信を止めてあります。読み込み時に知らせます。必要なファイルは、HTMLの中に埋め込んでください。</li>
<li><b>大きなHTMLは、開くのも書き換えも重くなります</b>。重い時は、必要な部分だけを別のHTMLに分けてください（🧰の取り出しが使えます）。</li>
<li>HTMLを読み込むと、それまでの書き換え・保存した文字は入れ替わります（上書きする前に確認が出ます）。必要なら先に💾で出力してください。</li>
<li>画面の中のページが覚えられる量などの制限は、<b>初めは無し</b>です。入れたい時は、⚙動作の「上限の設定」で数を入れます（0＝制限なし）。超えると、止めて理由を知らせます。</li>
<li>画面の中のページは、本体の作品・保存には触れず、外へも通信できません。「本体を直接直す」場所ではありません。触れるのは、上の「本体の設定」（上限・見た目・動画の重さ）だけで、変えるには許可が要ります。</li>
<li>スマホの指での使い心地は未確認です。</li>
</ul>
<h4>困った時</h4>
<ul>
<li><b>画面が真っ白</b>：ソースの誤りかもしれません。ログ（誤りの行番号）を見て直すか、↺見本に戻す。</li>
<li><b>「反映できません」</b>：理由が書いてあります（空・文法・上限）。</li>
<li><b>読み込めない</b>：HTMLでないファイル・壊れたファイルは読み込みません。理由が出ます。</li>
</ul>`},
  {id:'feat',title:'機能コレクション（使い方）',
   html:()=>
`<p>ビジュアルプログラミング（コンソール2）の🧰「機能コレクション」は、<b>開いているHTML（任意のWebアプリ）から、意味のあるひとまとまりの機能だけを取り出して</b>貯め、別のHTMLへ足して使い回す道具です。元のHTMLは読むだけで、変わりません。<b>取り出したものは、あなたが「保存」を押すまで、どこにも保存されません</b>（コレクションの初めは空です）。</p>
<h4>使い方（4手順）</h4>
<ul>
<li><b>① 開く</b>：📂でHTMLを読み込む（または見本を開く）→ 🧰を開く。左に、そのHTMLの画面の部品（idのある要素）と関数が並びます。</li>
<li><b>② 選ぶ</b>：取り出したい<b>部品や関数に印</b>を付けて「取り出して検査」。<b>中心になるものを1つか少数</b>選ぶのがコツです。選んだものと<b>つながるもの（その部品を動かす処理・処理が使う関数や変数・かかるCSS・保存のキー・外のライブラリ）</b>が、まとめて集まります。つながらない処理は入りません。</li>
<li><b>③ 検査を見る</b>：隔離した枠で実際に動かして確かめます。<b>✔使える</b>／<b>⚠警告</b>（動くが、確かめることがある）／<b>✖動かない</b>（保存も使用もできない。理由と直し方が出ます）。</li>
<li><b>④ 貯める・足す</b>：「コレクションに保存」→ 右のコレクションから、別のHTMLを開いたうえで「➕ いまのHTMLへ足す」。足す先のHTMLは1文字も変えず、足した部分を印のコメントで囲みます。「足したものを外す」で完全に元へ戻ります。</li>
</ul>
<h4>大きさの目安（実測）</h4>
<p>本体そのもの（100万字超）を読み込んで試したところ、<b>ペン先・切り取り・物理の計算・液体・窓の部品などは、本体のJavaScriptの0〜10%ほど</b>で取り出せ、動かしても誤りは出ませんでした。一方、<b>「元に戻す」「貼り付け」のように本体全体と本当につながっている処理は、約3割（本体の約37%）</b>になり、⚠の警告が出ます（実際につながっているため。ほかのHTMLに足すには重く、ぶつかりやすい）。<b>その場合は、中心になる関数だけを選び直す</b>と小さくなります。「取り出した量」と「処理 N／元の M個」で、大きさが分かります。</p>
<h4>表示の意味と、困った時の直し方</h4>
<ul>
<li><b>外枠だけ入れた</b>：選んだ処理が探している別の要素（共有のキャンバスなど）は、<b>枠だけ</b>入れます（中身・ほかの処理は入れません）。足した先でその要素そのものを使わせたい時は、その要素を選んで取り出し直す。</li>
<li><b>元のJavaScriptの大半／約N%を含む</b>：機能として分かれていない／本体と深くつながっています。計算だけの関数など、中心になるものだけ選び直す。</li>
<li><b>外で定義されているかもしれない関数</b>：取り出した中にも、元にも宣言が見つからない関数です。本当に必要ならその関数も選び直す。ブラウザに最初からある関数なら、気にしなくて大丈夫。</li>
<li><b>外のライブラリが要る</b>：通信を止めた枠では確かめられません。足した先でも、同じライブラリを読み込んでください。</li>
<li><b>外へ通信する・ほかを書き換えるかもしれない呼び出し</b>：意図した動きか確かめてから足してください。</li>
<li><b>タグ名だけで探している処理</b>：足した先の同じタグの別の要素にも効きます。「✎ 派生」で、idやclassで探すよう直すと安全です。</li>
<li><b>✖ 探している要素が無い／呼ぶ関数が無い／文法の誤り／import・export</b>：保存も使用もできません。理由に書いてあるものを選び直すか、「下書き」で保存して「✎ 派生」で直します。</li>
<li><b>足せない（ぶつかりを自動で直せない）</b>：足す先のHTMLと、同じid・関数名・保存キーなどがぶつかっています。足す側の名前を付け替えて直せない時だけ止めます（先は変えません）。</li>
</ul>
<h4>派生（直して別の版にする）</h4>
<p>「✎ 派生」で、HTML・CSS・JSを直して<b>別の版として</b>保存できます。元の機能はそのまま残ります。足した先で直しても、コレクションの元は変わりません。</p>
<h4>やらないこと・限界（正直に）</h4>
<ul>
<li>編集・アニメーション本体を、勝手にバラして機能コレクションに入れることはしません。取り出すのは、<b>あなたが選んで保存したもの</b>だけです。</li>
<li>動かさずに文字を読んで調べるので、<code>window[名前]</code>・<code>eval</code>・文字列で組み立てる名前・全体を1つの関数で包んだアプリなどは、つながりを読み切れません（多めに含めるか、警告・✖にします）。</li>
<li>外のCSS・フォント・CDNは、通信を止めた枠で動かすので確かめられません。</li>
<li>足す先は「ビジュアルプログラミングで開いているHTML」です。別のHTMLファイルへ足したい時は、📂で読み込んで、足して、💾で出力します。</li>
<li>処理の順番を図（ブロックと線）で並べ替える編集は、まだありません。</li>
<li>スマホの指での使い心地は未確認です。</li>
</ul>`}
);
/* ===== モードの部品：HTMLを取り込んで、モード一覧の1項目にする（台帳Z-283。2026-11-13）=====
   目的：他で作ったHTML・拾ってきたHTMLを、手軽にモード一覧へ足せる。足したモードは、単品のHTMLとして書き出せる。
   考え方：モード（`MODES`）は、「名前・アイコン・説明・開き方」の1行の表。取り込んだHTMLも、同じ表の1行にする（`part`印つき）。
     開き方も、既存のコンソールの道（`CONSOLE.reg`／`CONSOLE.open`）をそのまま使う＝既存のモード・コンソール1〜3は一切変えない。
     いまの組み込みのモード（編集・アニメーション／コンソール1〜3）を、同じ形で出し入れできる部品にしていくための、最初の一歩。
   ・取り込んだHTMLは、**隔離した枠**（`iframe sandbox="allow-scripts"`。`allow-same-origin`は付けない）で動く。本体の作品・Undo・保存・メモ・ビジュアルプログラミングの保存には、一切触れない。
     外への通信（CDNなど）は、ビジュアルプログラミングと同じく止める（CSP）。取り込む時に、外を指す記述があれば知らせる。
     枠の中のlocalStorageは、隔離した枠では使えないので、同じ形の物を差し込み、書かれた内容をこの端末（`am_modeparts`の項目ごとの`ls`）に覚える＝開き直しても残る（台帳Z-287。消すのは「🧹 保存内容を消す」）。sessionStorageは「その場だけ」（閉じると消える）。
   ・保存：この端末の `am_modeparts` だけ（作品・Undo・保存には入れない）。版番号`v`と、知らないキーは捨てずに書き戻す。**大きさの決め打ちの上限は置かない**（端末が覚えきれない時は、その場だけ使えるとして知らせる）。
   ・足す：モード一覧の「📥 HTMLを足す」（複数のファイルを一度に）。出す：各項目の「💾 HTMLで出力」＝取り込んだ元のHTMLそのまま（単独で開ける）。
     ビジュアルプログラミングとの行き来：各項目の「🧩 ビジュアルプログラミングで開く」／一覧の「🧩 ビジュアルプログラミングのいまのソースを足す」。
   ・開いている間だけ動く（別のモードへ移ると、枠は空にして止める。音・タイマーが裏で動き続けないように。開き直すと、最初から動く）。
   ・画面の文字（名前・メッセージ）は、必ず textContent で出す（HTMLとして解釈しない）。 */
const PART={LS:'am_modeparts',LSB:'am_modeparts_bad',V:1,v:1,list:[],x:{},msg:'',err:0};

/* ---- この端末への保存 ---- */
function partLoad(){
  let raw=null;try{raw=localStorage.getItem(PART.LS)}catch(_){return}
  if(raw==null||raw==='')return;
  let o=null;try{o=JSON.parse(raw)}catch(_){o=null}
  if(!o||typeof o!=='object'||!Array.isArray(o.parts)){try{localStorage.setItem(PART.LSB,raw)}catch(_){}return}   /* 読めない中身は、消さずに別のキーへ残す */
  PART.v=Number.isFinite(+o.v)&&+o.v>0?+o.v:1;
  for(const k of Object.keys(o))if(k!=='v'&&k!=='parts')PART.x[k]=o[k];   /* 知らないキーは捨てない */
  const seen=new Set();
  for(const q of o.parts){
    if(!q||typeof q!=='object'||typeof q.html!=='string'||!q.html.trim())continue;
    let id=typeof q.id==='string'&&/^p[a-z0-9]{4,24}$/.test(q.id)?q.id:'';
    if(!id||seen.has(id))id=partNewId();
    seen.add(id);
    const x={};for(const k of Object.keys(q))if(!['id','name','html','t','ls'].includes(k))x[k]=q[k];
    PART.list.push({id,name:partCleanName(q.name)||'HTML',html:q.html,t:+q.t||0,ls:partCleanLs(q.ls),x});
  }
}
function partSave(){
  const body=Object.assign({},PART.x,{v:PART.v,parts:PART.list.map(p=>Object.assign({},p.x,{id:p.id,name:p.name,html:p.html,t:p.t},Object.keys(p.ls||{}).length?{ls:p.ls}:{}))});
  try{localStorage.setItem(PART.LS,JSON.stringify(body));PART.err=0;return true}catch(_){PART.err=1;return false}
}
/* 枠の中のlocalStorageの内容（文字→文字だけ。個数・大きさの決め打ちの上限は置かない） */
function partCleanLs(o){const r={};if(o&&typeof o==='object'&&!Array.isArray(o))for(const k of Object.keys(o))if(typeof o[k]==='string')r[k]=o[k];return r}
function partNewId(){let id;do{id='p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}while(PART.list.some(p=>p.id===id));return id}
const partCleanName=s=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();   /* 名前に文字数の上限は置かない（台帳Z-260。書き出しのファイル名だけは、OSの都合で別に切る） */
function partTitleOf(html,file){
  let t='';
  try{t=partCleanName(new DOMParser().parseFromString(html,'text/html').title)}   /* 解析用の文書は、中のスクリプトを動かさない。&amp;なども文字に直る */
  catch(_){const m=/<title[^>]*>([\s\S]{0,200}?)<\/title>/i.exec(html);t=m?partCleanName(m[1].replace(/<[^>]*>/g,'')):''}
  return t||partCleanName(String(file||'').replace(/\.x?html?$/i,''))||'HTML';
}
const partIsHtml=s=>/<\s*(!doctype|html|head|body|script|style|canvas|svg|div|p|h[1-6]|button|input|textarea|form|table|ul|ol|a|img|span|section|main)\b/i.test(s.slice(0,20000));
const partHasExternal=s=>/\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i.test(s)||/\bimport\s*[^;]*\bfrom\s*["']https?:/i.test(s)||/@import\s+(?:url\()?["']?https?:/i.test(s);

/* ---- 枠へ入れる文書：先頭に、通信を止める印（CSP）と、その場だけの保存の差し替えを足す ---- */
function partShim(init){
  function mk(save){var d=Object.create(null);if(save&&init)for(var q in init)d[q]=String(init[q]);var tm=0;function push(){if(!save)return;clearTimeout(tm);tm=setTimeout(function(){try{var o={};for(var k in d)o[k]=d[k];parent.postMessage({partLs:1,ls:o},'*')}catch(e){}},250)}var s={getItem:function(k){k=String(k);return k in d?d[k]:null},setItem:function(k,v){d[String(k)]=String(v);push()},removeItem:function(k){delete d[String(k)];push()},clear:function(){d=Object.create(null);push()},key:function(i){var a=Object.keys(d);return i<a.length?a[i]:null}};Object.defineProperty(s,'length',{get:function(){return Object.keys(d).length}});return s};
  var a=mk(true),b=mk(false);
  try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return a}})}catch(e){};
  try{Object.defineProperty(window,'sessionStorage',{configurable:true,get:function(){return b}})}catch(e){};
}
function partDoc(src,ls){
  const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri \'none\'; form-action \'none\'">';
  const shim='<script>('+partShim.toString().replace(/\n\s*/g,' ')+')('+JSON.stringify(partCleanLs(ls)).replace(/</g,'\\u003c')+')<\/script>';
  const add=csp+shim;
  const m=/<head(\s[^>]*)?>/i.exec(src)||/<html(\s[^>]*)?>/i.exec(src);
  if(m){const e=m.index+m[0].length;return src.slice(0,e)+add+src.slice(e)}
  const d=/^\s*<!doctype[^>]*>/i.exec(src);
  if(d)return src.slice(0,d[0].length)+add+src.slice(d[0].length);
  return add+src;
}

/* ---- モード一覧・コンソールへの登録（既存の道を使う） ---- */
function partRegister(p){
  const mid='part:'+p.id,lid='part:'+p.id;
  if(!MODES.some(m=>m.id===mid))MODES.push({id:mid,part:p.id,con:true,ico:'🧱',name:p.name,
    note:'取り込んだHTMLです。隔離した枠で動き、本体の作品には触れません。別のモードへ移ると止まり、開き直すと最初から動きます。',
    open(){CONSOLE.open(lid)}});
  CONSOLE.reg({id:lid,no:'p'+p.id,mode:mid,ico:'🧱',name:p.name,title:'🧱 '+p.name,
    mount(el){
      el.classList.add('partbox');
      const f=document.createElement('iframe');
      f.setAttribute('sandbox','allow-scripts');   /* 同じ出所にしない（本体に触れさせない） */
      f.className='partframe';f.title=p.name+'（取り込んだHTML）';
      el.appendChild(f);p._f=f;
    },
    enter(){const q=PART.list.find(x=>x.id===p.id);if(q&&q._f)q._f.srcdoc=partDoc(q.html,q.ls)},
    leave(){const q=PART.list.find(x=>x.id===p.id);if(q&&q._f)q._f.srcdoc='<!doctype html><title></title>'}});   /* 空にして止める */
}
/* 枠の中のlocalStorageの書き込みを受ける（その枠からだけ。台帳Z-287）。覚えきれない時は、1回だけ知らせる */
addEventListener('message',e=>{
  const m=e.data;if(!m||m.partLs!==1||!m.ls||typeof m.ls!=='object')return;
  const q=PART.list.find(x=>x._f&&x._f.contentWindow&&x._f.contentWindow===e.source);if(!q)return;
  const ls=partCleanLs(m.ls);if(JSON.stringify(ls)===JSON.stringify(q.ls||{}))return;
  q.ls=ls;
  if(!partSave()){if(!PART.lsWarn){PART.lsWarn=1;partMsg('「'+q.name+'」の保存内容は、この端末では覚えきれないので、画面を閉じると消えます。',1)}}
});
function partFind(id){return PART.list.find(p=>p.id===id)||null}

/* ---- 足す ---- */
function partMsg(t,warn){PART.msg=t||'';const e=document.getElementById('mdpmsg');if(e){e.textContent=PART.msg;e.dataset.warn=warn?'1':'0'}if(t)try{note(t)}catch(_){}}
function partAdd(html,name){
  const s=String(html).replace(/\r\n?/g,'\n');
  const p={id:partNewId(),name:partCleanName(name)||'HTML',html:s,t:Date.now(),x:{}};
  PART.list.push(p);partRegister(p);
  return{p,saved:partSave(),ext:partHasExternal(s)};
}
async function partImportFiles(files){
  const fs=[...files||[]];let ok=0,saved=true,ext=0,last='';
  const bad=[];
  for(const f of fs){
    let s;try{s=memoDecode(new Uint8Array(await f.arrayBuffer()))}catch(_){bad.push((f.name||'ファイル')+'（読み取れません）');continue}
    if(!partIsHtml(s)){bad.push((f.name||'ファイル')+'（HTMLではないようです）');continue}
    const r=partAdd(s,partTitleOf(s,f.name));ok++;if(!r.saved)saved=false;if(r.ext)ext++;last=r.p.name;
  }
  let t='';
  if(ok)t+=(ok===1?'「'+last+'」':ok+'個のHTML')+'をモード一覧に足しました。';
  if(ext)t+='外のサイトを指す記述があるものは、安全のため外への通信を止めているので、その部分は動きません。';
  if(ok&&!saved)t+='（この端末では覚えきれないので、画面を閉じると消えます。先に💾でHTMLに出力してください）';
  if(bad.length)t+=(t?' ':'')+'足せませんでした：'+bad.join('、')+'。';
  if(!ok&&!bad.length)t='HTMLファイルを選んでください。';
  partMsg(t,!ok||bad.length>0||!saved);
  if(!modeIsOpen())return ok;
  modeUi();return ok;
}

/* ---- 出す・外す・ビジュアルプログラミングとの行き来 ---- */
function partExport(id){
  const p=partFind(id);if(!p)return;
  const base=p.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').trim().slice(0,40)||'mode';
  memoDownload(new Blob([p.html],{type:'text/html;charset=utf-8'}),base+'.html');
  partMsg('「'+p.name+'」を、単品のHTMLとして出力しました（ダウンロード）。',0);
}
function partRemove(id){
  const p=partFind(id);if(!p)return;
  if(!confirm('「'+p.name+'」をモード一覧から外します。取り込んだHTMLも、この端末から消えます。\n先に「💾 HTMLで出力」をしておくと、あとで足し直せます。'))return;
  const lid='part:'+id;
  if(CONSOLE.isOpen()&&CONSOLE.cur===lid)CONSOLE.close();
  const i=CONSOLE.labs.findIndex(l=>l.id===lid);if(i>=0)CONSOLE.labs.splice(i,1);
  if(CONSOLE.els[lid]){CONSOLE.els[lid].remove();delete CONSOLE.els[lid]}
  if(CONSOLE.cur===lid)CONSOLE.cur=null;
  const j=MODES.findIndex(m=>m.id==='part:'+id);if(j>=0)MODES.splice(j,1);
  PART.list.splice(PART.list.indexOf(p),1);
  const saved=partSave();
  partMsg('「'+p.name+'」をモード一覧から外しました。'+(saved?'':'（この端末の保存は書き換えられませんでした）'),!saved);
  modeUi();
}
/* 名前を変える（台帳Z-287）：一覧・コンソールの見出し・枠の題を、まとめて合わせる。空の名前は受け付けない */
function partRename(id,name){
  const p=partFind(id),nm=partCleanName(name);if(!p||!nm)return false;
  if(nm===p.name)return true;
  p.name=nm;
  const m=MODES.find(x=>x.id==='part:'+id);if(m)m.name=nm;
  const l=CONSOLE.labs.find(x=>x.id==='part:'+id);if(l){l.name=nm;l.title='🧱 '+nm}
  if(p._f)p._f.title=nm+'（取り込んだHTML）';
  const saved=partSave();
  partMsg('名前を「'+nm+'」に変えました。'+(saved?'':'（この端末の保存は書き換えられませんでした）'),!saved);
  if(modeIsOpen())modeUi();
  return true;
}
function partClearLs(id){
  const p=partFind(id);if(!p)return false;
  if(!Object.keys(p.ls||{}).length){partMsg('「'+p.name+'」が覚えている保存内容は、ありません。',0);return true}
  if(!confirm('「'+p.name+'」が覚えている保存内容（そのページが書き込んだ記録）を、この端末から消します。\nHTMLそのものは消えません。開いている間は、次に開き直した時から空で始まります。'))return false;
  p.ls={};const saved=partSave();
  partMsg('「'+p.name+'」の保存内容を消しました。'+(saved?'':'（この端末の保存は書き換えられませんでした）'),!saved);
  return true;
}
function partToVP(id){
  const p=partFind(id);if(!p)return;
  if(typeof vplSetSource!=='function'||typeof VPL==='undefined')return;
  modeSet('cons2');   /* ビジュアルプログラミングを開く（まだ開いていなければ、ここで作る。HTMLの読み込み`vplImportFile`と同じ順） */
  if(vplCustom()&&!confirm('ビジュアルプログラミングのいまのソースと、端末に保存した文字は消えます。「'+p.name+'」を開きますか？'))return;
  vplClearStored();VPL.name=p.name;
  const saved=vplSetSource(p.html,true);
  vplMsg('モードの「'+p.name+'」を開きました（'+VPL.an.lines.length+'行）。'+(partHasExternal(p.html)?'外のサイトを指す記述は、安全のため動きません。':'')+(saved?'':'（この端末では覚えられないので、画面を閉じると元に戻ります）'),saved?0:1);
  vplLogAdd('モードの「'+p.name+'」を開いた');
}
function partFromVP(){
  if(!CONSOLE.els.vp||!VPL.src){partMsg('ビジュアルプログラミングにソースがありません。',1);return}
  const ta=document.querySelector('#vpEditTa'),pending=!!(VPL.editing&&ta&&ta.value.replace(/\r\n?/g,'\n')!==VPL.src);
  const nm=VPL.name?partCleanName(VPL.name.replace(/\.x?html?$/i,'')):partTitleOf(VPL.src,'');
  const r=partAdd(VPL.src,nm);
  partMsg('ビジュアルプログラミングのいまのソースを、モード「'+r.p.name+'」として足しました。'+(pending?'反映していない書き換えは含まれていません。':'')+(r.saved?'':'（この端末では覚えきれないので、画面を閉じると消えます。先に💾でHTMLに出力してください）'),pending||!r.saved);
  if(modeIsOpen())modeUi();
}

/* ---- モード一覧の画面（`modeUi`から呼ばれる） ---- */
function partActions(m){
  const id=m.part,d=document.createElement('div');d.className='mdact';d.setAttribute('role','group');d.setAttribute('aria-label',m.name+'の操作');
  const mk=(t,aria,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.setAttribute('aria-label',aria);b.onclick=fn;d.appendChild(b)};
  mk('💾 HTMLで出力',m.name+'を、単品のHTMLファイルとして出力する',()=>partExport(id));
  mk('🧩 ビジュアルプログラミングで開く',m.name+'を、ビジュアルプログラミングで開く',()=>partToVP(id));
  mk('✏ 名前を変える',m.name+'の名前を変える',()=>{const p=partFind(id);if(!p)return;const v=prompt('モード一覧に出す名前（書き出すHTMLの中身は変わりません）',p.name);if(v==null)return;if(!partRename(id,v))partMsg('名前が空です。変えていません。',1)});
  mk('🧹 保存内容を消す',m.name+'が覚えている保存内容を消す',()=>partClearLs(id));
  mk('🗑 外す',m.name+'を、モード一覧から外す',()=>partRemove(id));
  return d;
}
function partAddBar(){
  const d=document.createElement('div');d.className='mdadd';
  const l=document.createElement('label');l.className='file';l.setAttribute('aria-label','HTMLファイルを選んで、モード一覧に足す（複数選べます）');
  l.appendChild(document.createTextNode('📥 HTMLを足す'));
  const i=document.createElement('input');i.type='file';i.id='mdpfile';i.accept='.html,.htm,text/html';i.multiple=true;
  i.onchange=()=>{const fs=[...i.files||[]];i.value='';if(fs.length)partImportFiles(fs)};
  l.appendChild(i);d.appendChild(l);
  if(CONSOLE.els.vp){
    const b=document.createElement('button');b.type='button';b.id='mdpvp';b.textContent='🧩 ビジュアルプログラミングのいまのソースを足す';
    b.setAttribute('aria-label','ビジュアルプログラミングで動いているいまのソースを、モード一覧に足す');b.onclick=partFromVP;d.appendChild(b);
  }
  const n=document.createElement('div');n.className='note';n.id='mdpmsg';n.setAttribute('role','status');n.textContent=PART.msg;n.dataset.warn=PART.err?'1':'0';d.appendChild(n);
  const h=document.createElement('div');h.className='note';h.textContent='拾ってきたHTML・他で作ったHTMLを足せます。隔離した枠で動くので、本体の作品には触れません。外のサイト（CDNなど）への通信は止めています。HTMLが localStorage に書いた内容（ゲームの記録など）は、この端末に覚えて、開き直しても残ります（消す時は「🧹 保存内容を消す」。作品には入りません）。';d.appendChild(h);
  return d;
}

/* 起動：覚えてあるHTMLのモードを、一覧とコンソールへ戻す */
partLoad();
for(const p of PART.list)partRegister(p);
/* ===== 機能コレクション（部品A：読み取りの土台。台帳Z-288。2026-11-14）=====
   目的：HTMLの中から「ひとまとまりの機能」を、HTML・CSS・JavaScript・関連データごと取り出して、コレクションに貯め、別のHTMLへ足せるようにする。
   この断片は画面（DOM）に触れない純粋な部品＝JavaScriptの字句の分解・HTMLの木・CSSの規則の分解。
   `tools/feature_core_test.js` が `new Function` で取り出して動かす（DOMを入れない）。続き＝2476（解析）・2477（取り出し・パックの形）・2478（移す・派生）・2479（端末への保存・動作確認）・2480（画面）。
   考え方：実行はしない。文字を読んで、どの要素・規則・関数・変数がつながっているかを調べる。読み違えても、**多めに含める側**に倒す（足りないより、余分のほうが安全）。 */
const FTK=new Set('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof new return super switch this throw try typeof var void while with yield let static async await of get set null true false'.split(' '));
const FT_GLOBALS=new Set(('Object Array String Number Boolean Symbol BigInt Math JSON Date RegExp Error TypeError RangeError SyntaxError EvalError ReferenceError URIError Promise Map Set WeakMap WeakSet WeakRef Proxy Reflect Intl parseInt parseFloat isNaN isFinite encodeURIComponent decodeURIComponent encodeURI decodeURI escape unescape eval console window document navigator location history localStorage sessionStorage setTimeout setInterval clearTimeout clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback fetch alert confirm prompt Image Audio Blob File FileReader URL URLSearchParams FormData Headers Request Response Event CustomEvent KeyboardEvent MouseEvent PointerEvent TouchEvent WheelEvent DragEvent InputEvent FocusEvent ClipboardEvent HTMLElement HTMLCanvasElement HTMLInputElement SVGElement Element Node NodeList Text Comment Document DocumentFragment Range Selection getSelection CanvasRenderingContext2D ImageData Path2D OffscreenCanvas ImageBitmap createImageBitmap performance crypto atob btoa structuredClone queueMicrotask AbortController TextEncoder TextDecoder Uint8Array Uint8ClampedArray Int8Array Uint16Array Int16Array Uint32Array Int32Array Float32Array Float64Array BigInt64Array ArrayBuffer SharedArrayBuffer DataView MutationObserver ResizeObserver IntersectionObserver XMLHttpRequest WebSocket Worker globalThis self top parent frames innerWidth innerHeight devicePixelRatio screen getComputedStyle matchMedia addEventListener removeEventListener dispatchEvent postMessage open close print focus blur scrollTo scrollBy MediaRecorder AudioContext webkitAudioContext Notification indexedDB caches DOMParser XMLSerializer DOMException DOMMatrix DOMPoint DOMRect customElements speechSynthesis SpeechSynthesisUtterance Option Function arguments undefined NaN Infinity require module exports process define').split(' '));
/* 外部ライブラリの目印（取り出した中でこの名前を使っていたら、そのライブラリが要ると見なす） */
const FT_LIBS=[[/jquery/i,['$','jQuery']],[/lodash|underscore/i,['_']],[/three/i,['THREE']],[/chart/i,['Chart']],[/d3/i,['d3']],[/gsap|tweenmax/i,['gsap','TweenMax','TweenLite']],[/vue/i,['Vue']],[/react/i,['React','ReactDOM']],[/axios/i,['axios']],[/marked/i,['marked']],[/moment/i,['moment']],[/dayjs/i,['dayjs']],[/p5/i,['p5']],[/howler/i,['Howl','Howler']],[/matter/i,['Matter']],[/pixi/i,['PIXI']],[/anime/i,['anime']],[/confetti/i,['confetti']]];

/* ---- JavaScriptの字句の分解：{t:'id'|'str'|'num'|'p'|'re'|'tpl', v, s, e, nl(改行の後ろか)}。注釈は捨てる。テンプレート文字列の`${}`の中は sub に入れる ---- */
function ftTok(src,off){
  off=off||0;const out=[],n=src.length;let i=0,nl=false;
  const push=(t,v,s,e)=>{const o={t,v,s:s+off,e:e+off,nl};out.push(o);nl=false;return o};
  const reOk=()=>{const p=out[out.length-1];if(!p)return true;if(p.t==='num'||p.t==='str'||p.t==='tpl'||p.t==='re')return false;if(p.t==='id')return FTK.has(p.v)&&!/^(this|super|null|true|false)$/.test(p.v);return !/^[)\]}]$/.test(p.v)};
  while(i<n){
    const c=src[i];
    if(c==='\n'){nl=true;i++;continue}
    if(c===' '||c==='\t'||c==='\r'||c==='\f'||c===' '||c==='﻿'||c===' '||c===' '){i++;continue}
    if(c==='/'&&src[i+1]==='/'){while(i<n&&src[i]!=='\n')i++;continue}
    if(c==='/'&&src[i+1]==='*'){const j=src.indexOf('*/',i+2),e=j<0?n:j+2;if(src.slice(i,e).includes('\n'))nl=true;i=e;continue}
    if(c==='"'||c==="'"){let j=i+1;while(j<n&&src[j]!==c&&src[j]!=='\n'){if(src[j]==='\\')j++;j++}push('str',src.slice(i+1,j),i,Math.min(j+1,n));i=j+1;continue}
    if(c==='`'){
      let j=i+1;const sub=[],spans=[];
      while(j<n&&src[j]!=='`'){
        if(src[j]==='\\'){j+=2;continue}
        if(src[j]==='$'&&src[j+1]==='{'){
          let d=1,k=j+2;
          while(k<n&&d>0){const ch=src[k];if(ch==='{')d++;else if(ch==='}')d--;else if(ch==='"'||ch==="'"||ch==='`'){let m=k+1;while(m<n&&src[m]!==ch){if(src[m]==='\\')m++;m++}k=m}k++}
          for(const q of ftTok(src.slice(j+2,k-1),off+j+2))sub.push(q);spans.push([j+off,k+off]);j=k;continue}
        j++}
      const t=push('tpl',src.slice(i+1,j),i,Math.min(j+1,n));t.sub=sub;t.spans=spans;i=j+1;continue}
    if(/[0-9]/.test(c)||(c==='.'&&/[0-9]/.test(src[i+1]||''))){const m=/^(?:0[xXbBoO][\da-fA-F_]+n?|\d[\d_]*\.?\d*(?:[eE][+-]?\d+)?n?|\.\d+(?:[eE][+-]?\d+)?)/.exec(src.slice(i,i+60));push('num',m[0],i,i+m[0].length);i+=m[0].length;continue}
    if(/[A-Za-z_$\u0080-￿#]/.test(c)){let j=i+1;while(j<n&&/[\w$\u0080-￿]/.test(src[j]))j++;push('id',src.slice(i,j),i,j);i=j;continue}
    if(c==='/'&&reOk()){let j=i+1,cls=false;while(j<n&&src[j]!=='\n'){const ch=src[j];if(ch==='\\'){j+=2;continue}if(ch==='[')cls=true;else if(ch===']')cls=false;else if(ch==='/'&&!cls)break;j++}
      j++;while(j<n&&/[a-z]/i.test(src[j]))j++;push('re',src.slice(i,j),i,j);i=j;continue}
    const m=/^(?:\.\.\.|=>|\?\.(?![0-9])|[=!]==?|<=|>=|\+\+|--|&&=?|\|\|=?|\?\?=?|[+\-*/%&|^]=|\*\*=?|<<=?|>>>?=?|[\s\S])/.exec(src.slice(i,i+4));
    push('p',m[0],i,i+m[0].length);i+=m[0].length}
  return out}
/* テンプレートの中も含めて、すべての字句を順に渡す */
function ftWalk(toks,fn){for(const t of toks){fn(t);if(t.sub&&t.sub.length)ftWalk(t.sub,fn)}}

/* ---- HTMLの木：{tag,attrs,children,parent,s,e(外側の範囲),cs,ce(中身の範囲)}。<script><style>の中は文字のまま ---- */
const FT_VOID=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const FT_RAW=new Set(['script','style','textarea','title']);
const FT_AUTOCLOSE={li:['li'],p:['p'],option:['option'],dt:['dt','dd'],dd:['dt','dd'],tr:['tr','td','th'],td:['td','th'],th:['td','th']};
function ftHtml(src){
  const root={tag:'#root',attrs:{},children:[],s:0,e:src.length,cs:0,ce:src.length,parent:null},all=[];
  let cur=root,i=0;const n=src.length,open=/<([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/y,close=/<\/([A-Za-z][\w:-]*)\s*>/y;
  while(i<n){
    const lt=src.indexOf('<',i);if(lt<0)break;
    if(src.startsWith('<!--',lt)){const j=src.indexOf('-->',lt+4);i=j<0?n:j+3;continue}
    if(src[lt+1]==='!'||src[lt+1]==='?'){const j=src.indexOf('>',lt);i=j<0?n:j+1;continue}
    if(src[lt+1]==='/'){
      close.lastIndex=lt;const m=close.exec(src);if(!m){i=lt+2;continue}
      const tag=m[1].toLowerCase();let p=cur;while(p&&p!==root&&p.tag!==tag)p=p.parent;
      if(p&&p!==root){for(let q=cur;q!==p;q=q.parent){q.e=q.ce=lt}p.ce=lt;p.e=lt+m[0].length;cur=p.parent}
      i=lt+m[0].length;continue}
    open.lastIndex=lt;const m=open.exec(src);if(!m){i=lt+1;continue}
    const tag=m[1].toLowerCase(),attrs={};
    String(m[2]).replace(/([^\s"'=<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g,(_,k,a,b,c)=>{k=k.toLowerCase();if(!(k in attrs))attrs[k]=a!=null?a:b!=null?b:c!=null?c:''});
    const ac=FT_AUTOCLOSE[tag];if(ac&&ac.includes(cur.tag)){cur.e=cur.ce=lt;cur=cur.parent}
    const node={tag,attrs,children:[],parent:cur,s:lt,e:lt+m[0].length,cs:lt+m[0].length,ce:lt+m[0].length};
    cur.children.push(node);all.push(node);i=lt+m[0].length;
    if(FT_VOID.has(tag)||/\/\s*$/.test(m[2]))continue;
    if(FT_RAW.has(tag)){const re=new RegExp('</'+tag+'\\b[^>]*>','ig');re.lastIndex=i;const x=re.exec(src);
      if(x){node.cs=i;node.ce=x.index;node.e=x.index+x[0].length;i=node.e}else{node.cs=i;node.ce=n;node.e=n;i=n}continue}
    cur=node}
  for(let q=cur;q&&q!==root;q=q.parent){q.e=q.ce=n}
  const byId=new Map();for(const a of all)if(a.attrs.id&&!byId.has(a.attrs.id))byId.set(a.attrs.id,a);
  return{root,all,byId,src}}
const ftInside=(a,b)=>{for(let p=a;p;p=p.parent)if(p===b)return true;return false};

/* ---- CSSの規則の分解：{k:'rule'|'at'|'stmt',pre,body,s,e,inner} ---- */
function ftCss(css,off){
  off=off||0;const out=[],n=css.length;let i=0;
  const ws=()=>{for(;;){while(i<n&&/\s/.test(css[i]))i++;if(css.startsWith('/*',i)){const j=css.indexOf('*/',i+2);i=j<0?n:j+2}else break}};
  for(;;){
    ws();if(i>=n)break;
    const s=i;let q='',par=0;
    while(i<n){const c=css[i];
      if(q){if(c==='\\')i++;else if(c===q)q=''}
      else if(c==='"'||c==="'")q=c;
      else if(css.startsWith('/*',i)){const j=css.indexOf('*/',i+2);i=j<0?n:j+1}
      else if(c==='(')par++;else if(c===')')par--;
      else if(par<=0&&(c==='{'||c===';'||c==='}'))break;
      i++}
    const pre=css.slice(s,i).trim();
    if(i>=n){if(pre)out.push({k:'junk',pre,body:'',s:s+off,e:n+off});break}
    if(css[i]===';'){out.push({k:'stmt',pre,body:'',s:s+off,e:i+1+off});i++;continue}
    if(css[i]==='}'){i++;continue}
    let d=1,j=i+1,q2='';
    while(j<n&&d>0){const c=css[j];if(q2){if(c==='\\')j++;else if(c===q2)q2=''}else if(c==='"'||c==="'")q2=c;else if(css.startsWith('/*',j)){const k=css.indexOf('*/',j+2);j=k<0?n:k+1}else if(c==='{')d++;else if(c==='}')d--;j++}
    const body=css.slice(i+1,Math.max(i+1,j-1)),node={k:pre[0]==='@'?'at':'rule',pre,body,s:s+off,e:j+off};
    if(node.k==='at'&&/^@(media|supports|layer|container|scope|document)\b/i.test(pre))node.inner=ftCss(body,i+1+off);
    out.push(node);i=j}
  return out}
const ftCssText=r=>r.k==='stmt'?r.pre+';':r.pre+'{'+(r.inner?r.inner.map(ftCssText).join('\n'):r.body)+'}';
/* セレクターから、使っているid・クラス・タグを取り出す */
function ftSel(pre){
  const t=pre.replace(/"[^"]*"|'[^']*'/g,'""').replace(/\[[^\]]*\]/g,'[]'),ids=new Set(),cls=new Set(),tags=new Set();
  t.replace(/#([A-Za-z_\u0080-￿][\w\u0080-￿-]*)/g,(_,a)=>{ids.add(a)});
  t.replace(/\.([A-Za-z_\u0080-￿-][\w\u0080-￿-]*)/g,(_,a)=>{cls.add(a)});
  t.replace(/(^|[\s>+~(,])([A-Za-z][\w-]*)/g,(_,p,a)=>{tags.add(a.toLowerCase())});
  const glob=!ids.size&&!cls.size;
  return{ids,cls,tags,glob}}
/* 空白・改行・文字の端を整える（名前などの画面に出す文字用） */
const ftClean=(s,max)=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max||60);
const ftSet=a=>Array.from(a).sort();
/* ===== 機能コレクション（部品B：解析・取り出し・安全の検査。台帳Z-288）=====
   元のHTMLを読み（`ftApp`）、選んだ要素・関数から「つながっているもの」を集めて（`ftExtract`）、1つの機能の包み（パック）にする。
   つながりの集め方：①選んだ要素のidを探している処理→②その処理が使う関数・変数（下へたどる）→③その処理が探している別の要素→④要素のid・クラスにかかるCSS（:root の変数・keyframesも）。
   元のアプリは一切変えない（読むだけ）。安全の検査は3段階：ng＝保存できない／warn＝警告つきで保存／ok。 */
const FT_LOOK=new Set(['getElementById','querySelector','querySelectorAll','closest','matches','$','$$','jQuery']);
const FT_DANGER=new Set(['fetch','XMLHttpRequest','WebSocket','eval','importScripts','sendBeacon','postMessage']);
/* 閉じかっこの位置 */
function ftClose(arr,k){let d=0;for(let j=k;j<arr.length;j++){const u=arr[j];if(u.t!=='p')continue;if('([{'.includes(u.v))d++;else if(')]}'.includes(u.v)){d--;if(d===0)return j}}return -1}
/* 使い方の読み取り：探しているid・クラス・その場で作るid・保存のキー・CSS変数・呼んでいる関数 */
function ftUse(toks,helpers){
  const R={ids:new Set(),weak:new Set(),cls:new Set(),def:new Set(),keys:[],vars:new Set(),calls:new Set(),danger:new Set(),broad:0,dyn:0,look:0,strs:[],pre:new Set(),hcalls:new Set(),wire:0};   /* wire＝イベントの受け口をつなぐ文の数（addEventListener・.onxxx=）／pre＝組み立てて探すidの頭（'panel-'+名前）／hcalls＝文字で組んだHTMLの onclick="関数()" が呼ぶ関数（台帳Z-304） */
  const sels=s=>{const q=ftSel(s);q.ids.forEach(a=>R.ids.add(a));q.cls.forEach(a=>R.cls.add(a));return q};
  const split=s=>String(s).split(/\s+/).filter(Boolean);
  const scan=arr=>{
    for(let k=0;k<arr.length;k++){
      const t=arr[k],p=arr[k-1],n1=arr[k+1],n2=arr[k+2],meth=p&&(p.v==='.'||p.v==='?.');
      if(t.sub&&t.sub.length)scan(t.sub);
      if(t.t==='str'||t.t==='tpl'){
        R.strs.push(t.v);
        t.v.replace(/(^|[^\w-])id\s*=\s*\\?["']([^"'\\]+)/g,(_,p0,a)=>{R.def.add(a)});
        t.v.replace(/(^|[^\w-])class\s*=\s*\\?["']([^"'\\]+)/g,(_,p0,a)=>{split(a).forEach(c=>R.cls.add(c))});
        t.v.replace(/--[\w-]+/g,a=>{R.vars.add(a)});
        t.v.replace(/(?:^|[^\w-])on[a-z]+\s*=\s*\\?["']?\s*([A-Za-z_$][\w$]*)\s*\(/g,(_,a)=>{if(!FTK.has(a))R.hcalls.add(a)})}
      if(t.t!=='id')continue;
      const call=n1&&n1.v==='(';
      if(call&&!meth&&!FTK.has(t.v)&&!(p&&/^(function|class)$/.test(p.v))){const c=ftClose(arr,k+1);if(!(c>0&&arr[c+1]&&arr[c+1].v==='{'&&!arr[c+1].nl))R.calls.add(t.v)}   /* 名前(引数){ … は、メソッドの宣言で、呼び出しではない */
      if((t.v==='addEventListener'&&meth&&call)||(meth&&/^on[a-z]{3,}$/.test(t.v)&&n1&&n1.v==='='))R.wire++;
      if(FT_DANGER.has(t.v)&&(call||t.v==='XMLHttpRequest'||t.v==='WebSocket'))R.danger.add(t.v);
      if(t.v==='write'&&meth&&arr[k-2]&&arr[k-2].v==='document')R.danger.add('document.write');
      if(call&&(FT_LOOK.has(t.v)||(!meth&&helpers&&helpers.has(t.v)))){
        const help=!/^(getElementById|querySelector|querySelectorAll|closest|matches)$/.test(t.v);R.look++;
        const cc=arr[k+3],dynS=n2&&((n2.t==='str'&&!(cc&&/^[),]$/.test(cc.v)))||(n2.t==='tpl'&&/\$\{/.test(n2.v)));
        if(dynS){const m=/^[\w-]{2,}/.exec(String(n2.t==='tpl'?n2.v.split('${')[0]:n2.v).replace(/^[#.]/,''));if(m)R.pre.add(m[0])}   /* 'panel-'+名前 のように組み立てる名前は、頭の部分だけ覚える（その名前のidがあるわけではない） */
        else if(n2&&n2.t==='str'){
          const v=n2.v;
          if(t.v==='getElementById')R.ids.add(v);
          else if(help){if(/^[#.\[]|[\s>+~]/.test(v))sels(v);else R.weak.add(v)}
          else if(!(v[0]==='<')){const q=sels(v);if(!q.ids.size&&!q.cls.size&&/^querySelector/.test(t.v))R.broad++}}
        else R.dyn++}
      if(/^(add|remove|toggle|contains|replace)$/.test(t.v)&&meth&&arr[k-2]&&arr[k-2].v==='classList'&&call){
        for(let j=k+2;j<arr.length&&arr[j].t==='str';j+=2){split(arr[j].v).forEach(c=>R.cls.add(c));if(!arr[j+1]||arr[j+1].v!==',')break}}
      if(t.v==='className'&&n1&&/^\+?=$/.test(n1.v)&&n2&&n2.t==='str')split(n2.v).forEach(c=>R.cls.add(c));
      if(t.v==='getElementsByClassName'&&call&&n2&&n2.t==='str')split(n2.v).forEach(c=>R.cls.add(c));
      if(t.v==='setAttribute'&&call&&n2&&n2.t==='str'&&arr[k+3]&&arr[k+3].v===','&&arr[k+4]&&arr[k+4].t==='str'){
        if(n2.v==='class')split(arr[k+4].v).forEach(c=>R.cls.add(c));else if(n2.v==='id')R.def.add(arr[k+4].v)}
      if(t.v==='id'&&meth&&n1&&n1.v==='='&&n2&&n2.t==='str')R.def.add(n2.v);
      if(/^(setItem|getItem|removeItem)$/.test(t.v)&&meth&&call&&arr[k-2]&&/^(localStorage|sessionStorage)$/.test(arr[k-2].v)&&n2&&n2.t==='str')R.keys.push({kind:arr[k-2].v,key:n2.v})}};
  scan(toks);return R}
/* 宣言されている名前（どの範囲のものでも）：変数・関数・クラス・引数・catch。足りない名前を見つけるための材料 */
function ftDecl(toks){
  const D=new Set(),ids=(arr,a,b)=>{for(let j=a;j<b;j++)if(arr[j].t==='id'&&!FTK.has(arr[j].v))D.add(arr[j].v)};
  const walk=arr=>{
    for(let k=0;k<arr.length;k++){
      const t=arr[k];if(t.sub&&t.sub.length)walk(t.sub);
      if(t.t==='p'&&t.v==='=>'&&k>0){
        const q=arr[k-1];
        if(q.t==='id')D.add(q.v);
        else if(q.v===')'){let d=0,j=k-1;for(;j>=0;j--){if(arr[j].v===')')d++;else if(arr[j].v==='('){d--;if(d===0)break}}if(j>=0)ids(arr,j+1,k-1)}}
      if(t.t!=='id')continue;
      if(t.v==='function'){let j=k+1;if(arr[j]&&arr[j].v==='*')j++;if(arr[j]&&arr[j].t==='id'&&arr[j].v!=='(')D.add(arr[j].v),j++;if(arr[j]&&arr[j].v==='('){const c=ftClose(arr,j);if(c>j)ids(arr,j+1,c)}}
      else if(t.v==='class'&&arr[k+1]&&arr[k+1].t==='id'&&!FTK.has(arr[k+1].v))D.add(arr[k+1].v);
      else if(t.v==='catch'&&arr[k+1]&&arr[k+1].v==='('){const c=ftClose(arr,k+1);if(c>0)ids(arr,k+2,c)}
      else if(/^(const|let|var)$/.test(t.v)){
        let d=0,pat=0,want=true;
        for(let j=k+1;j<arr.length;j++){
          const u=arr[j];
          if(d===0&&u.nl&&j>k+1&&!(arr[j-1].t==='p'&&/^([,=+\-*\/%&|^?:<>!]|=>|&&|\|\||\?\?)$/.test(arr[j-1].v)))break;
          if(u.t==='p'){
            if(u.v==='('||u.v==='['||u.v==='{'){if(d===0&&want&&u.v!=='(')pat=1;d++}
            else if(u.v===')'||u.v===']'||u.v==='}'){d--;if(d<0)break;if(d===0)pat=0}
            else if(u.v===';'&&d===0)break;
            else if(u.v===','&&d===0)want=true;
            else if(u.v==='='&&d===0)want=false}
          else if(u.t==='id'&&!FTK.has(u.v)){if((d===0&&want)||(pat&&d>0))D.add(u.v);if(d===0)want=false}}}
      else if(arr[k+1]&&arr[k+1].v==='('&&!FTK.has(t.v)&&!(arr[k-1]&&(arr[k-1].v==='.'||arr[k-1].v==='?.'))){
        const c=ftClose(arr,k+1);if(c>0&&arr[c+1]&&arr[c+1].v==='{')ids(arr,k+2,c)}}};
  walk(toks);return D}
/* 変数・関数・クラス・window.名前 の宣言の名前 */
function ftNames(toks,kind){
  const f=toks[0];if(!f)return[];const out=[];
  if(kind==='fn'||kind==='class'){const j=toks[1]&&toks[1].v==='function'?2:1;const q=toks[j]&&toks[j].v==='*'?j+1:j;if(toks[q]&&toks[q].t==='id')out.push(toks[q].v);return out}
  if(kind==='win')return[toks[2].v];
  if(kind==='mod'){
    if(f.v==='import')return Array.from(new Set(toks.slice(1).filter(u=>u.t==='id'&&!FTK.has(u.v)&&u.v!=='from'&&u.v!=='as').map(u=>u.v)));
    const r=toks.slice(toks[1]&&toks[1].v==='default'?2:1),k=r[0]&&r[0].v==='async'?'fn':r[0]&&r[0].v==='function'?'fn':r[0]&&r[0].v==='class'?'class':'var';
    return r.length&&/^(function|class|async|const|let|var)$/.test(r[0].v)?ftNames(r,k):[]}
  let d=0,want=true,pat=0;
  for(let j=1;j<toks.length;j++){const u=toks[j];
    if(u.t==='p'){if('([{'.includes(u.v)){if(d===0&&want&&u.v!=='(')pat=1;d++}else if(')]}'.includes(u.v)){d--;if(d===0)pat=0}else if(u.v===','&&d===0)want=true;else if(u.v==='='&&d===0)want=false}
    else if(u.t==='id'&&!FTK.has(u.v)){if((d===0&&want)||(pat&&d>0))out.push(u.v);if(d===0)want=false}}
  return out}
/* 文のつなぎ目：次の字句が新しい行で始まり、前の字句がまだ続きそうでなければ区切る（セミコロン自動挿入の簡易版） */
function ftBreak(prev,nx){
  if(!nx.nl)return false;
  if(prev.t==='p'&&!/^(\)|\]|\}|\+\+|--|;)$/.test(prev.v))return false;
  if(nx.t==='p'&&/^(\.|\?\.|,|\?|:|\)|\]|\}|\+|-|\*|\/|%|=|==|===|!=|!==|&|&&|\||\|\||\^|<|>|<=|>=|\(|\[|=>|\*\*|\?\?)$/.test(nx.v))return false;
  if(nx.t==='tpl'&&prev.t!=='p')return false;
  if(nx.t==='id'&&/^(else|catch|finally|extends|in|of|instanceof)$/.test(nx.v))return false;
  return true}
/* 変数の「見える範囲」を考えた参照の読み取り：単位の中の関数・ブロックの引数や宣言に隠されていない名前（＝外の宣言を本当に使っている名前）だけを返す。
   関数の中だけで使う名前（引数・内側の const／let／var・catch・for の変数・関数の名前）が、本体の同名の関数と取り違えられて、何を選んでも本体の9割が巻き込まれていた不具合の修正（台帳Z-295）。
   **読み違えたら、隠れていないと見なす（多めに含める）側へ倒す**：隠す範囲は、確かな所だけ。実装は字句だけ（実行しない）。 */
function ftFree(toks){
  const MC=new WeakMap(),scopes=[];
  const mt_=arr=>{let m=MC.get(arr);if(m)return m;m=new Int32Array(arr.length).fill(-1);const st=[];
    for(let i=0;i<arr.length;i++){const u=arr[i];if(u.t!=='p')continue;const v=u.v;
      if(v==='('||v==='['||v==='{')st.push(i);else if(v===')'||v===']'||v==='}'){const j=st.pop();if(j!==undefined){m[j]=i;m[i]=j}}}
    MC.set(arr,m);return m};
  const mk=(p,fn)=>{const s={p,fn,n:new Set(),r:[]};scopes.push(s);return s};
  const fnOf=s=>{while(s&&!s.fn)s=s.p;return s};
  const SOFT=/^(get|set|static|async|of)$/;
  /* 式の終わり：深さ0の ; ・（commaなら , ）・待つ ? の無い : ・改行の切れ目・範囲の終わり */
  function exprEnd(arr,j,b,comma){
    const mt=mt_(arr);let q=0;
    for(let k=j;k<b;k++){const u=arr[k];
      if(k>j&&u.nl&&ftBreak(arr[k-1],u))return k;
      if(u.t!=='p')continue;
      if(u.v==='('||u.v==='['||u.v==='{'){if(mt[k]>=0&&mt[k]<b){k=mt[k];continue}return b}
      if(u.v===';')return k;
      if(u.v===','&&comma)return k;
      if(u.v==='?')q++;
      else if(u.v===':'){if(q>0)q--;else return k}}
    return b}
  /* 文の終わり（for の本体など、{} の無い文のため） */
  function stmtEnd(arr,i,b){
    const mt=mt_(arr),t=arr[i];if(!t||i>=b)return b;
    if(t.v==='{')return mt[i]>=0?Math.min(mt[i]+1,b):b;
    if(t.t==='id'){const v=t.v;
      if(v==='if'||v==='for'||v==='while'||v==='with'){let j=i+1;if(arr[j]&&arr[j].v==='await')j++;if(arr[j]&&arr[j].v==='('&&mt[j]>=0)j=mt[j]+1;else return b;
        let e=stmtEnd(arr,j,b);if(v==='if'&&arr[e]&&arr[e].v==='else')e=stmtEnd(arr,e+1,b);return e}
      if(v==='do'){let e=stmtEnd(arr,i+1,b);if(arr[e]&&arr[e].v==='while'){const j=e+1;if(arr[j]&&arr[j].v==='('&&mt[j]>=0){e=mt[j]+1;if(arr[e]&&arr[e].v===';')e++}}return e}
      if(v==='switch'){let j=i+1;if(arr[j]&&arr[j].v==='('&&mt[j]>=0)j=mt[j]+1;return arr[j]&&arr[j].v==='{'&&mt[j]>=0?mt[j]+1:b}
      if(v==='try'){let e=stmtEnd(arr,i+1,b);if(arr[e]&&arr[e].v==='catch'){let j=e+1;if(arr[j]&&arr[j].v==='('&&mt[j]>=0)j=mt[j]+1;e=stmtEnd(arr,j,b)}if(arr[e]&&arr[e].v==='finally')e=stmtEnd(arr,e+1,b);return e}}
    for(let k=i;k<b;k++){const u=arr[k];
      if(k>i&&u.nl&&ftBreak(arr[k-1],u))return k;
      if(u.t!=='p')continue;
      if(u.v==='('||u.v==='['||u.v==='{'){if(mt[k]>=0&&mt[k]<b){k=mt[k];continue}return b}
      if(u.v===';')return k+1}
    return b}
  /* 束縛の形（名前・{…}・[…]）を1つ読み、名前を bs へ、既定値や計算名の式を sc の中で読む。次の位置を返す */
  function pat(arr,i,b,sc,bs){
    const t=arr[i],mt=mt_(arr);if(!t||i>=b)return i;
    if(t.t==='id'){if(!FTK.has(t.v))bs.add(t.v);return i+1}
    if(t.v==='['||t.v==='{'){
      const c=mt[i]>=0&&mt[i]<=b?mt[i]:b,obj=t.v==='{';let j=i+1;
      while(j<c){const j0=j;
        if(arr[j].v===','){j++;continue}
        if(arr[j].v==='...'){j=pat(arr,j+1,c,sc,bs)}
        else if(obj){
          if(arr[j].v==='['){const kc=mt[j]>=0&&mt[j]<c?mt[j]:c;scan(arr,j+1,kc,sc,false);j=kc+1;if(arr[j]&&arr[j].v===':')j=pat(arr,j+1,c,sc,bs)}
          else if(arr[j+1]&&arr[j+1].v===':')j=pat(arr,j+2,c,sc,bs);
          else{if(arr[j].t==='id'&&!FTK.has(arr[j].v))bs.add(arr[j].v);j++}}
        else j=pat(arr,j,c,sc,bs);
        if(j<c&&arr[j].v==='='){const e=exprEnd(arr,j+1,c,true);scan(arr,j+1,e,sc,false);j=e}
        if(j<c&&arr[j].v===',')j++;
        if(j<=j0)j=j0+1}
      return c+1}
    return i+1}
  /* 引数の並び arr[a..c) を、F の中で束縛する */
  function params(arr,a,c,F){
    let j=a;
    while(j<c){const j0=j;
      if(arr[j].v===','){j++;continue}
      if(arr[j].v==='...')j++;
      j=pat(arr,j,c,F,F.n);
      if(j<c&&arr[j].v==='='){const e=exprEnd(arr,j+1,c,true);scan(arr,j+1,e,F,false);j=e}
      if(j<=j0)j=j0+1}}
  const isDecl=(arr,i)=>{
    let k=i-1;while(k>=0&&arr[k].t==='id'&&/^(async|export|default)$/.test(arr[k].v))k--;
    const p=arr[k];if(!p)return true;
    if(p.t==='p')return /^[;{}]$/.test(p.v)||((p.v===')'||p.v===']')&&!!arr[k+1].nl);
    if(p.t==='id')return !FTK.has(p.v)?!!arr[k+1].nl:/^(else|do)$/.test(p.v);
    return !!arr[k+1].nl};
  /* 関数 function [*][名前](引数){本体} */
  function func(arr,i,b,sc){
    const mt=mt_(arr);let j=i+1;if(arr[j]&&arr[j].v==='*')j++;
    let name=null;if(arr[j]&&arr[j].t==='id'&&!FTK.has(arr[j].v)){name=arr[j].v;j++}
    if(!(arr[j]&&arr[j].v==='('&&mt[j]>=0&&mt[j]<b))return i+1;
    const c=mt[j],F=mk(sc,true);
    if(name){if(isDecl(arr,i))sc.n.add(name);else F.n.add(name)}
    params(arr,j+1,c,F);
    if(arr[c+1]&&arr[c+1].v==='{'&&mt[c+1]>=0&&mt[c+1]<b){scan(arr,c+2,mt[c+1],F,false);return mt[c+1]+1}
    return c+1}
  /* 矢印関数：params は arr[pa..pb)、arr[ar] が => */
  function arrow(arr,pa,pb,ar,b,sc){
    const mt=mt_(arr),A=mk(sc,true);params(arr,pa,pb,A);const j=ar+1;
    if(arr[j]&&arr[j].v==='{'&&mt[j]>=0&&mt[j]<b){scan(arr,j+1,mt[j],A,false);return mt[j]+1}
    const e=exprEnd(arr,j,b,true);scan(arr,j,e,A,false);return Math.max(e,j+1>b?b:j)}
  /* const / let / var の並び。次の位置を返す */
  function decl(arr,k,b,sc,kind){
    const T=kind==='var'?fnOf(sc):sc;let j=k+1;
    for(;;){const j0=j;
      j=pat(arr,j,b,sc,T.n);if(j===j0)break;
      if(j<b&&arr[j].v==='='){const e=exprEnd(arr,j+1,b,true);scan(arr,j+1,e,sc,false);j=e}
      if(j<b&&arr[j].v===','){j++;continue}
      break}
    return j}
  function scan(arr,a,b,sc,cls){
    const mt=mt_(arr);
    for(let i=a;i<b;){
      const u=arr[i];
      if(u.t!=='id'){
        if(u.sub&&u.sub.length)scan(u.sub,0,u.sub.length,sc,false);
        else if(u.t==='p'){
          if(u.v==='('){
            const c=mt[i];
            if(c>=0&&c<b&&arr[c+1]){
              if(arr[c+1].v==='=>'){i=arrow(arr,i+1,c,c+1,b,sc);continue}
              if(arr[c+1].v==='{'&&!arr[c+1].nl&&i>a&&(arr[i-1].v===']'||arr[i-1].t==='str'||arr[i-1].t==='num')){   /* 計算名・文字列名のメソッド */
                const F=mk(sc,true);params(arr,i+1,c,F);const o=c+1;
                if(mt[o]>=0&&mt[o]<b){scan(arr,o+1,mt[o],F,false);i=mt[o]+1;continue}}}}
          else if(u.v==='{'){const c=mt[i]>=0&&mt[i]<b?mt[i]:b,S=mk(sc,false);scan(arr,i+1,c,S,false);i=c+1;continue}}
        i++;continue}
      const v=u.v,p=arr[i-1],n=arr[i+1];
      if(FTK.has(v)){
        if(v==='function'){i=func(arr,i,b,sc);continue}
        if(v==='class'){
          let j=i+1,name=null;if(arr[j]&&arr[j].t==='id'&&!FTK.has(arr[j].v)){name=arr[j].v;j++}
          let ob=j;for(;ob<b;ob++){const x=arr[ob];if(x.v==='{')break;if((x.v==='('||x.v==='[')&&mt[ob]>=0)ob=mt[ob]}
          if(ob>=b||mt[ob]<0||mt[ob]>=b){i++;continue}
          scan(arr,j,ob,sc,false);   /* extends の式 */
          const C=mk(sc,false);if(name){C.n.add(name);if(isDecl(arr,i))sc.n.add(name)}
          scan(arr,ob+1,mt[ob],C,true);i=mt[ob]+1;continue}
        if((v==='const'||v==='let'||v==='var')&&n&&(n.t==='id'||n.v==='['||n.v==='{')&&!(n.t==='id'&&FTK.has(n.v)&&!/^(of|get|set|static|async|await|yield)$/.test(n.v))){i=decl(arr,i,b,sc,v);continue}
        if(v==='for'){
          let j=i+1;if(arr[j]&&arr[j].v==='await')j++;
          if(arr[j]&&arr[j].v==='('&&mt[j]>=0&&mt[j]<b){
            const c=mt[j],e=stmtEnd(arr,c+1,b),S=mk(sc,false);
            scan(arr,j+1,c,S,false);scan(arr,c+1,e,S,false);i=e;continue}
          i++;continue}
        if(v==='catch'&&n&&n.v==='('&&mt[i+1]>=0&&mt[i+1]<b){
          const c=mt[i+1],C=mk(sc,false);params(arr,i+2,c,C);
          if(arr[c+1]&&arr[c+1].v==='{'&&mt[c+1]>=0&&mt[c+1]<b){scan(arr,c+2,mt[c+1],C,false);i=mt[c+1]+1;continue}
          i=c+1;continue}
        if((v==='break'||v==='continue')&&n&&n.t==='id'&&!n.nl){i+=2;continue}
        if(SOFT.test(v)&&n&&n.v==='('&&mt[i+1]>=0&&mt[i+1]<b&&arr[mt[i+1]+1]&&arr[mt[i+1]+1].v==='{'&&!arr[mt[i+1]+1].nl&&(!p||p.v!=='.')){   /* get(){} など、名前が予約語に似たメソッド */
          const c=mt[i+1],F=mk(sc,true);params(arr,i+2,c,F);const o=c+1;
          if(mt[o]>=0&&mt[o]<b){scan(arr,o+1,mt[o],F,false);i=mt[o]+1;continue}}
        i++;continue}
      if(p&&(p.v==='.'||p.v==='?.')){i++;continue}
      if(n&&n.v==='=>'){i=arrow(arr,i,i+1,i+1,b,sc);continue}
      if(n&&n.v===':'&&(!p||/^[;{},]$/.test(p.v))){i++;continue}   /* ラベル・オブジェクトのキー */
      if(n&&n.v==='('&&mt[i+1]>=0&&mt[i+1]<b&&arr[mt[i+1]+1]&&arr[mt[i+1]+1].v==='{'&&!arr[mt[i+1]+1].nl){   /* メソッド名(引数){本体} */
        const c=mt[i+1],F=mk(sc,true);params(arr,i+2,c,F);const o=c+1;
        if(mt[o]>=0&&mt[o]<b){scan(arr,o+1,mt[o],F,false);i=mt[o]+1;continue}}
      if(cls&&n&&(n.v==='='||n.v===';'||n.nl)&&(!p||p.v!=='.')){   /* クラスの欄（フィールド）の名前 */
        if(n.v==='='){const e=exprEnd(arr,i+2,b,false);scan(arr,i+2,e,sc,false);i=e;continue}
        i++;continue}
      sc.r.push(v);i++}}
  const root=mk(null,true);
  scan(toks,0,toks.length,root,false);
  const out=new Set();
  for(const s of scopes)for(const nm of s.r){let q=s,hit=false;while(q){if(q.n.has(nm)){hit=true;break}q=q.p}if(!hit)out.add(nm)}
  return out}
/* コードを、上の階層の文（ひとかたまり）に分ける：{i,s,e,text,kind(fn|class|var|win|stmt|mod),names,refs,use} */
function ftUnits(code,helpers){
  const toks=ftTok(code,0),out=[];let d=0,st=-1,prevE=0;
  const BLK=/^(function|class|if|for|while|switch|try|do|async)$/;
  for(let k=0;k<toks.length;k++){
    const t=toks[k];if(st<0)st=k;
    if(t.t==='p'){if('([{'.includes(t.v))d++;else if(')]}'.includes(t.v))d--}
    let end=false;
    if(d<=0){d=0;
      const nx=toks[k+1];
      if(t.t==='p'&&t.v===';')end=true;
      else if(!nx)end=true;
      else if(ftBreak(t,nx))end=true;
      else if(t.t==='p'&&t.v==='}'&&(BLK.test(toks[st].v)||toks[st].v==='{')&&!(nx.t==='id'&&/^(else|catch|finally|while)$/.test(nx.v)))end=true}
    if(!end)continue;
    const my=toks.slice(st,k+1),f=my[0],text=code.slice(prevE,my[my.length-1].e).trim();
    let kind='stmt';
    if(f.v==='function'||(f.v==='async'&&my[1]&&my[1].v==='function'))kind='fn';
    else if(f.v==='class')kind='class';
    else if(/^(const|let|var)$/.test(f.v))kind='var';
    else if(/^(import|export)$/.test(f.v))kind='mod';
    else if((f.v==='window'||f.v==='globalThis')&&my[1]&&my[1].v==='.'&&my[2]&&my[2].t==='id'&&my[3]&&my[3].v==='=')kind='win';
    const refs=ftFree(my),use=ftUse(my,helpers);   /* 見える範囲を考えた参照（関数の中だけの名前は含めない。台帳Z-295） */
    use.hcalls.forEach(n=>refs.add(n));   /* 文字で組んだHTMLの onclick="関数()" も、その関数を使っている */
    out.push({i:out.length,s:my[0].s,e:my[my.length-1].e,text,kind,names:kind==='stmt'?[]:ftNames(my,kind),refs,use,toks:my,mod:false});
    prevE=my[my.length-1].e;st=-1}
  return out}
/* HTML全体を読む：木・スクリプト・スタイル・外部の読み込み・上の階層の文・宣言の対応表 */
/* ---- 大きな「まとめの関数」（init・setup・即時関数・DOMContentLoadedの中身など）を、中の文ごとに分けて読む（台帳Z-304）。
   画面の部品を選んだ時に、その部品に関わる文（と、それが使う中の宣言）だけを入れるため。まとめの関数ごと入れると、無関係な部品の配線まで入ってしまう。
   本体が関数で、その後ろに残るのが少ない（`)();`・`});`など）ものだけが対象。中の文が5つ未満・600字未満は分けない ---- */
function ftBodyOf(A,u){
  if(u._bd!==undefined)return u._bd;
  u._bd=null;
  if(u.text.length<600||u.mod||!u.toks)return null;
  const T=u.toks;let open=-1,close=-1;
  for(let k=1;k<T.length;k++){
    if(T[k].t!=='p'||T[k].v!=='{')continue;
    const pv=T[k-1];let isFn=false;
    if(pv.v==='=>')isFn=true;
    else if(pv.t==='p'&&pv.v===')'){
      let d=0,j=k-1;for(;j>=0;j--){const x=T[j];if(x.t!=='p')continue;if(')]}'.includes(x.v))d++;else if('([{'.includes(x.v)){d--;if(d===0)break}}
      const a=T[j-1],b=T[j-2];if(a&&(a.v==='function'||(a.t==='id'&&b&&(b.v==='function'||b.v==='*'))))isFn=true}
    if(!isFn)continue;
    const c=ftClose(T,k);if(c<0)continue;
    if(T.length-1-c<=8&&(T[c].e-T[k].s)>=0.6*u.text.length){open=k;close=c;break}}
  if(open<0)return null;
  const code=A.scripts[u.si].code,body=code.slice(T[open].e,T[close].s),tail=code.slice(T[close].s,u.e);
  if(!u.text.endsWith(body+tail))return null;
  const subs=ftUnits(body,A.helpers);
  if(subs.length<5)return null;
  const loc=new Map();subs.forEach((x,i)=>x.names.forEach(n=>{if(!loc.has(n))loc.set(n,[]);loc.get(n).push(i)}));
  u._bd={head:u.text.slice(0,u.text.length-body.length-tail.length),tail,subs,loc};
  return u._bd}
/* まとめの関数uのうち、pick(中の文)が真の文と、それが使う中の宣言だけを残した複製を返す。分けても全部が残る時・何も選ばれない時はnull */
function ftSlice(A,u,pick){
  const bd=ftBodyOf(A,u);if(!bd)return null;
  const S=new Set();bd.subs.forEach((x,i)=>{if(pick(x))S.add(i)});
  if(!S.size)return null;
  for(const i of Array.from(S)){const x=bd.subs[i];if(x.kind==='var')for(const n of x.names)bd.subs.forEach((y,j)=>{if(y.refs.has(n))S.add(j)})}   /* 選ばれた文が作った変数（const 部品 = getElementById(…)）を使う文も、同じ部品の処理 */
  for(let ch=true;ch;){ch=false;for(const i of Array.from(S))for(const r of bd.subs[i].refs){const d=bd.loc.get(r);if(d)for(const j of d)if(!S.has(j)){S.add(j);ch=true}}}
  if(S.size===bd.subs.length)return null;
  const sel=Array.from(S).sort((a,b)=>a-b).map(i=>bd.subs[i]);
  const refs=new Set(),use={ids:new Set(),weak:new Set(),cls:new Set(),def:new Set(),keys:[],vars:new Set(),calls:new Set(),danger:new Set(),broad:0,dyn:0,look:0,strs:[],pre:new Set(),hcalls:new Set(),wire:0};
  for(const x of sel){for(const r of x.refs)if(!bd.loc.has(r))refs.add(r);const q=x.use;
    for(const k of ['ids','weak','cls','def','vars','calls','danger','pre','hcalls'])q[k].forEach(v=>use[k].add(v));
    use.wire+=q.wire;use.keys.push(...q.keys);use.broad+=q.broad;use.dyn+=q.dyn;use.look+=q.look;use.strs.push(...q.strs)}
  return Object.assign({},u,{text:bd.head+'\n'+sel.map(x=>x.text).join('\n')+'\n'+bd.tail,refs,use,sliced:[sel.length,bd.subs.length],_sid:undefined,_bd:undefined})}
/* まとめの関数のうち、イベントの受け口をつなぐ文が何個あるか（配線の関数かどうかの目安。分けられないなら0） */
function ftWireN(A,u){const bd=ftBodyOf(A,u);return bd?bd.subs.filter(x=>x.use.wire>0).length:0}
/* まとめの関数の中にある、名前のある関数・変数（選べるようにするため）。{host:まとめの関数の名前（無名なら''）,names:[…]} の一覧 */
function ftLocals(A){
  if(A._loc)return A._loc;const out=[];
  for(const u of A.units){if(u.text.length<600)continue;const bd=ftBodyOf(A,u);if(!bd)continue;
    const nm=[];for(const x of bd.subs)if(x.kind!=='stmt'&&x.names[0])nm.push(x.names[0]);
    if(nm.length)out.push({host:u.names[0]||'',i:u.i,names:nm})}
  return A._loc=out}
/* ---- 本体の中心にある処理（ハブ）：多くの処理から呼ばれ、呼ぶ先をたどると本体の大半に届くもの（台帳Z-304）。
   機能の一部としては含めず、「元のアプリに頼る所」として分ける。含めると、どの機能を選んでも本体の4割前後が入ってしまうため。
   決め方＝呼ばれている処理が3つ以上、かつ、そこから呼ぶ先を全部たどった大きさが、全体の10%（かつ2万字）以上。小さなアプリ（全体が6万字未満）は分けない。 ---- */
const FT_HUB={pct:0.10,min:20000,callers:3};
function ftHubs(A){
  if(A._hub)return A._hub;
  const U=A.units,n=U.length,hub=new Map();A._hub=hub;
  const tot=U.reduce((a,u)=>a+u.text.length,0);
  if(tot<FT_HUB.min*3)return hub;
  const succ=U.map(u=>{const s=new Set();for(const r of u.refs){const d=A.declMap.get(r);if(d)for(const j of d)if(j!==u.i)s.add(j)}return s});
  const callers=new Array(n).fill(0);for(const s of succ)for(const j of s)callers[j]++;
  const lim=Math.max(FT_HUB.pct*tot,FT_HUB.min);
  for(let i=0;i<n;i++){
    if(callers[i]<FT_HUB.callers)continue;
    const seen=new Set([i]),q=[i];let c=U[i].text.length;
    while(q.length){const x=q.pop();for(const y of succ[x])if(!seen.has(y)){seen.add(y);c+=U[y].text.length;q.push(y)}}
    if(c>=lim)hub.set(i,{pct:Math.round(100*c/tot),callers:callers[i]})}
  return hub}
/* 含めなかった中心の処理の「代わり」：足した先に同じ名前が無ければ、何もしない物を置く（呼んでも誤りにならない。初めて呼ばれた時だけ知らせる）。足した先に有れば、そちらを使う */
function ftHostShim(names){
  return '/* ft:host 元のアプリの中心にある処理（含めていない）。足した先に同じ名前があればそれを使い、無ければ何もしない */\n'
   +'(function(g,L){var D=new Proxy(function(){},{get:function(t,k){return k===Symbol.toPrimitive?function(){return 0}:k===\'then\'?undefined:D},apply:function(){return D},construct:function(){return D}});'
   +'L.forEach(function(k){if(k in g)return;var w=0;g[k]=new Proxy(function(){},{get:function(t,p){return p===Symbol.toPrimitive?function(){return 0}:p===\'then\'?undefined:D},'
   +'apply:function(){if(!w){w=1;try{console.warn(\'[機能コレクション] 元のアプリの \'+k+\' は、ここには無いので何もしません\')}catch(e){}}return D},construct:function(){return D}})})})(window,'+JSON.stringify(names)+');\n'}
function ftApp(src){
  const H=ftHtml(src),scripts=[],styles=[],ext=[];
  for(const a of H.all){
    if(a.tag==='script'){
      if(a.attrs.src){ext.push({kind:'script',src:a.attrs.src});continue}
      const ty=(a.attrs.type||'').toLowerCase();
      if(ty&&!/^(text\/javascript|application\/javascript|module|text\/ecmascript|application\/ecmascript)$/.test(ty))continue;
      scripts.push({node:a,code:src.slice(a.cs,a.ce),module:ty==='module'})}
    else if(a.tag==='style')styles.push({node:a,css:src.slice(a.cs,a.ce)});
    else if(a.tag==='link'&&/stylesheet/i.test(a.attrs.rel||'')&&a.attrs.href)ext.push({kind:'style',src:a.attrs.href})}
  const build=helpers=>{const us=[];scripts.forEach((sc,si)=>{for(const u of ftUnits(sc.code,helpers)){u.i=us.length;u.si=si;u.mod=sc.module;us.push(u)}});return us};
  let units=build(null);
  const helpers=new Set();
  for(const u of units)if((u.kind==='fn'||u.kind==='var')&&u.use.dyn>0&&u.use.look>0)for(const n of u.names)helpers.add(n);
  if(helpers.size)units=build(helpers);
  const declMap=new Map();
  for(const u of units)for(const n of u.names){if(!declMap.has(n))declMap.set(n,[]);declMap.get(n).push(u.i)}
  const declAll=new Set(),rules=[];
  for(const u of units)for(const n of ftDecl(u.toks))declAll.add(n);
  for(const s of styles){const rs=ftCss(s.css);for(const r of rs)if(r.k==='stmt'&&/^@import\b/i.test(r.pre)){const m=/(?:url\(\s*)?["']?([^"')\s;]+)/.exec(r.pre.replace(/^@import\s*/i,''));if(m)ext.push({kind:'style',src:m[1]})}rules.push(...rs)}
  const tt=H.all.find(a=>a.tag==='title');
  return{src,H,scripts,styles,ext,units,declMap,declAll,rules,helpers,title:tt?ftClean(src.slice(tt.cs,tt.ce).replace(/<[^>]*>/g,'')):''}}
/* ===== 機能コレクション（部品C：取り出し・パックの形・確認用の文書。台帳Z-288）=====
   `ftExtract(元のHTML,{ids:[要素のid],fns:[関数・変数の名前]})`＝選んだものとつながっているものを集めて、パックにする。
   パック＝{id,name,version,description,files:{html,css,javascript},dependencies,inputs,outputs,settings,safety,parentId,t,x}。
   `ftNorm`＝外から来たJSON（端末の保存・貼り付け・ドロップ）を検査して整える。知らないキーは`x`に残す。`ftDoc`＝確認・プレビュー用の隔離した文書。 */
const FT_V=1;
function ftSplitSel(pre){const out=[];let d=0,q='',s=0;for(let i=0;i<pre.length;i++){const c=pre[i];if(q){if(c==='\\')i++;else if(c===q)q=''}else if(c==='"'||c==="'")q=c;else if(c==='('||c==='[')d++;else if(c===')'||c===']')d--;else if(c===','&&d===0){out.push(pre.slice(s,i));s=i+1}}out.push(pre.slice(s));return out.map(x=>x.trim()).filter(Boolean)}
const ftWords=s=>String(s||'').split(/\s+/).filter(Boolean);

function ftExtract(src,sel,opt){
  opt=opt||{};sel=sel||{};
  const A=opt.app||ftApp(src),R={items:[],level:'ok'};
  const add=(lv,msg)=>{R.items.push({lv,msg});if(lv==='ng')R.level='ng';else if(lv==='warn'&&R.level==='ok')R.level='warn'};
  const nodes=[],units=new Set(),EID=new Set(),dnodes=new Set(),DID=new Set();   /* nodes＝選んだ要素（中身ごと）／dnodes＝処理が探している別の要素（外枠だけ。台帳Z-295） */
  const addNode=n=>{
    if(!n||nodes.some(m=>ftInside(n,m)))return false;
    for(let i=nodes.length-1;i>=0;i--)if(ftInside(nodes[i],n))nodes.splice(i,1);
    nodes.push(n);for(const x of A.H.all)if(x.attrs.id&&ftInside(x,n))EID.add(x.attrs.id);return true};
  for(const id of sel.ids||[]){const nd=A.H.byId.get(id);if(!nd)add('ng','選んだ要素 #'+id+' が、元のHTMLに見つからない');else if(nd.tag==='script'||nd.tag==='style')add('ng','#'+id+' はスクリプト・スタイルで、要素ではない');else addNode(nd)}
  const HUB=opt.hub===false?new Map():ftHubs(A),hosts=new Set(),touch=new Set(),isHub=i=>HUB.has(i)&&!units.has(i);   /* 本体の中心の処理は含めず、頼る所として分ける（台帳Z-304）。選んだ・「含める」にした名前は入れる */
  /* まとめの関数（init・即時関数など）は、選んだ部品に関わる文だけを入れる（spec）。まとめの関数そのものを選んだ・ほかの関数から呼ばれている時は、全部入れる */
  const spec=new Map(),cache=new Map(),localSel=[];
  const hitU=use=>{for(const id of use.ids)if(EID.has(id))return true;for(const id of use.weak)if(EID.has(id))return true;for(const pf of use.pre)for(const id of EID)if(id.startsWith(pf))return true;return false};
  /* 部品を選んだ時、それに関わる処理のうち「その部品の持ち物」だけを入れる＝触っているidの半分以上が選んだ部品のもの。ほかの部品もたくさん触る処理（画面全体を切り替える制御など）は、その部品の機能ではないので入れない（呼ばれていれば、呼ぶ先として入る） */
  const owned=use=>{const all=new Set([...use.ids,...use.weak]);let n=0;for(const x of all)if(EID.has(x))n++;return n>=all.size*0.5};
  const pickOf=sp=>x=>(sp.ids&&hitU(x.use)&&(x.use.wire>0||owned(x.use)))||x.names.some(n=>sp.names.has(n));
  const UU=i=>{const sp=spec.get(i);if(!sp)return A.units[i];if(cache.has(i))return cache.get(i);
    const sl=ftSlice(A,A.units[i],pickOf(sp));
    if(!sl){spec.delete(i);return A.units[i]}cache.set(i,sl);return sl};
  const full=i=>{spec.delete(i);cache.delete(i)};
  for(const f of [...(sel.fns||[]),...(sel.keep||[])]){const ds=A.declMap.get(f);if(ds){for(const d of ds)units.add(d)}else localSel.push(f)}
  for(const f of localSel){const lo=ftLocals(A).find(h=>h.names.includes(f));
    if(!lo){add('ng','選んだ関数・変数 '+f+' が、元のJavaScriptに見つからない');continue}
    if(units.has(lo.i)&&!spec.has(lo.i))continue;
    const sp=spec.get(lo.i)||{ids:false,names:new Set()};sp.names.add(f);spec.set(lo.i,sp);units.add(lo.i)}
  if(sel.all){const bd=A.H.all.find(a=>a.tag==='body');for(const c of(bd?bd.children:A.H.root.children))if(c.tag!=='script'&&c.tag!=='style')addNode(c);A.units.forEach(u=>units.add(u.i))}
  const badHandlers=new Set(),inl=n=>{const out=[];for(const x of A.H.all)if(ftInside(x,n))for(const k of Object.keys(x.attrs))if(/^on[a-z]+$/.test(k))out.push(x.attrs[k]);return out};
  /* つながりを、増えなくなるまでたどる */
  /* 文字として書かれた名前が、元のHTMLの要素のidと同じ（またはidの頭と同じ＝id+'v' のように後ろを足して探す）なら、その要素も探されているとみなす（外枠だけ入れる） */
  const idPre=new Map();for(const id of A.H.byId.keys())for(let k=1;k<=3;k++)if(id.length>k+1){const b0=id.slice(0,-k);if(!idPre.has(b0))idPre.set(b0,[]);idPre.get(b0).push(id)}
  const strIds=u=>{if(u._sid)return u._sid;const o=new Set();for(const x of u.use.strs)if(x.length>=2&&x.length<=40&&/^[A-Za-z_][\w-]*$/.test(x)){if(A.H.byId.has(x))o.add(x);const pr=idPre.get(x);if(pr)for(const y of pr)o.add(y)}for(const pf of u.use.pre){let c=0;for(const id of A.H.byId.keys())if(id.startsWith(pf)&&c++<40)o.add(id)}   /* 'panel-'+名前 で探すid */
    u._sid=[...o];return u._sid};
  let ch=true,guard=0;
  while(ch&&guard++<2000){
    ch=false;
    for(const u of A.units){
      if(units.has(u.i)&&!spec.has(u.i))continue;
      if(hitU(u.use)){
        if(isHub(u.i)){touch.add(u.i);continue}
        let sl=null,sp=spec.get(u.i);
        if(!sp&&owned(u.use)){units.add(u.i);ch=true;continue}   /* ほぼこの部品だけを触る処理は、そのまま入れる */
        if(u.text.length>=600){sp=sp||{ids:false,names:new Set()};sp.ids=true;sl=ftSlice(A,u,pickOf(sp))}   /* ほかの部品も触る大きな関数（配線のinitなど）は、選んだ部品に関わる文だけ */
        if(sl){spec.set(u.i,sp);cache.set(u.i,sl);units.add(u.i);ch=true}
        else if(spec.has(u.i)){full(u.i)}
        else touch.add(u.i)}}
    for(const i of Array.from(units)){
      const u=UU(i);
      for(const r of u.refs){const ds=A.declMap.get(r);if(ds)for(const d of ds){if(units.has(d)){if(spec.has(d)&&d!==i&&u.kind!=='stmt'){full(d);ch=true}}   /* 別の処理から呼ばれているまとめの関数は、全部入れる */
        else if(isHub(d))hosts.add(d);else{units.add(d);ch=true}}}
      for(const id of [...u.use.ids,...u.use.weak,...strIds(u)]){const nd=A.H.byId.get(id);if(nd&&!EID.has(id)&&!DID.has(id)&&nd.tag!=='script'&&nd.tag!=='style'){dnodes.add(nd);DID.add(id);ch=true}}}   /* 処理が探している要素は「外枠だけ」入れる。中身まで入れて、その要素を探すほかの処理も全部入れると、共有の要素（キャンバスなど）1つで本体の大半に広がるため */
    for(const i of Array.from(units))for(const id of UU(i).use.ids)if(!A.H.byId.has(id))for(const v of A.units)if(!units.has(v.i)&&v.use.def.has(id)){units.add(v.i);ch=true}   /* その要素を後から作る処理も入れる */
    for(const u of A.units)if(!units.has(u.i)&&nodes.some(n=>ftInside(A.scripts[u.si].node,n))){units.add(u.i);ch=true}   /* 取り出す要素の中に書かれたスクリプトも入れる */
    for(const v of nodes.flatMap(n=>inl(n)))v.replace(/(^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g,(_,p,nm)=>{
      if(FTK.has(nm))return;const ds=A.declMap.get(nm);
      if(ds){for(const d of ds){if(units.has(d)){if(spec.has(d)){full(d);ch=true}}else if(isHub(d))hosts.add(d);else{units.add(d);ch=true}}}
      else if(!FT_GLOBALS.has(nm)&&!A.declAll.has(nm))badHandlers.add(nm)});
    for(const u of A.units){
      if(units.has(u.i)||u.kind!=='stmt')continue;
      const ar=[...u.refs].filter(r=>A.declMap.has(r));
      if(ar.some(r=>A.declMap.get(r).some(d=>units.has(d)))&&!ar.some(r=>!A.declMap.get(r).some(d=>units.has(d)))){units.add(u.i);ch=true}}}
  const U=Array.from(units).sort((a,b)=>a-b).map(i=>UU(i));
  /* 処理が探している別の要素：外枠だけ（探されている子孫の要素は残す。それ以外の子・script・styleは入れない） */
  const dmemo=new Map(),hasDep=c=>{if(dmemo.has(c))return dmemo.get(c);const r=dnodes.has(c)||c.children.some(hasDep);dmemo.set(c,r);return r};
  const kept=new Set(),isEl=c=>c.tag!=='script'&&c.tag!=='style';
  /* 外枠にする要素の onclick="…" などは外す：ほかの機能の動作で、その関数は入っていない（足した先で、呼べずに誤りになる） */
  const noOn=t=>t.replace(/(\s)on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'$1').replace(/\s+(\/?>)$/,'$1');
  const shell=n=>{kept.add(n);if(n.attrs.id)DID.add(n.attrs.id);
    const cs=typeof n.cs==='number'?n.cs:n.e;
    if(!n.children.some(isEl))return noOn(src.slice(n.s,cs))+src.slice(cs,n.e);   /* 文字だけ・子の要素が無いものは、そのまま（開始タグの動作だけ外す） */
    return noOn(src.slice(n.s,cs))+n.children.filter(c=>isEl(c)&&hasDep(c)).map(shell).join('')+src.slice(n.ce,n.e)};
  const dtop=[...dnodes].filter(n=>![...dnodes].some(m=>m!==n&&ftInside(n,m))).sort((a,b)=>a.s-b.s);
  const dpieces=dtop.map(n=>({s:n.s,t:shell(n)}));
  /* HTML：外側のまとまりだけ。中にあるスクリプト・スタイルは別に持つので除く */
  const ord=nodes.slice().sort((a,b)=>a.s-b.s);
  const html=ord.map(n=>{
    const cut=A.H.all.filter(x=>(x.tag==='script'||x.tag==='style')&&ftInside(x,n)).map(x=>[x.s,x.e]).sort((a,b)=>b[0]-a[0]);
    let t=src.slice(n.s,n.e);for(const[a,b]of cut)t=t.slice(0,a-n.s)+t.slice(b-n.s);return{s:n.s,t:t.trim()}}).concat(dpieces).sort((a,b)=>a.s-b.s).map(x=>x.t).join('\n');
  const CLS=new Set(),TAGS=new Set();
  for(const x of A.H.all)if(nodes.some(n=>ftInside(x,n))){TAGS.add(x.tag);for(const c of ftWords(x.attrs.class))CLS.add(c)}
  for(const n of kept){TAGS.add(n.tag);for(const c of ftWords(n.attrs.class))CLS.add(c)}
  for(const u of U)u.use.cls.forEach(c=>CLS.add(c));
  /* CSS：id・クラスがつながる規則だけ。タグだけ・全体（body・html・*）の規則は入れない */
  const hitSel=pre=>{const q=ftSel(pre);for(const a of q.ids)if(EID.has(a)||DID.has(a))return true;for(const c of q.cls)if(CLS.has(c))return true;return false};
  const pickRule=r=>{
    if(r.k==='rule'){const keep=ftSplitSel(r.pre).filter(hitSel);return keep.length?{k:'rule',pre:keep.join(', '),body:r.body}:null}
    if(r.k==='at'&&r.inner){const inn=r.inner.map(pickRule).filter(Boolean);return inn.length?{k:'at',pre:r.pre,inner:inn,body:''}:null}
    return null};
  const css=[];let hasGlobal=0,hasFont=0;
  for(const r of A.rules){
    if(r.k==='rule'&&ftSplitSel(r.pre).every(s=>ftSel(s).glob&&/^(html|body|:root|\*)\b/i.test(s.trim())))hasGlobal++;
    if(r.k==='at'&&/^@font-face/i.test(r.pre))hasFont++;
    const p=pickRule(r);if(p)css.push(p)}
  let cssTxt=css.map(ftCssText).join('\n');
  const kfNames=new Set();
  cssTxt.replace(/animation(?:-name)?\s*:\s*([^;}]+)/gi,(_,v)=>{v.split(/[\s,]+/).forEach(w=>kfNames.add(w))});
  const strs=U.flatMap(u=>u.use.strs);
  for(const s of strs)for(const w of ftWords(s.replace(/[:;,]/g,' ')))kfNames.add(w);
  for(const r of A.rules)if(r.k==='at'&&/^@(-webkit-)?keyframes\b/i.test(r.pre)){const nm=r.pre.replace(/^@\S+\s*/,'').trim();if(kfNames.has(nm))css.push({k:'at',pre:r.pre,body:r.body})}
  /* CSS変数：使っているものの定義を、:root・html・body から写す */
  const defs=new Map();
  for(const r of A.rules)if(r.k==='rule'&&ftSplitSel(r.pre).some(s=>/^(:root|html|body|\*)$/i.test(s)))r.body.replace(/(--[\w-]+)\s*:\s*([^;}]+)/g,(_,a,b)=>{if(!defs.has(a))defs.set(a,b.trim())});
  const vars=new Set();
  const scanVars=t=>String(t).replace(/--[\w-]+/g,a=>{vars.add(a)});
  scanVars(css.map(ftCssText).join('\n'));scanVars(html);for(const u of U)u.use.vars.forEach(a=>vars.add(a));
  const vlist=[];let more=true;
  while(more){more=false;for(const a of Array.from(vars))if(defs.has(a)&&!vlist.some(x=>x[0]===a)){vlist.push([a,defs.get(a)]);scanVars(defs.get(a));more=true}}
  const root=vlist.length?{k:'rule',pre:':root',body:vlist.map(([a,b])=>a+':'+b).join(';')}:null;
  const cssAll=(root?[root]:[]).concat(css);
  cssTxt=cssAll.map(ftCssText).join('\n');
  for(const d of Array.from(hosts))if(units.has(d))hosts.delete(d);
  const hostL=Array.from(hosts).map(i=>({name:A.units[i].names[0]||'',kind:A.units[i].kind,pct:HUB.get(i).pct,callers:HUB.get(i).callers})).filter(h=>/^[A-Za-z_$][\w$]*$/.test(h.name)).sort((a,b)=>b.pct-a.pct);
  const jsOwn=U.map(u=>u.text).join('\n'),hostNames=hostL.map(h=>h.name).filter(n=>!U.some(u=>u.names.includes(n)));
  const js=(hostNames.length?ftHostShim(hostNames):'')+jsOwn;
  /* 入力・出力 */
  const ctl=/^(input|select|textarea|button|form)$/,inputs=[],outputs=[];
  for(const n of nodes)for(const x of A.H.all)if(ftInside(x,n)&&x.attrs.id&&ctl.test(x.tag))inputs.push({kind:'element',name:'#'+x.attrs.id,note:x.tag+(x.attrs.type?'('+x.attrs.type+')':'')});
  const looked=new Set();for(const u of U){u.use.ids.forEach(a=>looked.add(a));u.use.weak.forEach(a=>looked.add(a))}
  for(const id of looked){const nd=A.H.byId.get(id);if(nd&&!ctl.test(nd.tag))outputs.push({kind:'element',name:'#'+id,note:nd.tag})}
  const inc=new Set(U.map(u=>u.i)),names=new Set(U.flatMap(u=>u.names)),exposed=new Set();
  for(const u of A.units)if(!inc.has(u.i))for(const r of u.refs)if(names.has(r))exposed.add(r);
  for(const f of exposed)outputs.push({kind:'function',name:f,note:'外のコードから呼ばれている'});
  /* 足りないもの */
  const decl=A.declAll,unres=new Set(),calls=new Set();
  for(const u of U){u.use.calls.forEach(c=>calls.add(c))}
  for(const c of calls)if(!decl.has(c)&&!FT_GLOBALS.has(c)&&!FTK.has(c))unres.add(c);
  const deps=[],usedNames=new Set(U.flatMap(u=>[...u.refs]));
  const extS=A.ext.filter(e=>e.kind==='script');
  let maybe=false;
  for(const e of extS){
    const m=FT_LIBS.find(l=>l[0].test(e.src));
    if(m&&m[1].some(g=>usedNames.has(g)||calls.has(g))){deps.push({kind:'script',src:e.src});m[1].forEach(g=>unres.delete(g))}}
  if(unres.size&&extS.length){for(const e of extS)if(!deps.some(d=>d.src===e.src))deps.push({kind:'script',src:e.src,maybe:true});maybe=true}
  for(const e of A.ext)if(e.kind==='style')R.items.push({lv:'info',msg:'元のHTMLは外のCSS（'+ftClean(e.src,60)+'）を読んでいる。含めていない'});
  /* 安全の検査 */
  const empty=!html&&!js&&!cssTxt;
  if(empty&&R.level!=='ng')add('ng','取り出せる中身が無い（要素も、処理も、CSSも、つながらなかった）。画面の部品か関数を、もう一度選んでください');
  if(U.some(u=>u.kind==='mod'||(u.mod&&/^(import|export)\b/.test(u.text))))add('ng','import・exportを含む（モジュール形式）は、まだ取り出せない（普通の<script>で書かれたコードなら取り出せます）');
  else if(U.some(u=>u.mod))add('warn','モジュール（type="module"）のスクリプトが入っている。足した先によっては、動かないことがあります');
  const anyDef=new Set();for(const u of A.units)u.use.def.forEach(a=>anyDef.add(a));
  const incDef=new Set();for(const u of U)u.use.def.forEach(a=>incDef.add(a));
  const miss=[];for(const u of U)for(const id of u.use.ids)if(!A.H.byId.has(id)&&!incDef.has(id))miss.push(id);
  for(const id of new Set(miss))add('ng','処理が #'+id+' を探しているが、元のHTMLにも、取り出した中にも無い'+(anyDef.has(id)?'（取り出していない別の処理が作っている。その要素を作る関数も選ぶと、つながります）':''));
  for(const nm of badHandlers)add('ng','要素の onclick などが呼ぶ関数 '+nm+' が、元のJavaScriptに見つからない（その関数も選んで取り出すか、元のHTMLを確かめてください）');
  if(js&&!U.some(u=>u.mod)){try{new Function(js)}catch(e){if(!(e&&e.name==='EvalError'))add('ng','JavaScriptの文法が正しくない：'+ftClean(e&&e.message,120)+'（元のHTMLの誤りか、取り出しの途中が切れている可能性。選ぶ範囲を変えて、やり直してください）')}}
  if(unres.size)add('warn','外で定義されているかもしれない関数：'+Array.from(unres).slice(0,8).join('、')+(unres.size>8?' ほか':'')+'（取り出した中にも、元のJavaScriptの宣言にも見つからない）。本当に必要な関数なら、その関数も選んで取り出し直してください。ブラウザに最初から入っている関数なら、気にしなくて大丈夫です');
  if(deps.length)add('warn','外のライブラリ（'+deps.map(d=>ftClean(d.src,50)).join('、')+'）が要る'+(maybe?'かもしれない':'')+'。通信が止まる場所では動かない。足した先でも、同じライブラリが読み込まれている必要があります');
  const dg=new Set();for(const u of U)u.use.danger.forEach(a=>dg.add(a));
  if(dg.size)add('warn','外へ通信する・ほかを書き換えるかもしれない呼び出しがある：'+Array.from(dg).join('、')+'。意図した動きか確かめてから足してください（動作確認は、通信を止めた枠で行っています）');
  if(U.reduce((a,u)=>a+u.use.broad,0))add('warn','タグ名だけで探している処理がある（例：全部の div を探す）。足した先では、同じタグの別の要素にも効いてしまいます。id や class で探すよう直した「派生」を作ると安全です');
  const totalJs=A.units.reduce((a,u)=>a+u.text.length,0);
  if(jsOwn&&A.units.length>1&&totalJs&&jsOwn.length/totalJs>=0.5)add('warn','元のJavaScriptの大半（'+Math.round(100*jsOwn.length/totalJs)+'%）を含む。機能として分かれていない可能性が高い。計算だけの関数など、中心になるものだけを選び直してください');
  if(jsOwn&&A.units.length>1&&totalJs&&jsOwn.length/totalJs>=0.2&&jsOwn.length/totalJs<0.5)add('warn','元のJavaScriptの約'+Math.round(100*jsOwn.length/totalJs)+'%を含む。選んだものが本体の多くの処理と本当につながっているため、足した先で重くなったり、ぶつかったりするかもしれません。一部だけ使いたい時は、中心になる関数だけを選び直してください');
  if(hostNames.length)add('warn','元のアプリの中心にある処理 '+hostNames.length+' 個（'+hostNames.slice(0,6).join('、')+(hostNames.length>6?' ほか':'')+'）は、含めていない（含めると、本体の大半が入るため）。足した先に同じ名前の処理があればそれを使い、無ければ、その呼び出しは何もしません。その部分も使いたい時は、下の「含める」で選んでください');
  for(const u of U)if(u.sliced)add('info','「'+(u.names[0]||'まとめの処理')+'」は大きい（中に'+u.sliced[1]+'個の文）ので、選んだ部品に関わる'+u.sliced[0]+'個の文だけを入れた（ほかの部品の配線は含めていない）');
  if(touch.size)add('info','この部品を操作している、本体の中心の処理（'+Array.from(touch).map(i=>A.units[i].names[0]||'').filter(Boolean).slice(0,5).join('、')+'）は含めていない。足した先では、この部品の表示・切り替えを、足した側で行ってください');
  if(!js&&html&&R.level!=='ng')add('info','動きの処理が無い（見た目だけの部品）');
  if(dtop.length)add('info','処理が探している別の要素（'+Array.from(DID).slice(0,8).map(a=>'#'+a).join('、')+(DID.size>8?' ほか':'')+'）は、外枠だけ入れた（中身・ほかの処理は入れていない）。足した先で本当にその要素を使わせたい時は、その要素を選んで取り出す');
  if(hasGlobal)add('info','全体にかかる規則（body・html・*）'+hasGlobal+'個は、ほかへ影響するので含めていない');
  if(hasFont)add('info','@font-face（フォント）は含めていない');
  const keys=[];for(const u of U)for(const k of u.use.keys)if(!keys.some(x=>x.kind===k.kind&&x.key===k.key))keys.push(k);
  if(keys.length)add('info','保存に使うキー：'+keys.map(k=>k.key).join('、')+'（足す時、足した先の同じ名前の保存を書き換えないよう、名前を付け替えます）');
  const name=ftClean((sel.name)||(sel.ids&&sel.ids[0])||(sel.fns&&sel.fns[0])||'機能',40);
  const pack={id:'',name,version:1,description:ftClean(sel.description||'',200),files:{html,css:cssTxt,javascript:js},dependencies:deps,
    inputs,outputs,host:hostL,settings:{storage:keys,cssVars:vlist.map(([a,b])=>({name:a,value:b}))},
    safety:{level:R.level,items:R.items,t:Date.now()},parentId:'',source:{title:A.title,ids:ftSet(EID),fns:ftSet(names)},t:Date.now(),x:{}};
  return{ok:R.level!=='ng',pack,report:R,stats:{units:U.length,all:A.units.length,jsLen:jsOwn.length,totalJs,ids:EID.size,dep:dnodes.size,host:hostL.length,touch:touch.size}}}

/* ---- 外から来たパックを検査して整える（端末の保存・貼り付け・ドロップ）。知らないキーは x に残す ---- */
function ftNorm(raw){
  let o=raw;
  if(typeof raw==='string'){try{o=JSON.parse(raw)}catch(_){return{ok:false,why:'JSONとして読めない'}}}
  if(!o||typeof o!=='object'||Array.isArray(o))return{ok:false,why:'機能のJSONではない'};
  const f=o.files&&typeof o.files==='object'?o.files:null;
  if(!f)return{ok:false,why:'files（html・css・javascript）が無い'};
  const s=k=>typeof f[k]==='string'?f[k]:'';
  if(!s('html').trim()&&!s('css').trim()&&!s('javascript').trim())return{ok:false,why:'中身が空'};
  const arr=v=>Array.isArray(v)?v.filter(q=>q&&typeof q==='object'):[];
  const known=['id','name','version','description','files','dependencies','inputs','outputs','host','settings','safety','parentId','t','source','x','v'];
  const x=Object.assign({},o.x&&typeof o.x==='object'?o.x:{});for(const k of Object.keys(o))if(!known.includes(k))x[k]=o[k];
  const st=o.settings&&typeof o.settings==='object'?o.settings:{},sf=o.safety&&typeof o.safety==='object'?o.safety:{};
  const fx={};if(f&&typeof f==='object')for(const k of Object.keys(f))if(!['html','css','javascript'].includes(k))fx[k]=f[k];
  return{ok:true,pack:{id:typeof o.id==='string'&&/^f[a-z0-9]{4,24}$/.test(o.id)?o.id:'',name:ftClean(o.name,40)||'機能',version:Number.isFinite(+o.version)&&+o.version>=1?Math.floor(+o.version):1,description:ftClean(o.description,200),
    files:Object.assign(fx,{html:s('html'),css:s('css'),javascript:s('javascript')}),dependencies:arr(o.dependencies),inputs:arr(o.inputs),outputs:arr(o.outputs),host:arr(o.host),
    settings:Object.assign({},st,{storage:arr(st.storage),cssVars:arr(st.cssVars)}),
    safety:Object.assign({},sf,{level:/^(ok|warn|ng)$/.test(sf.level)?sf.level:'warn',items:arr(sf.items),t:+sf.t||0}),
    parentId:typeof o.parentId==='string'&&/^f[a-z0-9]{4,24}$/.test(o.parentId)?o.parentId:'',source:o.source&&typeof o.source==='object'?o.source:{},t:+o.t||0,x}}}
const ftNewId=used=>{let id;do{id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}while(used&&used.has(id));return id};
/* 確認・プレビュー用の隔離した文書。外への通信を止め（CSP）、枠の中の誤りを親へ知らせる */
function ftErrShim(){
  function send(m,l){try{parent.postMessage({ft:1,m:String(m).slice(0,300),l:l|0,p:window.__ftp|0},'*')}catch(e){}};
  window.addEventListener('error',function(e){send(e.message||'error',e.lineno);try{e.preventDefault()}catch(x){}});
  window.addEventListener('unhandledrejection',function(e){send('Promise: '+(e.reason&&e.reason.message||e.reason),0);try{e.preventDefault()}catch(x){}});
}
/* 動かす確認で、枠の中の部品を実際に操作する：入力欄を変え、ボタンを押し、スイッチを切り替える（枠の中だけ。外へは出ない）。
   誤りは`__ftp=1`の印つきで親へ知らせる＝読み込み時の誤り（動かない）と、操作した時の誤り（元のアプリの状態が要るかもしれない）を分けるため */
function ftProbe(){
  window.__ftp=1;var n=0;
  function fire(el,t){try{el.dispatchEvent(new Event(t,{bubbles:true}))}catch(e){}}
  function all(s){return Array.prototype.slice.call(document.querySelectorAll(s)).slice(0,300)}
  all('input,select,textarea').forEach(function(el){
    var ty=String(el.type||'').toLowerCase();n++;
    try{
      if(ty==='checkbox'||ty==='radio'){el.checked=!el.checked;fire(el,'input');fire(el,'change')}
      else if(ty==='range'||ty==='number'){var mn=+el.min||0,mx=el.max===''?mn+10:+el.max;el.value=mn+(mx-mn)/2;fire(el,'input');fire(el,'change')}
      else if(el.tagName==='SELECT'){for(var i=0;i<Math.min(el.options.length,6);i++){el.selectedIndex=i;fire(el,'input');fire(el,'change')}}
      else if(ty==='text'||ty==='search'||ty===''||el.tagName==='TEXTAREA'){el.value='a';fire(el,'input');fire(el,'change')}
    }catch(e){}});
  all('button,[onclick],summary,[role=button]').forEach(function(el){n++;try{el.click()}catch(e){}});
  try{parent.postMessage({ft:2,n:n},'*')}catch(e){}
}
function ftDoc(pack,opt){
  opt=opt||{};
  const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; media-src data: blob:; font-src data:; base-uri \'none\'; form-action \'none\'">';
  const shim='<script>('+ftErrShim.toString().replace(/\n\s*/g,' ')+')()<\/script>';
  const f=pack.files;
  const safe=t=>String(t).replace(/<\/script/gi,'<\\/script');
  return'<!doctype html><html><head><meta charset="utf-8">'+csp+shim+(opt.pre||'')+'<style>'+String(f.css).replace(/<\/style/gi,'<\\/style')+'</style></head><body>'+f.html+(f.javascript?'<script>'+safe(f.javascript)+'\n<\/script>':'')+(opt.probe?'<script>window.addEventListener("load",function(){setTimeout(function(){('+ftProbe.toString().replace(/<\/script/gi,'<\\/script')+')()},300)})<\/script>':'')+'</body></html>'}
/* ===== 機能コレクション（部品D：移す・衝突の検査・名前の付け替え・派生。台帳Z-288）=====
   最優先の約束：**移した先のHTMLの文字は、1文字も変えない**（足すだけ）。足した部分は `<!-- ft:begin 印 … -->`〜`<!-- ft:end 印 … -->` で囲み、`ftUnport` で外すと、元のHTMLとバイトまで一致する（足すたびに確かめ、一致しなければ足さない）。
   ぶつかるもの（要素のid・クラス名・関数／変数名・保存のキー・CSS変数・keyframes）は、パック側だけを一貫して付け替える（先方は触らない）。付け替えで直せないものがあれば、足さずに止める。
   パックのCSSは、足す時に `[data-feature="印"]` の下へ閉じ込める（先方のほかの要素の見た目を変えない）。 */
const ftEsc=s=>String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const ftRw=(map,k)=>Object.prototype.hasOwnProperty.call(map,k)?map[k]:k;
/* パック・移し先の「持っている名前」を集める */
function ftInfo(files,app){
  const I={ids:new Set(),cls:new Set(),names:new Set(),keys:new Set(),vars:new Set(),kf:new Set(),libs:new Set(),calls:new Set(),looks:new Set()};
  const A=app||ftApp('<!doctype html><html><head><style>'+files.css+'</style></head><body>'+files.html+'<script>'+String(files.javascript).replace(/<\/script/gi,'<\\/script')+'\n<\/script></body></html>');
  for(const a of A.H.all){if(a.attrs.id)I.ids.add(a.attrs.id);ftWords(a.attrs.class).forEach(c=>I.cls.add(c))}
  for(const u of A.units){u.names.forEach(n=>I.names.add(n));u.use.def.forEach(d=>I.ids.add(d));u.use.cls.forEach(c=>I.cls.add(c));u.use.keys.forEach(k=>I.keys.add(k.key));u.use.calls.forEach(c=>I.calls.add(c));u.use.ids.forEach(c=>I.looks.add(c))}
  const rec=rs=>{for(const r of rs){
    if(r.k==='rule'){const q=ftSel(r.pre);q.cls.forEach(c=>I.cls.add(c));r.body.replace(/(--[\w-]+)\s*:/g,(_,a)=>{I.vars.add(a)})}
    else if(r.k==='at'){if(/^@(-webkit-)?keyframes\b/i.test(r.pre))I.kf.add(r.pre.replace(/^@\S+\s*/,'').trim());if(r.inner)rec(r.inner)}}};
  rec(A.rules);for(const e of A.ext)if(e.kind==='script')I.libs.add(e.src);
  I.app=A;return I}
const ftPick=(old,taken)=>{let n=2;while(taken.has(old+'_'+n))n++;const v=old+'_'+n;taken.add(v);return v};
/* 衝突の検査と、付け替えの計画 */
function ftPlan(pack,targetApp){
  const P=ftInfo(pack.files),T=ftInfo(null,targetApp),conf=[],map={ids:{},cls:{},names:{},keys:{},vars:{},kf:{}};
  const taken=new Set([...T.ids,...T.cls,...T.names,...T.keys,...T.vars,...T.kf,...P.ids,...P.cls,...P.names,...P.keys,...P.vars,...P.kf]);
  const hit=(kind,set,tset,label,tgt)=>{for(const x of ftSet(set))if(tset.has(x)){const nw=ftPick(x,taken);tgt[x]=nw;conf.push({kind,name:x,auto:true,to:nw,note:label+'：移す側を '+nw+' に付け替える'})}};
  hit('id',P.ids,T.ids,'同じid',map.ids);
  hit('class',P.cls,T.cls,'同じクラス名',map.cls);
  const pn=new Set([...P.names].filter(n=>T.names.has(n)||FT_GLOBALS.has(n)));hit('name',pn,new Set([...pn]),'同じ関数・変数名',map.names);
  hit('key',P.keys,T.keys,'同じ保存キー',map.keys);
  hit('var',P.vars,T.vars,'同じCSS変数',map.vars);
  hit('keyframes',P.kf,T.kf,'同じアニメーション名',map.kf);
  /* 先方の機能を使っている（つなぎ）：意図したものか、見せる */
  for(const c of ftSet(P.calls))if(!P.names.has(c)&&T.names.has(c)&&!FT_GLOBALS.has(c))conf.push({kind:'use',name:c,auto:true,note:'移す側が、先方の関数 '+c+' を呼ぶ（つながる）'});
  for(const i of ftSet(P.looks))if(!P.ids.has(i)&&T.ids.has(i))conf.push({kind:'use',name:'#'+i,auto:true,note:'移す側が、先方の要素 #'+i+' を探す（つながる）'});
  for(const d of pack.dependencies||[])if(d&&d.kind==='script'&&d.src&&!T.libs.has(d.src))conf.push({kind:'lib',name:d.src,auto:true,note:'ライブラリが先方に無い：<script>を足す（通信が止まる所では動かない）'});
  const eval_=/\b(eval|with)\s*[(\s]|new\s+Function\b/.test(pack.files.javascript);
  if(eval_&&Object.keys(map.names).length)conf.push({kind:'name',name:'eval',auto:false,note:'eval・with・new Function があり、名前を安全に付け替えられない'});
  return{conf,map,blocked:conf.some(c=>!c.auto),P,T}}
/* ---- 付け替え（字句を読んで置き換える。文字列・コメントの中を壊さない）---- */
function ftRwJs(js,m){
  const ed=[],idm=m.ids||{},cm=m.cls||{},nm=m.names||{},km=m.keys||{},vm=m.vars||{},warn=new Set();
  const rwCls=v=>v.replace(/[^\s]+/g,w=>ftRw(cm,w));
  const rwSel=v=>v.replace(/(\[[^\]]*\]|"[^"]*"|'[^']*')|#([\w\u0080-\uffff-]+)|\.([\w\u0080-\uffff-]+)/g,(a,q,i,c)=>q?q:i!=null?'#'+ftRw(idm,i):'.'+ftRw(cm,c));
  const rwAny=v=>v.replace(/(^|[^\w-])(id|for)(\s*=\s*\\?["'])([^"'\\]+)/g,(a,p0,k,e,x)=>p0+k+e+ftRw(idm,x)).replace(/(^|[^\w-])class(\s*=\s*\\?["'])([^"'\\]+)/g,(a,p0,e,x)=>p0+'class'+e+rwCls(x)).replace(/(^|[^\w-])href(\s*=\s*\\?["']#)([^"'\\]+)/g,(a,p0,e,x)=>p0+'href'+e+ftRw(idm,x)).replace(/--[\w-]+/g,a=>ftRw(vm,a));
  const strEd=(js2,s,e,v,ctx)=>{
    let w=v;
    if(ctx==='id'||ctx==='attrid')w=ftRw(idm,w);else if(ctx==='sel')w=rwSel(w);else if(ctx==='cls')w=rwCls(w);else if(ctx==='key')w=ftRw(km,w);
    w=rwAny(w);if(w!==v)ed.push({s,e,t:w});if(Object.prototype.hasOwnProperty.call(nm,v))warn.add(v)};
  const ctxOf=(arr,k)=>{
    const p=arr[k-1];
    if(p&&/^\+?=$/.test(p.v)&&arr[k-2]&&arr[k-2].v==='className')return'cls';
    if(p&&p.v==='='&&arr[k-2]&&arr[k-2].v==='id'&&arr[k-3]&&arr[k-3].v==='.')return'attrid';
    if(p&&p.v===','&&arr[k-2]&&arr[k-2].t==='str'&&arr[k-3]&&arr[k-3].v==='('&&arr[k-4]&&arr[k-4].v==='setAttribute')return arr[k-2].v==='class'?'cls':arr[k-2].v==='id'?'attrid':'';
    let j=k-1;while(j>=1&&arr[j].v===','&&arr[j-1].t==='str')j-=2;
    if(j>=1&&arr[j].v==='('&&arr[j-1].t==='id'){
      const f=arr[j-1].v,o=arr[j-2]&&(arr[j-2].v==='.'||arr[j-2].v==='?.')?arr[j-3]&&arr[j-3].v:'';
      if(f==='getElementById')return'id';
      if(/^(querySelector|querySelectorAll|closest|matches)$/.test(f))return'sel';
      if(/^(\$|\$\$|jQuery)$/.test(f))return/^[#.\[]|[\s>+~]/.test(arr[k].v)?'sel':'id';
      if(/^(add|remove|toggle|contains|replace)$/.test(f)&&o==='classList')return'cls';
      if(f==='getElementsByClassName')return'cls';
      if(/^(setItem|getItem|removeItem)$/.test(f)&&/^(localStorage|sessionStorage)$/.test(o||''))return j===k-1?'key':'';
      return''}
    return''};
  const walk=arr=>{
    const st=[];
    for(let k=0;k<arr.length;k++){
      const t=arr[k],p=arr[k-1],n1=arr[k+1];
      if(t.t==='p'){if('([{'.includes(t.v))st.push(t.v);else if(')]}'.includes(t.v))st.pop();continue}
      if(t.t==='str'){if(js[t.e-1]===js[t.s])strEd(js,t.s+1,t.e-1,t.v,ctxOf(arr,k));continue}
      if(t.t==='tpl'){
        walk(t.sub);
        const a=t.s+1,b=t.e-1;let pos=a;const segs=[];
        for(const[x,y]of t.spans){segs.push([pos,x]);pos=y}segs.push([pos,b]);
        for(const[x,y]of segs)if(y>x)strEd(js,x,y,js.slice(x,y),'');
        continue}
      if(t.t!=='id'||!Object.prototype.hasOwnProperty.call(nm,t.v))continue;
      if(p&&(p.v==='.'||p.v==='?.'))continue;
      const top=st[st.length-1],pk=p&&(p.v==='{'||p.v===',');
      if(pk&&n1&&n1.v===':'&&top==='{')continue;
      if(pk&&top==='{'&&n1&&n1.v==='('){const c=ftClose(arr,k+1);if(c>0&&arr[c+1]&&arr[c+1].v==='{')continue}
      if(pk&&top==='{'&&n1&&(n1.v===','||n1.v==='}')){ed.push({s:t.s,e:t.e,t:t.v+':'+nm[t.v]});continue}
      ed.push({s:t.s,e:t.e,t:nm[t.v]})}};
  walk(ftTok(js,0));
  ed.sort((a,b)=>b.s-a.s);let out=js;for(const e of ed)out=out.slice(0,e.s)+e.t+out.slice(e.e);
  return{js:out,warn:Array.from(warn)}}
function ftRwCss(css,m){
  const idm=m.ids||{},cm=m.cls||{},vm=m.vars||{},km=m.kf||{};
  if(![idm,cm,vm,km].some(o=>Object.keys(o).length))return css;
  const sel=pre=>pre.replace(/(\[[^\]]*\]|"[^"]*"|'[^']*')|#([\w\u0080-\uffff-]+)|\.([\w\u0080-\uffff-]+)/g,(a,q,i,c)=>q?q:i!=null?'#'+ftRw(idm,i):'.'+ftRw(cm,c));
  const body=b=>b.replace(/--[\w-]+/g,a=>ftRw(vm,a)).replace(/url\(\s*#([\w-]+)\s*\)/g,(a,i)=>'url(#'+ftRw(idm,i)+')').replace(/(animation(?:-name)?\s*:\s*)([^;}]+)/gi,(a,h,v)=>h+v.replace(/[^\s,]+/g,w=>ftRw(km,w)));
  const rec=rs=>rs.map(r=>{
    if(r.k==='rule')return{k:'rule',pre:sel(r.pre),body:body(r.body)};
    if(r.k==='at'&&r.inner)return{k:'at',pre:r.pre,inner:rec(r.inner),body:''};
    if(r.k==='at'&&/^@(-webkit-)?keyframes\b/i.test(r.pre))return{k:'at',pre:r.pre.replace(/^(@\S+\s*)(.*)$/,(a,h,n)=>h+ftRw(km,n.trim())),body:r.body};
    return r});
  return rec(ftCss(css)).map(ftCssText).join('\n')}
function ftRwHtml(html,m){
  const idm=m.ids||{},cm=m.cls||{},nm=m.names||{},vm=m.vars||{};
  if(![idm,cm,nm,vm].some(o=>Object.keys(o).length))return html;
  const H=ftHtml(html),ed=[],idl=new Set(['for','list','form','aria-labelledby','aria-describedby','aria-controls','aria-owns']);
  for(const n of H.all){
    const tag=html.slice(n.s,n.cs);
    const out=tag.replace(/(\s)([^\s"'=<>\/]+)(\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g,(a,sp,k,eq,d,s,u)=>{
      const v=d!=null?d:s!=null?s:u,q=d!=null?'"':s!=null?"'":'';let w=v;const kk=k.toLowerCase();
      if(kk==='id')w=ftRw(idm,v);
      else if(kk==='class')w=v.replace(/[^\s]+/g,x=>ftRw(cm,x));
      else if(idl.has(kk))w=v.replace(/[^\s]+/g,x=>ftRw(idm,x));
      else if(kk==='href'&&v[0]==='#')w='#'+ftRw(idm,v.slice(1));
      else if(kk==='style')w=v.replace(/--[\w-]+/g,x=>ftRw(vm,x));
      else if(/^on[a-z]+$/.test(kk))w=ftRwJs(v,{names:nm,ids:idm,cls:cm,vars:vm}).js;
      return w===v?a:sp+k+eq+q+w+q});
    if(out!==tag)ed.push({s:n.s,e:n.cs,t:out})}
  ed.sort((a,b)=>b.s-a.s);let o=html;for(const e of ed)o=o.slice(0,e.s)+e.t+o.slice(e.e);return o}
/* パックに付け替えをかけた複製を返す */
function ftApplyMap(pack,map){
  const j=ftRwJs(pack.files.javascript,map),p=JSON.parse(JSON.stringify(pack));
  p.files.html=ftRwHtml(pack.files.html,map);p.files.css=ftRwCss(pack.files.css,map);p.files.javascript=j.js;
  return{pack:p,warn:j.warn}}
/* ---- CSSを印の下に閉じ込める ---- */
function ftScope(css,mark,hasHtml){
  const w='[data-feature="'+mark+'"]';
  const sel=s=>{s=s.trim();if(hasHtml&&/^(:root|html|body)$/i.test(s))return w;if(hasHtml&&/^(html|body)\s/i.test(s))return w+s.replace(/^\S+/,'');return w+' '+s};
  const rec=rs=>rs.map(r=>{
    if(r.k==='rule')return{k:'rule',pre:ftSplitSel(r.pre).map(sel).join(', '),body:r.body};
    if(r.k==='at'&&r.inner)return{k:'at',pre:r.pre,inner:rec(r.inner),body:''};
    return r});
  return rec(ftCss(css)).map(ftCssText).join('\n')}
/* ---- 移す：先方のHTMLに、囲んだ部分を足すだけ ---- */
const ftBegin=(m,k)=>'<!-- ft:begin '+m+' '+k+' -->',ftEnd=(m,k)=>'<!-- ft:end '+m+' '+k+' -->';
function ftUnport(html,mark){return html.replace(new RegExp('\\n<!-- ft:begin '+ftEsc(mark)+' (\\w+) -->[\\s\\S]*?<!-- ft:end '+ftEsc(mark)+' \\1 -->\\n','g'),'')}
function ftMarkOf(html,id){let m=id||'fx',n=1;while(html.includes('ft:begin '+m+' ')||html.includes('data-feature="'+m+'"')){n++;m=(id||'fx')+'.'+n}return m}
function ftPort(pack,target,opt){
  opt=opt||{};
  if(!pack||!pack.files)return{ok:false,why:'パックが読めない'};
  if(pack.safety&&pack.safety.level==='ng'&&!opt.force)return{ok:false,why:'動かないと検査された機能は、足せない（中身を直して、もう一度検査する）'};
  const A=ftApp(target),plan=ftPlan(pack,A);
  if(plan.blocked)return{ok:false,why:'ぶつかりを自動で直せないので、足さない',plan};
  const ap=ftApplyMap(pack,plan.map),f=ap.pack.files,mark=ftMarkOf(target,pack.id),hasHtml=!!f.html.trim();
  let head='',body='';
  for(const d of ap.pack.dependencies||[])if(d&&d.kind==='script'&&d.src&&!plan.T.libs.has(d.src))head+='<script src="'+String(d.src).replace(/"/g,'&quot;')+'" data-feature="'+mark+'"><\/script>\n';
  if(f.css.trim())head+='<style data-feature="'+mark+'">\n'+ftScope(f.css,mark,hasHtml)+'\n</style>\n';
  if(hasHtml)body+='<div data-feature="'+mark+'" style="display:contents">\n'+f.html+'\n</div>\n';
  if(f.javascript.trim())body+='<script data-feature="'+mark+'">\n'+f.javascript.replace(/<\/script/gi,'<\\/script')+'\n<\/script>\n';
  if(!head&&!body)return{ok:false,why:'足す中身が無い'};
  const hd=A.H.all.find(a=>a.tag==='head'),bd=A.H.all.find(a=>a.tag==='body');
  const hp=head?(hd?hd.ce:bd?bd.s:0):-1,bp=body?(bd?bd.ce:A.H.root.ce):-1;
  const ins=[];if(head)ins.push({p:hp,t:'\n'+ftBegin(mark,'head')+'\n'+head+ftEnd(mark,'head')+'\n'});if(body)ins.push({p:bp,t:'\n'+ftBegin(mark,'body')+'\n'+body+ftEnd(mark,'body')+'\n'});
  ins.sort((a,b)=>b.p-a.p);let out=target;for(const x of ins)out=out.slice(0,x.p)+x.t+out.slice(x.p);
  if(ftUnport(out,mark)!==target)return{ok:false,why:'元のHTMLを変えずに足せることを確かめられなかったので、足さない'};
  return{ok:true,html:out,mark,plan,warn:ap.warn}}
/* ---- 検査（今のパックの中身だけを見直す）：派生して直した後の再検査 ---- */
function ftCheck(pack){
  const f=pack.files,src='<!doctype html><html><head><style>'+f.css+'</style></head><body>'+f.html+'<script>'+String(f.javascript).replace(/<\/script/gi,'<\\/script')+'\n<\/script></body></html>';
  const A=ftApp(src);
  /* 全部を選ぶ：この検査は「このパックだけで動くか」を見る */
  const r=ftExtract(src,{all:true},{app:A});
  const items=r.report.items.filter(x=>!/^全体にかかる規則|^@font-face|^保存に使う|^元のJavaScriptの大半/.test(x.msg));
  let level='ok';for(const x of items){if(x.lv==='ng')level='ng';else if(x.lv==='warn'&&level==='ok')level='warn'}
  return{level,items}}
/* ---- 派生：元は変えず、新しいidの別の版を作る ---- */
function ftDerive(pack,edit,used){
  const p=JSON.parse(JSON.stringify(pack));
  p.id=ftNewId(used);p.parentId=pack.id||'';p.version=(Number(pack.version)||1)+1;p.t=Date.now();
  if(edit){if(edit.name!=null)p.name=ftClean(edit.name,40)||p.name;if(edit.description!=null)p.description=ftClean(edit.description,200);
    for(const k of['html','css','javascript'])if(typeof edit[k]==='string')p.files[k]=edit[k];
    for(const k of['inputs','outputs','dependencies'])if(Array.isArray(edit[k]))p[k]=edit[k]}
  const c=ftCheck(p);p.safety={level:c.level,items:c.items,t:Date.now()};return p}
/* ===== 機能コレクション（部品E：この端末への保存・動作確認。台帳Z-288）=====
   保存：この端末の `am_featurepacks` だけ（作品・Undo・保存・メモ・ビジュアルプログラミングの保存には入れない）。
   形：{v,packs:[{id,name,version,description,files:{html,css,javascript},dependencies,inputs,outputs,settings,safety,parentId,source,t,…}],…}
   版`v`と、知らないキー（全体も項目ごとも）は捨てずに書き戻す。読めない中身は消さず `am_featurepacks_bad` へ写す。**決め打ちの上限は置かない**（端末が覚えきれない時は、その場だけ使えると知らせる）。
   これは本体の作品の保存形式（`ser`／`PROJ`）とは別。モードの部品（`am_modeparts`）の保存とも別。 */
const FTC={LS:'am_featurepacks',LSB:'am_featurepacks_bad',V:1,v:1,list:[],x:{},err:0,loaded:false,skipped:0,
  sel:{ids:new Set(),fns:new Set(),keep:new Set()},res:null,run:null,cur:null,tab:'info',port:null,edit:null,undo:null,msg:'',busy:false,ac:null,root:null,pvSeq:0,del:null};
function ftLoad(){
  if(FTC.loaded)return;FTC.loaded=true;
  let raw=null;try{raw=localStorage.getItem(FTC.LS)}catch(_){return}
  if(raw==null||raw==='')return;
  let o=null;try{o=JSON.parse(raw)}catch(_){o=null}
  if(!o||typeof o!=='object'||!Array.isArray(o.packs)){try{localStorage.setItem(FTC.LSB,raw)}catch(_){}FTC.skipped=-1;return}   /* 読めない中身は、消さずに別のキーへ残す */
  FTC.v=Number.isFinite(+o.v)&&+o.v>0?+o.v:1;
  for(const k of Object.keys(o))if(k!=='v'&&k!=='packs')FTC.x[k]=o[k];
  const used=new Set();
  for(const q of o.packs){
    const r=ftNorm(q);if(!r.ok){FTC.skipped++;continue}
    const p=r.pack;if(!p.id||used.has(p.id))p.id=ftNewId(used);used.add(p.id);FTC.list.push(p)}
  if(FTC.skipped>0){try{localStorage.setItem(FTC.LSB,raw)}catch(_){}}}
function ftSave(){
  const body=Object.assign({},FTC.x,{v:FTC.v,packs:FTC.list.map(p=>Object.assign({},p.x,{id:p.id,name:p.name,version:p.version,description:p.description,files:p.files,dependencies:p.dependencies,inputs:p.inputs,outputs:p.outputs,settings:p.settings,safety:p.safety,parentId:p.parentId,source:p.source,t:p.t}))});
  try{localStorage.setItem(FTC.LS,JSON.stringify(body));FTC.err=0;return true}catch(_){FTC.err=1;return false}}
const ftUsed=()=>new Set(FTC.list.map(p=>p.id));
const ftById=id=>FTC.list.find(p=>p.id===id)||null;
/* コレクションへ入れる（外から来たものは、必ず検査し直す＝書かれた安全の印を信用しない） */
function ftAdd(pack,opt){
  opt=opt||{};const p=JSON.parse(JSON.stringify(pack));
  p.id=ftNewId(ftUsed());p.t=Date.now();
  if(!opt.keepSafety){const c=ftCheck(p);p.safety={level:c.level,items:c.items,t:Date.now(),run:'未実行'}}
  FTC.list.push(p);const ok=ftSave();return{pack:p,saved:ok}}
/* 隔離した枠で、実際に動かして誤りが出ないかを見る（約0.7秒）。外のライブラリが要るものは、通信が止まるので省く */
function ftSmoke(pack){
  return new Promise(res=>{
    if((pack.dependencies||[]).some(d=>d&&d.src))return res({skipped:'外のライブラリが要るので、動かす確認は省いた',errs:[]});
    if(!pack.files.html.trim()&&!pack.files.javascript.trim())return res({skipped:'動かす中身が無い',errs:[]});
    const fr=document.createElement('iframe'),errs=[],perrs=[];let probed=-1;
    fr.setAttribute('sandbox','allow-scripts');fr.setAttribute('aria-hidden','true');fr.tabIndex=-1;
    fr.style.cssText='position:fixed;left:-9999px;top:0;width:480px;height:320px;border:0';
    let done=false;
    const fin=()=>{if(done)return;done=true;removeEventListener('message',on);try{fr.remove()}catch(_){}res({errs,perrs,probed})};
    const on=e=>{if(e.source!==fr.contentWindow)return;const d=e.data;if(!d)return;
      if(d.ft===2){probed=Number.isFinite(+d.n)?+d.n:0;setTimeout(fin,300);return}   /* 操作を終えた知らせ */
      if(d.ft!==1||typeof d.m!=='string')return;const a=d.p?perrs:errs;if(a.length<20)a.push({m:d.m.slice(0,200),l:Number.isFinite(+d.l)?+d.l:0})};
    addEventListener('message',on);
    fr.addEventListener('load',()=>setTimeout(fin,2500));   /* 操作を終えた知らせが来なかった時の保険 */
    setTimeout(fin,5000);
    const pre=typeof partShim==='function'?'<script>('+partShim.toString().replace(/\n\s*/g,' ')+')()<\/script>':'';
    fr.srcdoc=ftDoc(pack,{pre,probe:true});document.body.appendChild(fr)})}
/* 検査の結果（読んだだけの検査＋動かした結果）をまとめる */
function ftMerge(rep,run){
  const items=rep.items.slice();let level=rep.level;
  if(run&&run.errs&&run.errs.length){for(const e of run.errs.slice(0,5))items.push({lv:'ng',msg:'動かすと誤りが出た：'+ftClean(e.m,120)});level='ng'}
  else if(run&&run.skipped)items.push({lv:'info',msg:run.skipped});
  else if(run){
    items.push({lv:'info',msg:'隔離した枠で動かして、読み込みの誤りは出なかった'+(run.probed>0?'。部品を'+run.probed+'個、実際に操作（押す・変える）して確かめた':'')});
    if(run.perrs&&run.perrs.length){const u=Array.from(new Set(run.perrs.map(e=>ftClean(e.m,80))));items.push({lv:'warn',msg:'部品を操作すると誤りが出る所がある（'+run.perrs.length+'回）：'+u.slice(0,3).join(' ／ ')+'。元のアプリの状態（選んでいる絵など）が要る部分かもしれません。足した先で、その部分は使わないか、必要な処理も一緒に選んでください'});if(level==='ok')level='warn'}}
  return{level,items}}
const ftLv={ok:'✔ 使える',warn:'⚠ 警告あり',ng:'✖ 動かない（保存・使用できない）'};
/* ---- 出す・入れる ---- */
const ftJson=p=>JSON.stringify(Object.assign({},p.x,{id:p.id,name:p.name,version:p.version,description:p.description,files:p.files,dependencies:p.dependencies,inputs:p.inputs,outputs:p.outputs,settings:p.settings,safety:p.safety,parentId:p.parentId,source:p.source,t:p.t}),null,1);
function ftImportText(text,label){
  const r=ftNorm(text);
  if(!r.ok)return{ok:false,msg:(label||'読み込み')+'できません：'+r.why};
  const a=ftAdd(r.pack);FTC.cur=a.pack.id;
  return{ok:true,pack:a.pack,msg:'コレクションに足しました：'+a.pack.name+'（検査し直した結果：'+ftLv[a.pack.safety.level]+'）'+(a.saved?'':'。この端末に保存しきれなかったので、開いている間だけ使えます')}}
function ftImportFile(f){
  const rd=new FileReader();
  rd.onload=()=>{const r=ftImportText(String(rd.result||''),f.name||'ファイル');FTC.msg=r.msg;if(typeof ftRender==='function')ftRender()};
  rd.onerror=()=>{FTC.msg='ファイルを読めませんでした';if(typeof ftRender==='function')ftRender()};
  rd.readAsText(f)}
/* ===== 機能コレクション（部品F：画面。台帳Z-288）=====
   ビジュアルプログラミングの上の列は変えず（ボタンの数を増やさない）、その下に畳んだ枠 `#ftBox` を1つ足す。
   階層：アプリ全体（開いているHTML）→ 機能の一覧 → 機能のブロック（要素・関数）→ 内部の処理（その部品を探している処理の行）。
   ①左＝**いまのアプリの機能**（ビジュアルプログラミングで開いているHTML。読むだけで、ここからは変わらない）／②右＝**コレクション**（この端末の保存。元のアプリとは別）。
   コレクションの中を直す＝「派生」（別の版として保存。元は残る）。移した先で直しても、コレクションの元は変わらない（足す時にパックを複製してから付け替える）。
   画面の文字は、必ず textContent で出す（HTMLとして解釈しない）。 */
const ftE=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
function ftBtn(label,fn,aria,cls){const b=ftE('button','ftb'+(cls?' '+cls:''),label);b.type='button';if(aria)b.setAttribute('aria-label',aria);b.onclick=fn;return b}
const ftBadge=lv=>{const s=ftE('span','ftbadge ft'+lv,ftLv[lv]||lv);return s};
function ftAppNow(){const s=VPL.src;if(!FTC.ac||FTC.ac.s!==s)FTC.ac={s,A:ftApp(s)};return FTC.ac.A}
const ftHead=u=>ftClean(u.text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'').trim().split('\n')[0],70);
const ftIcon={ng:'✖',warn:'⚠',info:'ℹ',ok:'✔'};
function ftList(items){const ul=ftE('ul','ftitems');for(const x of items){const li=ftE('li','ftit ft'+x.lv,(ftIcon[x.lv]||'•')+' '+x.msg);ul.append(li)}return ul}
function ftStandalone(p){const t=String(p.name).replace(/[<&]/g,'');return'<!doctype html>\n<html lang="ja"><head><meta charset="utf-8"><title>'+t+'</title>\n<style>\n'+p.files.css+'\n</style></head><body>\n'+p.files.html+'\n'+(p.files.javascript?'<script>\n'+p.files.javascript.replace(/<\/script/gi,'<\\/script')+'\n<\/script>\n':'')+'</body></html>\n'}
function ftDownload(text,name,type){try{const b=new Blob([text],{type:type||'text/plain'});if(typeof memoDownload==='function')memoDownload(b,name);else{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}}catch(_){FTC.msg='書き出せませんでした';ftRender()}}
const ftFile=p=>ftClean(p.name,30).replace(/[\\/:*?"<>|]/g,'_')||'feature';
function ftSummary(){const s=FTC.root&&FTC.root.querySelector('summary');if(s)s.textContent='🧰 機能コレクション（'+FTC.list.length+'件）　取り出す・貯める・ほかへ足す・派生'}
function ftMount(host){
  ftLoad();
  const d=ftE('details','ftbox');d.id='ftBox';
  const sm=ftE('summary');sm.setAttribute('aria-label','機能コレクション。開くと、いまのアプリから機能を取り出す・貯める・ほかのHTMLへ足す・派生を作る');d.append(sm);
  const body=ftE('div','ftbody');body.id='ftBody';
  const grab=ftE('div','vpgrab');grab.id='ftGrab';grab.setAttribute('role','separator');grab.tabIndex=0;
  grab.setAttribute('aria-label','機能コレクションの高さ。ドラッグで変える（矢印キーでも変えられます。ダブルクリックで元の高さ）');grab.title='ドラッグで、機能コレクションの高さを変える（ダブルクリックで元に戻す）';
  d.append(body,grab);host.append(d);FTC.root=d;ftSummary();
  d.addEventListener('toggle',()=>{if(d.open)ftRender()});
  paneGrab(grab,{host:VPL.el,name:'--ftbh',key:'ftbh',measure:()=>body.offsetHeight,min:100})}
/* はじめに読む使い方（📖マニュアルへの入口つき）。閉じた状態はこの画面を開いている間だけ覚える */
function ftGuide(){
  const d=document.createElement('details');d.className='ftguide';d.open=!FTC.guideShut;
  d.append(ftE('summary','','📖 使い方（はじめに読む）'));
  const ol=ftE('ol','');
  ['上の「📂 HTMLを読み込む」で、取り出したいHTMLを開く（読むだけ。そのHTMLは変わりません）。',
   '左で、取り出したい部品や関数に印を付け（中心になるものを1つか少数）、「取り出して検査」。選んだものと、つながるものだけが集まります。',
   '検査を見る：✔使える／⚠警告あり／✖動かない。⚠✖には、理由と直し方が出ます。',
   '✔か⚠なら「コレクションに保存」。別のHTMLを開いて、右から「いまのHTMLへ足す」で使い回せます。',
   '取り出しただけでは、何も保存されません。「保存」を押したものだけが、コレクションに入ります。'].forEach(t=>ol.append(ftE('li','',t)));
  d.append(ol,ftBtn('📖 マニュアルを開く',()=>{if(typeof manOpen==='function')manOpen('feat')},'マニュアルの「機能コレクション」を開く'));
  d.addEventListener('toggle',()=>{FTC.guideShut=!d.open});
  return d}
function ftRender(){
  if(!FTC.root)return;ftSummary();
  if(!FTC.root.open)return;
  const body=FTC.root.querySelector('#ftBody'),keep=body.scrollTop;
  body.replaceChildren();body.append(ftGuide());
  if(FTC.msg){const m=ftE('div','note ftmsg',FTC.msg);m.setAttribute('role','status');body.append(m)}
  if(FTC.err)body.append(ftE('div','note ftmsg','この端末に保存しきれませんでした。開いている間だけ使えます（JSONを書き出しておくと安全です）'));
  if(FTC.skipped)body.append(ftE('div','note ftmsg',FTC.skipped<0?'保存の中身が読めなかったので、別のキー（am_featurepacks_bad）へ残しました':'読めない項目が'+FTC.skipped+'件あったので、保存の元の文字を別のキー（am_featurepacks_bad）へ残しました'));
  const cols=ftE('div','ftcols'),a=ftE('section','ftcol ftcur'),b=ftE('section','ftcol ftcoll');
  a.setAttribute('aria-label','いまのアプリの機能');b.setAttribute('aria-label','コレクション');
  ftRenderApp(a);ftRenderColl(b);cols.append(a,b);body.append(cols);body.scrollTop=keep}
/* ---- ①いまのアプリ：階層（アプリ→画面の部品／処理→内部の処理） ---- */
function ftRenderApp(sec){
  const A=ftAppNow();
  sec.append(ftE('h4','fth','① いまのアプリの機能'));
  sec.append(ftE('div','note','ビジュアルプログラミングで開いているHTML（読むだけ。ここからは変わりません）。取り出したい部品や関数に印を付けてください。'));
  const info=ftE('div','ftrow');
  info.append(ftE('span','',(A.title?'「'+A.title+'」':'（題名なし）')+'　要素 '+A.H.byId.size+' ／ 処理 '+A.units.length));
  info.append(ftBtn('↻ 読み直す',()=>{FTC.ac=null;FTC.res=null;FTC.sel.keep.clear();ftRender()},'開いているHTMLを読み直す'));
  sec.append(info);
  const skip=new Set(['script','style','link','meta','title','head','html','body','br','hr']);
  const els=A.H.all.filter(n=>n.attrs.id&&!skip.has(n.tag));
  const g1=ftE('div','ftgroup');g1.append(ftE('div','ftgh','画面の部品（idのある要素）'));
  if(!els.length)g1.append(ftE('div','note','idのある要素がありません'));
  for(const n of els){
    let depth=0;for(let p=n.parent;p;p=p.parent)if(p.attrs&&p.attrs.id)depth++;
    const dt=ftE('details','ftblock');dt.style.setProperty('--d',depth);
    const s=ftE('summary'),lb=ftE('label'),cb=ftE('input');cb.type='checkbox';cb.checked=FTC.sel.ids.has(n.attrs.id);
    cb.setAttribute('aria-label','#'+n.attrs.id+' を取り出す対象にする');
    cb.onchange=()=>{cb.checked?FTC.sel.ids.add(n.attrs.id):FTC.sel.ids.delete(n.attrs.id)};
    cb.onclick=e=>e.stopPropagation();lb.onclick=e=>e.stopPropagation();
    lb.append(cb,document.createTextNode(' #'+n.attrs.id+' <'+n.tag+'>'));s.append(lb);dt.append(s);
    const inIds=new Set();for(const x of A.H.all)if(x.attrs.id&&ftInside(x,n))inIds.add(x.attrs.id);   /* その部品と、中にある要素のidを探している処理 */
    const us=A.units.filter(u=>{for(const i of inIds)if(u.use.ids.has(i)||u.use.weak.has(i))return true;return false});
    const inner=ftE('div','ftinner');
    if(!us.length)inner.append(ftE('div','note','この部品を探している処理は見つかりません'));
    for(const u of us)inner.append(ftE('div','ftunit',ftHead(u)));
    dt.append(inner);g1.append(dt)}
  sec.append(g1);
  const g2=ftE('div','ftgroup');g2.append(ftE('div','ftgh','処理（関数・変数）'));
  const fu=A.units.filter(u=>u.names.length&&u.kind!=='stmt');
  if(!fu.length)g2.append(ftE('div','note','関数・変数がありません'));
  for(const u of fu){
    const nm=u.names[0],lb=ftE('label','ftfn'),cb=ftE('input');cb.type='checkbox';cb.checked=FTC.sel.fns.has(nm);
    cb.setAttribute('aria-label',nm+' を取り出す対象にする');cb.onchange=()=>{cb.checked?FTC.sel.fns.add(nm):FTC.sel.fns.delete(nm)};
    lb.append(cb,document.createTextNode(' '+({fn:'関数',class:'クラス',var:'変数',win:'window.'}[u.kind]||'')+' '+u.names.join('、')));g2.append(lb)}
  sec.append(g2);
  /* まとめの関数（初期化・即時実行・DOMContentLoadedなど）の中にある関数・変数も、選べるようにする（台帳Z-304） */
  const lo=ftLocals(A).filter(h=>h.names.some(n=>!A.declMap.has(n)));
  if(lo.length){
    const g3=ftE('div','ftgroup');g3.append(ftE('div','ftgh','まとめの関数の中にある処理'));
    g3.append(ftE('div','note','ひとかたまりの関数（初期化など）の中にある関数・変数です。選ぶと、その部分だけを取り出します。'));
    for(const h of lo){
      const dt=ftE('details','ftblock');dt.style.setProperty('--d',0);
      const s=ftE('summary','',(h.host?h.host+' の中':'（名前のない関数）の中')+'　'+h.names.length+'個');dt.append(s);
      const inner=ftE('div','ftinner');
      for(const nm of h.names){
        if(A.declMap.has(nm))continue;
        const lb=ftE('label','ftfn'),cb=ftE('input');cb.type='checkbox';cb.checked=FTC.sel.fns.has(nm);
        cb.setAttribute('aria-label',nm+' を取り出す対象にする');cb.onchange=()=>{cb.checked?FTC.sel.fns.add(nm):FTC.sel.fns.delete(nm)};
        lb.append(cb,document.createTextNode(' '+nm));inner.append(lb)}
      dt.append(inner);g3.append(dt)}
    sec.append(g3)}
  const nr=ftE('div','ftrow'),ni=ftE('input');ni.type='text';ni.id='ftName';ni.placeholder='機能の名前（空なら選んだ名前）';ni.value=FTC.nameTxt||'';ni.setAttribute('aria-label','機能の名前');
  ni.oninput=()=>{FTC.nameTxt=ni.value};
  nr.append(ni,ftBtn('🔍 取り出して検査',ftDoExtract,'印を付けたものとつながっているものを集めて、動くかを検査する','ftmain'));sec.append(nr);
  if(FTC.undo){const u=ftE('div','ftrow');u.append(ftE('span','note','直前に足した機能：'+FTC.undo.name));u.append(ftBtn('↩ 足したものを外す',ftUndoPort,'足した機能を外して、足す前のHTMLに戻す'));sec.append(u)}
  if(FTC.busy)sec.append(ftE('div','note','検査中…（隔離した枠で動かして確かめています）'));
  if(FTC.res)ftRenderRes(sec)}
async function ftDoExtract(){
  if(!FTC.sel.ids.size&&!FTC.sel.fns.size){FTC.msg='取り出す要素か関数を、1つ以上選んでください';FTC.res=null;ftRender();return}
  FTC.msg='';const r=ftExtract(VPL.src,{ids:[...FTC.sel.ids],fns:[...FTC.sel.fns],keep:[...FTC.sel.keep],name:FTC.nameTxt||''},{app:ftAppNow()});
  FTC.res=r;FTC.run=null;FTC.busy=r.report.level!=='ng';ftRender();
  if(FTC.busy){const mine=FTC.res;const run=await ftSmoke(r.pack);if(FTC.res===mine)FTC.run=run;FTC.busy=false;ftRender()}}
function ftRenderRes(sec){
  const r=FTC.res,m=ftMerge(r.report,FTC.run),box=ftE('div','ftres');
  box.append(ftE('h4','fth','検査の結果'),ftBadge(m.level));
  box.append(ftE('div','note',m.level==='ng'?'動かない、または必要なものが足りないので、保存も使用もできません。下の理由を直してください（「下書き」で保存して、「✎ 派生」で直せます）。':m.level==='warn'?'動きますが、下の注意を確かめてから、保存・使用してください。':'動かして確かめ、誤りは出ませんでした。保存して、別のHTMLへ足せます。'));
  const st=r.stats,f=r.pack.files;
  box.append(ftE('div','note','取り出した量：HTML '+f.html.length+'字・CSS '+f.css.length+'字・JS '+f.javascript.length+'字（処理 '+st.units+'／元の '+st.all+'個）'));
  box.append(ftList(m.items));
  /* 元のアプリの中心にある処理（含めていないもの）。必要なら1つずつ「含める」で足せる（足すと、その処理が呼ぶ先も入る） */
  const hs=r.pack.host||[];
  if(hs.length||FTC.sel.keep.size){
    const hb=ftE('div','ftgroup');hb.append(ftE('div','ftgh','元のアプリの中心にある処理（含めていないもの）'));
    hb.append(ftE('div','note','足した先に同じ名前の処理があれば、それを使います。無ければ、その呼び出しは何もしません。この機能に必要な時だけ「含める」を押してください（含めると、その処理がたどる先も一緒に入ります）。'));
    for(const h of hs){
      const row=ftE('div','ftrow');row.append(ftE('span','',h.name+'　（含めると 全体の約'+Math.round(h.pct*100)+'%が入る／呼び出し元 '+h.callers+'個）'));
      row.append(ftBtn('含める',()=>{FTC.sel.keep.add(h.name);ftDoExtract()},h.name+' も取り出しに含めて、検査し直す'));hb.append(row)}
    for(const nm of FTC.sel.keep){
      const row=ftE('div','ftrow');row.append(ftE('span','','含めた処理：'+nm));
      row.append(ftBtn('外す',()=>{FTC.sel.keep.delete(nm);ftDoExtract()},nm+' を含めるのをやめて、検査し直す'));hb.append(row)}
    box.append(hb)}
  const row=ftE('div','ftrow'),ok=m.level!=='ng';
  const sv=ftBtn('💾 コレクションに保存',()=>ftSaveRes(false),ok?'この機能をコレクションに保存する':'動かないと検査されたので保存できません');sv.disabled=!ok||FTC.busy;row.append(sv);
  if(!ok){row.append(ftBtn('📝 下書きとして保存',()=>ftSaveRes(true),'動かないと分かっている機能を、使えない印つきの下書きとして保存する（足す・使うことはできない）'))}
  box.append(row);
  if(!ok)box.append(ftE('div','note','動かないものは、そのままでは保存できません。選び直す（つながるものを足す）か、下書きとして保存して、右のコレクションから「✎ 派生」で直せます。'));
  sec.append(box)}
function ftSaveRes(draft){
  const r=FTC.res;if(!r)return;const m=ftMerge(r.report,FTC.run);
  if(m.level==='ng'&&!draft){FTC.msg='動かないと検査された機能は保存できません';ftRender();return}
  const p=JSON.parse(JSON.stringify(r.pack));
  p.id=ftNewId(ftUsed());p.name=ftClean(FTC.nameTxt,40)||p.name;p.t=Date.now();
  p.safety={level:m.level,items:m.items,t:Date.now(),run:FTC.run?(FTC.run.errs.length?'誤りあり':FTC.run.skipped?'省略':'誤りなし'):'未実行'};
  if(draft)p.x=Object.assign({},p.x,{draft:true});
  FTC.list.push(p);const ok=ftSave();FTC.cur=p.id;FTC.tab='info';
  FTC.msg='コレクションに保存しました：'+p.name+(draft?'（下書き。足す・使うことはできません）':'')+(ok?'':'。この端末に保存しきれなかったので、開いている間だけ使えます');ftRender()}
function ftUndoPort(){
  const u=FTC.undo;if(!u)return;
  const s=ftUnport(VPL.src,u.mark);vplSetSource(s,true);FTC.undo=null;FTC.msg='足した機能を外しました（足す前と同じHTMLに戻りました）';FTC.ac=null;ftRender()}
/* ---- ②コレクション ---- */
function ftRenderColl(sec){
  sec.append(ftE('h4','fth','② コレクション'));
  sec.append(ftE('div','note','この端末に保存（元のアプリとは別）。HTMLを足す・直す・外す、どれも、ここの元の中身は変わりません（直す時は別の版になります）。'));
  const bar=ftE('div','ftrow');
  const lb=ftE('label','ftb file','📥 JSONを読み込む'),fi=ftE('input');fi.type='file';fi.accept='.json,application/json';fi.multiple=true;
  fi.setAttribute('aria-label','機能のJSONファイルを読み込む（この欄へ落としても読み込めます）');
  fi.onchange=e=>{for(const f of e.target.files||[])ftImportFile(f);e.target.value=''};lb.append(fi);bar.append(lb);
  bar.append(ftBtn('📋 貼り付けて足す',ftPasteStart,'コピーした機能のJSONを貼り付けて足す'));sec.append(bar);
  if(FTC.paste!=null){
    const ta=ftE('textarea','fted ftpaste');ta.value=FTC.paste;ta.rows=4;ta.placeholder='ここに、コピーした機能のJSONを貼り付けてください';ta.setAttribute('aria-label','貼り付ける機能のJSON');
    ta.oninput=()=>{FTC.paste=ta.value};
    const r=ftE('div','ftrow');r.append(ftBtn('足す',()=>{const x=ftImportText(FTC.paste,'貼り付け');FTC.msg=x.msg;if(x.ok)FTC.paste=null;ftRender()}),ftBtn('やめる',()=>{FTC.paste=null;ftRender()}));sec.append(ta,r)}
  if(FTC.copyTxt!=null){
    const ta=ftE('textarea','fted ftpaste');ta.readOnly=true;ta.value=FTC.copyTxt;ta.rows=4;ta.setAttribute('aria-label','コピーする機能のJSON（選んでコピーしてください）');
    const r=ftE('div','ftrow');r.append(ftBtn('閉じる',()=>{FTC.copyTxt=null;ftRender()}));sec.append(ftE('div','note','自動でコピーできなかったので、下の文字を選んでコピーしてください'),ta,r);setTimeout(()=>{try{ta.select()}catch(_){}},0)}
  if(!FTC.list.length)sec.append(ftE('div','note','まだ何もありません。左で機能を取り出して保存するか、JSONを読み込んでください。'));
  const ul=ftE('ul','ftlist');
  for(const p of FTC.list){
    const li=ftE('li','ftrow'+(p.id===FTC.cur?' on':'')),nm=ftE('button','ftname',p.name+'　v'+p.version);nm.type='button';nm.setAttribute('aria-label',p.name+' の詳細を開く');
    nm.onclick=()=>{FTC.cur=FTC.cur===p.id?null:p.id;FTC.tab='info';FTC.port=null;FTC.edit=null;ftRender()};
    li.append(nm,ftBadge(p.safety.level));
    if(p.parentId){const pa=ftById(p.parentId);li.append(ftE('span','note ftparent','派生元：'+(pa?pa.name:'（削除済み）')))}
    if(p.x&&p.x.draft)li.append(ftE('span','note','下書き'));
    ul.append(li);
    if(p.id===FTC.cur){const d=ftE('li','ftdetail');ftRenderDetail(d,p);ul.append(d)}}
  sec.append(ul)}
function ftPasteStart(){
  FTC.paste='';ftRender();
  if(navigator.clipboard&&navigator.clipboard.readText){navigator.clipboard.readText().then(t=>{if(FTC.paste===''&&t&&t.trim()){FTC.paste=t;ftRender()}}).catch(()=>{})}}
function ftCopy(p){
  const t=ftJson(p);
  const fb=()=>{FTC.copyTxt=t;ftRender()};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>{FTC.msg='コピーしました。「📋 貼り付けて足す」で、ほかの所へ足せます';ftRender()}).catch(fb);else fb()}
function ftRenderDetail(box,p){
  const act=ftE('div','ftrow');
  const usable=p.safety.level!=='ng';
  const add=ftBtn('➕ いまのHTMLへ足す',()=>{FTC.port=FTC.port===p.id?null:p.id;FTC.edit=null;ftRender()},usable?'この機能を、ビジュアルプログラミングで開いているHTMLへ足す':'動かないと検査された機能は足せません');add.disabled=!usable;
  act.append(add,ftBtn('✎ 派生（直して別の版に）',()=>{FTC.edit=FTC.edit===p.id?null:p.id;FTC.port=null;ftRender()},'中身を直して、別の版として保存する（元は残る）'),
    ftBtn('⧉ 複製',()=>{const q=JSON.parse(JSON.stringify(p));q.id=ftNewId(ftUsed());q.name=ftClean(p.name+'のコピー',40);q.t=Date.now();FTC.list.push(q);const ok=ftSave();FTC.cur=q.id;FTC.msg='複製しました'+(ok?'':'（この端末に保存しきれませんでした）');ftRender()},'この機能を複製する'),
    ftBtn('📋 コピー',()=>ftCopy(p),'この機能のJSONをコピーする'),
    ftBtn('💾 JSON',()=>ftDownload(ftJson(p),ftFile(p)+'.feature.json','application/json'),'この機能をJSONファイルで書き出す'),
    ftBtn('💾 HTML',()=>ftDownload(ftStandalone(p),ftFile(p)+'.html','text/html'),'この機能だけで動く単独のHTMLファイルで書き出す'));
  const del=ftBtn(FTC.del===p.id?'本当に消す':'🗑 削除',()=>{
    if(FTC.del!==p.id){FTC.del=p.id;ftRender();setTimeout(()=>{if(FTC.del===p.id){FTC.del=null;ftRender()}},4000);return}
    FTC.list=FTC.list.filter(x=>x.id!==p.id);FTC.del=null;FTC.cur=null;const ok=ftSave();FTC.msg='削除しました：'+p.name+(ok?'':'（この端末の保存を更新できませんでした）');ftRender()},'この機能をコレクションから消す（もう一度押すと消える）');
  if(FTC.del===p.id)del.classList.add('ftdanger');act.append(del);box.append(act);
  if(FTC.port===p.id){ftRenderPort(box,p);return}
  if(FTC.edit===p.id){ftRenderEdit(box,p);return}
  const rn=ftE('div','ftrow'),ni=ftE('input');ni.type='text';ni.value=p.name;ni.setAttribute('aria-label','機能の名前');
  const de=ftE('input');de.type='text';de.value=p.description;de.placeholder='説明';de.setAttribute('aria-label','機能の説明');
  rn.append(ni,de,ftBtn('名前・説明を保存',()=>{p.name=ftClean(ni.value,40)||p.name;p.description=ftClean(de.value,200);const ok=ftSave();FTC.msg='名前・説明を保存しました'+(ok?'':'（この端末に保存しきれませんでした）');ftRender()},'名前と説明を変えて保存する'));box.append(rn);
  const tabs=ftE('div','ftrow fttabs');
  for(const[k,l]of[['info','概要'],['html','HTML'],['css','CSS'],['js','JS'],['io','入出力・設定'],['tree','構造'],['pv','プレビュー']]){
    const t=ftBtn(l,()=>{FTC.tab=k;ftRender()},l+'を見る');t.setAttribute('aria-pressed',FTC.tab===k?'true':'false');if(FTC.tab===k)t.classList.add('on');tabs.append(t)}
  box.append(tabs);
  const v=ftE('div','ftview');box.append(v);
  if(FTC.tab==='info'){
    v.append(ftBadge(p.safety.level),ftE('div','note','版 '+p.version+(p.parentId?'　派生元 '+((ftById(p.parentId)||{}).name||'（削除済み）'):'')+(p.source&&p.source.title?'　取り出した元「'+p.source.title+'」':'')+(p.safety.run?'　動かす確認：'+p.safety.run:'')));
    if(p.description)v.append(ftE('div','',p.description));
    v.append(ftList(p.safety.items));
    if(p.dependencies.length)v.append(ftE('div','note','必要なライブラリ：'+p.dependencies.map(d=>d.src||'').join('、')))}
  else if(FTC.tab==='html'||FTC.tab==='css'||FTC.tab==='js')v.append(ftE('pre','ftcode',p.files[{html:'html',css:'css',js:'javascript'}[FTC.tab]]||'（空）'));
  else if(FTC.tab==='io'){
    for(const[l,a]of[['入口（部品）',p.inputs],['出口（結果・外から呼ばれる関数）',p.outputs]]){v.append(ftE('div','ftgh',l));if(!a.length)v.append(ftE('div','note','なし'));for(const x of a)v.append(ftE('div','ftunit',(x.name||'')+(x.note?'　'+x.note:'')))}
    v.append(ftE('div','ftgh','保存に使うキー'));if(!p.settings.storage.length)v.append(ftE('div','note','なし'));for(const k of p.settings.storage)v.append(ftE('div','ftunit',(k.kind||'')+'：'+(k.key||'')));
    v.append(ftE('div','ftgh','CSS変数（設定）'));if(!p.settings.cssVars.length)v.append(ftE('div','note','なし'));for(const c of p.settings.cssVars)v.append(ftE('div','ftunit',(c.name||'')+' : '+(c.value||'')))}
  else if(FTC.tab==='tree')ftRenderTree(v,p);
  else ftRenderPreview(v,p)}
/* 構造：機能のブロック→内部の処理 */
function ftRenderTree(v,p){
  const A=ftApp('<!doctype html><html><head><style>'+p.files.css+'</style></head><body>'+p.files.html+'<script>'+p.files.javascript.replace(/<\/script/gi,'<\\/script')+'\n<\/script></body></html>');
  v.append(ftE('div','ftgh','機能：'+p.name));
  const g=(t,rows)=>{const d=ftE('details','ftblock');d.open=true;d.append(ftE('summary','',t+'（'+rows.length+'）'));const i=ftE('div','ftinner');for(const r of rows)i.append(ftE('div','ftunit',r));d.append(i);v.append(d)};
  g('画面の部品',A.H.all.filter(n=>n.attrs.id||!n.parent.parent||n.parent.tag==='#root').filter(n=>!/^(script|style)$/.test(n.tag)).map(n=>'<'+n.tag+'>'+(n.attrs.id?' #'+n.attrs.id:'')));
  g('見た目の規則',A.rules.filter(r=>r.k!=='junk').map(r=>ftClean(r.pre,70)));
  const d=ftE('details','ftblock');d.open=true;d.append(ftE('summary','','処理（'+A.units.length+'）'));
  for(const u of A.units){const dd=ftE('details','ftblock ftsub');dd.append(ftE('summary','',ftHead(u)));const i=ftE('div','ftinner');for(const ln of u.text.split('\n').slice(0,40))i.append(ftE('div','ftunit',ftClean(ln,90)));dd.append(i);d.append(dd)}
  v.append(d)}
function ftRenderPreview(v,p){
  v.append(ftE('div','note','隔離した枠（外へ通信しない・この画面に触れない）で、この機能だけを動かします。'));
  const run=ftBtn('▶ 動かして見る',()=>{
    const old=v.querySelector('iframe');if(old)old.remove();
    const fr=ftE('iframe','ftpv');fr.setAttribute('sandbox','allow-scripts');fr.title=p.name+'のプレビュー';
    const pre=typeof partShim==='function'?'<script>('+partShim.toString().replace(/\n\s*/g,' ')+')()<\/script>':'';
    const seq=++FTC.pvSeq,msgs=v.querySelector('.ftpvm');if(msgs)msgs.replaceChildren();
    const on=e=>{if(seq!==FTC.pvSeq||e.source!==fr.contentWindow)return;const d=e.data;if(!d||d.ft!==1||typeof d.m!=='string')return;if(msgs&&msgs.childElementCount<10)msgs.append(ftE('div','ftit ftng','✖ '+ftClean(d.m,160)))};
    addEventListener('message',on);fr.srcdoc=ftDoc(p,{pre});v.append(fr)},'この機能だけを隔離した枠で動かす');
  v.append(run,ftE('div','ftpvm'))}
/* ---- 足す：ぶつかりの一覧と、足す ---- */
function ftRenderPort(box,p){
  const A=ftAppNow(),pl=ftPlan(p,A),v=ftE('div','ftview');
  v.append(ftE('h4','fth','➕ 足す先：いまのHTML'+(A.title?'「'+A.title+'」':'')));
  v.append(ftE('div','note','先のHTMLは1文字も変えず、足す部分を印のコメントで囲んで入れます（「足したものを外す」で、足す前とまったく同じに戻ります）。'));
  if(!pl.conf.length)v.append(ftE('div','ftit ftok','✔ ぶつかるものはありません'));
  for(const c of pl.conf)v.append(ftE('div','ftit '+(c.auto?'ftinfo':'ftng'),(c.auto?'↻ ':'✖ ')+c.note));
  if(pl.blocked)v.append(ftE('div','ftit ftng','✖ 自動で直せないぶつかりがあるので、足せません'));
  const row=ftE('div','ftrow'),go=ftBtn('足す',()=>{
    const r=ftPort(p,VPL.src);
    if(!r.ok){FTC.msg='足せませんでした：'+r.why;ftRender();return}
    if(typeof VPL.MAXSRC==='number'&&r.html.length>VPL.MAXSRC){FTC.msg='足せませんでした：足したあとのHTMLが、ビジュアルプログラミングの文字数の上限（'+VPL.MAXSRC+'字。ビジュアルプログラミングの「⚙ 本体の設定」の「上限」で変えられます）を超えます';ftRender();return}
    vplSetSource(r.html,true);FTC.undo={mark:r.mark,name:p.name};FTC.port=null;FTC.ac=null;
    FTC.msg='足しました：'+p.name+'（ぶつかり '+r.plan.conf.length+'件は、足す側の名前を付け替えて解決）。ビューワーとソースに反映されています。';ftRender()},'この機能を、いまのHTMLへ足す');
  go.disabled=pl.blocked||p.safety.level==='ng';
  row.append(go,ftBtn('やめる',()=>{FTC.port=null;ftRender()}));v.append(row);box.append(v)}
/* ---- 派生：直して、別の版として保存（元は残る） ---- */
function ftRenderEdit(box,p){
  const v=ftE('div','ftview');v.append(ftE('h4','fth','✎ 派生：直して、別の版として保存'));
  v.append(ftE('div','note','ここで直しても、元の「'+p.name+'」は変わりません（別の版が増えます）。'));
  const f={name:ftE('input'),desc:ftE('input'),html:ftE('textarea','fted'),css:ftE('textarea','fted'),js:ftE('textarea','fted')};
  f.name.type='text';f.name.value=p.name+'（派生）';f.name.setAttribute('aria-label','派生の名前');f.desc.type='text';f.desc.value=p.description;f.desc.placeholder='説明';f.desc.setAttribute('aria-label','派生の説明');
  f.html.value=p.files.html;f.css.value=p.files.css;f.js.value=p.files.javascript;
  for(const[k,l]of[['html','HTML'],['css','CSS'],['js','JavaScript']]){f[k].rows=7;f[k].spellcheck=false;f[k].setAttribute('aria-label',l)}
  v.append(f.name,f.desc);for(const[k,l]of[['html','HTML'],['css','CSS'],['js','JavaScript']])v.append(ftE('div','ftgh',l),f[k]);
  const res=ftE('div','ftres');
  const edit=()=>({name:f.name.value,description:f.desc.value,html:f.html.value,css:f.css.value,javascript:f.js.value});
  const chk=ftBtn('🔎 検査だけ',()=>{const q=JSON.parse(JSON.stringify(p));Object.assign(q.files,{html:f.html.value,css:f.css.value,javascript:f.js.value});const c=ftCheck(q);res.replaceChildren(ftBadge(c.level),ftList(c.items))},'直した中身が動くかを、読んで検査する');
  const sv=ftBtn('💾 別の版として保存',async()=>{
    const d=ftDerive(p,edit(),ftUsed());FTC.list.push(d);FTC.cur=d.id;FTC.edit=null;FTC.tab='info';
    const run=await ftSmoke(d);const m=ftMerge({items:d.safety.items,level:d.safety.level},run);d.safety={level:m.level,items:m.items,t:Date.now(),run:run.errs.length?'誤りあり':run.skipped?'省略':'誤りなし'};
    const ok=ftSave();FTC.msg='別の版として保存しました：'+d.name+'（元の「'+p.name+'」はそのまま）。検査：'+ftLv[d.safety.level]+(ok?'':'。この端末に保存しきれませんでした');ftRender()},'直した中身を、別の版として保存する（元は残る）');
  const row=ftE('div','ftrow');row.append(chk,sv,ftBtn('やめる',()=>{FTC.edit=null;ftRender()}));v.append(row,res);box.append(v)}
/* ===== VPの設定：VP自身の上限と、「⚙ 本体の設定」欄（台帳Z-308。VP側）=====
   ・本体の設定の窓口 SETAPI は、本体の 2481-setapi.js。VPが使うのは、その list／get／set／onInit／add だけ（本体の中の名前 LIM・VD・SKIN などには、直接触れない）。
   ・ここで足す設定＝VP自身の上限3つ（ソースの文字数・保存する1つの値・保存先の数。0＝制限なし）。置き場は VPCFG（2466-vp-lab.js。端末の `am_vplab_cfg`）。
     idは、いままでどおり `limit.vps`・`limit.vpv`・`limit.vpk`（枠の中のページの appSettings も、そのまま使える）。
   ・画面（畳んだ枠 `#vpCfg`）は、窓口の一覧をそのまま表にしたもの。 */
if(typeof SETAPI!=='undefined')SETAPI.onInit(add=>{
  for(const[k,lab,u]of[['vps','ビジュアルプログラミングのソースの文字数','字'],['vpv','ビジュアルプログラミングの保存する1つの値','字'],['vpk','ビジュアルプログラミングの保存先の数','個']])
    add({id:'limit.'+k,group:'上限',label:lab,kind:'number',min:0,max:1e10,step:1,unit:u,
      note:'0＝制限なし。大きなHTMLも読み込めますが、大きいほど開くのに時間がかかります。数を入れると、超えた時に止めて、理由を知らせます。',
      get:()=>VPCFG.v[k],set:v=>{VPCFG.v[k]=Math.round(v);vpCfgSave()}});
});

/* ---- VPの「⚙ 本体の設定」欄（畳んだ枠。上の列は変えない） ---- */
function vpCfgMount(host){
  if(!host||host.querySelector('#vpCfg'))return;
  const d=document.createElement('details');d.className='vphelp';d.id='vpCfg';
  const sm=document.createElement('summary');sm.textContent='⚙ 本体の設定（上限・見た目・動画の重さ）を、ここから調べる・変える';d.appendChild(sm);
  const n1=document.createElement('div');n1.className='note';
  n1.textContent='本体の細かい設定を、ここで直接変えられます（上限・見た目・動画の重さは、背景・出力タブの「⚙ 動作」と同じ設定です。ビジュアルプログラミングの上限は、ここだけにあります）。左のビューワーで動かすページからも、appSettings で読み書きできます（変えるには、動かすたびに初回だけ許可を聞きます）。';d.appendChild(n1);
  const box=document.createElement('div');box.id='vpCfgList';d.appendChild(box);
  const grab=document.createElement('div');grab.className='vpgrab';grab.id='vpCfgGrab';grab.setAttribute('role','separator');grab.tabIndex=0;
  grab.setAttribute('aria-label','設定の一覧の高さ。ドラッグで変える（矢印キーでも変えられます。ダブルクリックで元の高さ）');grab.title='ドラッグで、一覧の高さを変える（ダブルクリックで元の高さ）';d.appendChild(grab);
  const msg=document.createElement('div');msg.className='note';msg.id='vpCfgMsg';msg.hidden=true;d.appendChild(msg);
  const n2=document.createElement('div');n2.className='note';
  n2.textContent='ページから使う書き方：appSettings.list()＝一覧、appSettings.get("limit.cv")＝いまの値、appSettings.set("limit.cv", 6000)＝変える（どれも Promise で、{ok:true,…} か {ok:false,reason} が返ります）。💾で出力したHTMLには appSettings はありません（使う前に typeof appSettings で確かめてください）。';d.appendChild(n2);
  host.appendChild(d);
  const say=(t,bad)=>{msg.textContent=t||'';msg.hidden=!t;msg.style.color=bad?'#c0392b':''};
  const render=()=>{
    box.textContent='';let g='';
    for(const it of SETAPI.list()){
      if(it.group!==g){g=it.group;const h=document.createElement('h4');h.style.cssText='margin:8px 0 2px;font-size:13px';h.textContent=g;box.appendChild(h)}
      const row=document.createElement('div');row.className='row';row.dataset.sid=it.id;
      const lab=document.createElement('span');lab.className='lab';lab.textContent=it.label;row.appendChild(lab);
      let c;
      if(it.kind==='number'){c=document.createElement('input');c.type='number';c.className='num';c.min=it.min;c.step=it.step;c.inputMode='numeric';c.style.width='96px';c.value=it.value}
      else{c=document.createElement('select');for(const[v,t]of it.choices){const o=document.createElement('option');o.value=v;o.textContent=t;c.appendChild(o)}c.value=it.value}
      c.setAttribute('aria-label',it.label+'（'+it.id+'）');
      c.addEventListener('change',()=>{const r=SETAPI.set(it.id,c.value);
        if(r.ok&&r.before===r.value)return;   /* 変化なし（欄を作り直す時に、外れた欄からもう一度 change が来ることがある。知らせを消さない） */
        if(r.ok)say('「'+it.label+'」を '+r.before+' → '+r.value+' に変えました。');
        else say('「'+it.label+'」は変えられません：'+r.reason,1);
        render()});
      row.appendChild(c);
      const cd=document.createElement('span');cd.className='note';cd.style.margin='0';cd.textContent=(it.unit?it.unit+'　':'')+it.id;row.appendChild(cd);
      box.appendChild(row)}
  };
  d.addEventListener('toggle',()=>{if(d.open){say('');render()}});
  if(typeof paneGrab==='function')paneGrab(grab,{host:VPL.el,name:'--cfgh',key:'cfgh',measure:()=>box.offsetHeight,min:80});
}
