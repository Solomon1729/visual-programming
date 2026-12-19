/* ===== VPの枠：共通部品 =====
   お絵かき本体（animate-painting）から、VPが使う部品だけを取り出したもの（モード選択・コンソールの枠・マニュアル窓・知らせ・長押しの説明・高さの持ち手・ファイル読み書き・設定の窓口）。
   本体のファイルは、ここには入れない。本体は、実行時に index.html を読み込んで使う（paint.js）。 */
const $=id=>document.getElementById(id);
const cl=(v,a,b)=>Math.min(Math.max(v,a),b);
let hto=0;
function note(t,ms){$('ht').textContent=t;$('hint').hidden=false;clearTimeout(hto);hto=setTimeout(()=>{$('hint').hidden=true},ms>0?ms:7000)}
$('hx').onclick=()=>{$('hint').hidden=true};
let tipEl=null,tipTo=0;
const TIPMS=4000;  /* 説明文は、指を離す・動かす・一定時間のどれかで必ず消える（台帳Z-95） */
function hideTip(){clearTimeout(tipTo);if(tipEl){tipEl.remove();tipEl=null}}
function hideTipLater(ms){clearTimeout(tipTo);tipTo=setTimeout(hideTip,ms)}
function showTip(el,text){
  hideTip();tipEl=document.createElement('div');tipEl.className='ltip';tipEl.textContent=text;document.body.appendChild(tipEl);
  const r=el.getBoundingClientRect();
  tipEl.style.left=Math.min(innerWidth-tipEl.offsetWidth-8,Math.max(8,r.left+r.width/2-tipEl.offsetWidth/2))+'px';
  tipEl.style.top=Math.max(8,r.top-tipEl.offsetHeight-8)+'px';
  hideTipLater(TIPMS);
}
/* 長押し（タッチ）で説明文を出す。持ち手のように、親が setPointerCapture して離す・動かすの通知が自分に届かなくなる要素でも消えるよう、
   押している間だけ document の捕捉段階で見張る（要素自身の pointerup だけに頼ると、持ち手の説明文が一度出ると消えなかった：台帳Z-95） */
function armTip(el){
  const text=el.getAttribute('aria-label');if(!text||el._tipped)return;el._tipped=1;el.title=text;
  let t=0,off=null,x0=0,y0=0,pid=-1;
  const stop=()=>{if(off){off();off=null}};
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    clearTimeout(t);stop();x0=e.clientX;y0=e.clientY;pid=e.pointerId;
    t=setTimeout(()=>showTip(el,text),480);
    const up=ev=>{if(ev.pointerId!==pid)return;clearTimeout(t);stop();hideTipLater(ev.type==='pointercancel'?0:900)};
    const mv=ev=>{if(ev.pointerId!==pid)return;if(Math.hypot(ev.clientX-x0,ev.clientY-y0)>8){clearTimeout(t);stop();hideTip()}};
    document.addEventListener('pointerup',up,true);document.addEventListener('pointercancel',up,true);document.addEventListener('pointermove',mv,true);
    off=()=>{document.removeEventListener('pointerup',up,true);document.removeEventListener('pointercancel',up,true);document.removeEventListener('pointermove',mv,true)};
  });
}
function armTips(root){root.querySelectorAll('[aria-label]').forEach(armTip)}

function paneGrab(bar,o){
  if(!bar)return;const PK='am_pane';let d=null;
  const load=()=>{try{return JSON.parse(localStorage.getItem(PK)||'{}')||{}}catch(_){return{}}};
  const store=v=>{try{const q=load();if(v>0)q[o.key]=v;else delete q[o.key];localStorage.setItem(PK,JSON.stringify(q))}catch(_){}};
  const cur=()=>parseInt(o.host.style.getPropertyValue(o.name))||0;
  const set=v=>{if(v>0)o.host.style.setProperty(o.name,Math.round(v)+'px');else o.host.style.removeProperty(o.name)};
  const lim=v=>cl(v,o.min||100,Math.max(300,innerHeight*3));
  set(load()[o.key]);bar.style.touchAction='none';
  bar.addEventListener('pointerdown',e=>{if(e.button>0)return;d={id:e.pointerId,y:e.clientY,h:o.measure()};try{bar.setPointerCapture(e.pointerId)}catch(_){}bar.classList.add('drag');e.preventDefault()});
  bar.addEventListener('pointermove',e=>{if(d&&e.pointerId===d.id)set(lim(d.h+e.clientY-d.y))});
  const end=e=>{if(d&&e.pointerId===d.id){d=null;bar.classList.remove('drag');store(cur())}};
  bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end);
  bar.addEventListener('dblclick',()=>{set(0);store(0)});
  bar.addEventListener('keydown',e=>{
    if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
    set(lim(o.measure()+(e.key==='ArrowDown'?1:-1)*(e.shiftKey?64:24)));store(cur());e.preventDefault();e.stopPropagation()})}

function memoDecode(u8){
  let s=0,enc='utf-8';
  if(u8.length>=3&&u8[0]===0xEF&&u8[1]===0xBB&&u8[2]===0xBF){s=3}
  else if(u8.length>=2&&u8[0]===0xFF&&u8[1]===0xFE){enc='utf-16le';s=2}
  else if(u8.length>=2&&u8[0]===0xFE&&u8[1]===0xFF){enc='utf-16be';s=2}
  const body=s?u8.subarray(s):u8;let t;
  try{t=new TextDecoder(enc,{fatal:true}).decode(body)}
  catch(_){try{t=new TextDecoder('shift_jis').decode(body)}catch(_){t=new TextDecoder('utf-8').decode(body)}}   /* UTF-8でなければShift_JIS（日本語のtxtに多い） */
  return t.replace(/\r\n?/g,'\n');
}
function memoDownload(blob,name){
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),30000);
}

/* ===== モード選択（本体の244-modes.jsと同じ作り）。お絵かき本体のメモ帳・画像の見比べは、本体の画面のモード一覧にある（VPのモードは、そこへも足す。paint.js） ===== */
const MODES=[
  {id:'edit',ico:'🎨',name:'お絵かき（本体）',note:'読み込んだお絵かき本体の画面です。'}
];
const MODE={cur:'edit',pull:56,ratio:1.6};

function modeIsOpen(){return !$('modes').hidden}
function modeUi(){
  const cur=CONSOLE.modeId();MODE.cur=cur;
  $('mdl').innerHTML='';
  for(const m of MODES){
    const b=document.createElement('button');b.className='mdi';b.dataset.mode=m.id;b.disabled=!!m.off;
    const here=m.id===cur;
    b.setAttribute('aria-current',here?'true':'false');
    b.innerHTML='<b></b><span></span>';b.firstChild.textContent=m.ico+' '+m.name+(here?'（いま）':'');b.lastChild.textContent=m.note;
    b.onclick=()=>modeSet(m.id);
    $('mdl').appendChild(b);
    if(m.part&&typeof partActions==='function')$('mdl').appendChild(partActions(m));   /* 取り込んだHTMLの項目だけ、出力・ビジュアルプログラミングで開く・外す（2474-mode-parts.js） */
  }
  if(typeof partAddBar==='function')$('mdl').appendChild(partAddBar());   /* 「HTMLを足す」 */
}
function modeOpen(){
  if(modeIsOpen())return;
  modeUi();$('modes').hidden=false;
  const f=$('mdl').querySelector('button:not(:disabled)');if(f)try{f.focus({preventScroll:true})}catch(_){}
}
function modeClose(){$('modes').hidden=true}
/* モードを切り替える。コンソールを開いている時にコンソール以外のモードへ移る時は、先にコンソールを閉じる（本体の再生の状態は閉じる時に戻る）。コンソール1⇄2は、閉じずに入れ替える */
function modeSet(id){
  const m=MODES.find(x=>x.id===id);if(!m||m.off)return;
  modeClose();
  if(!m.con&&CONSOLE.isOpen())CONSOLE.close();
  if(m.open)m.open();
  MODE.cur=CONSOLE.modeId();
}
$('mdx').onclick=modeClose;$('mdbk').onclick=modeClose;
/* Escapeは、閉じるものがある時だけここで受ける（他の既存のEscape処理より先＝キャプチャ） */
addEventListener('keydown',e=>{if(e.key==='Escape'&&modeIsOpen()){modeClose();e.stopImmediatePropagation();e.preventDefault()}},true);

/* 右の縁から引っ張る。他のタッチ・ペンが触れている間は始めない（マウスは複数同時に無いので数えない） */
const _mdPtr=new Set();
addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'&&e.target!==$('modeEdge'))_mdPtr.add(e.pointerId)},true);
['pointerup','pointercancel'].forEach(t=>addEventListener(t,e=>_mdPtr.delete(e.pointerId),true));
addEventListener('blur',()=>_mdPtr.clear());document.addEventListener('visibilitychange',()=>_mdPtr.clear());
(()=>{
  const eg=$('modeEdge');let g=null;
  eg.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||_mdPtr.size>0||(e.pointerType==='mouse'&&e.button!==0))return;
    g={id:e.pointerId,x:e.clientX,y:e.clientY};try{eg.setPointerCapture(e.pointerId)}catch(_){}
  });
  eg.addEventListener('pointermove',e=>{
    if(!g||e.pointerId!==g.id)return;
    const dx=g.x-e.clientX,dy=Math.abs(e.clientY-g.y);
    if(dx>=MODE.pull&&dx>=MODE.ratio*dy){g=null;modeOpen()}
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(t=>eg.addEventListener(t,e=>{if(g&&e.pointerId===g.id)g=null}));
})();

/* ===== コンソールの枠（本体の245-console.jsと同じ作り） ===== */
const CONSOLE={labs:[],cur:null,els:{},
  reg(l){if(!this.labs.some(x=>x.id===l.id||x.no===l.no))this.labs.push(l)},
  isOpen(){return !$('cons').hidden},
  lab(){return this.labs.find(x=>x.id===this.cur)||null},
  /* 開いているコンソールのモードid（開いていなければ編集） */
  modeId(){const l=this.isOpen()?this.lab():null;return l?l.mode:'edit'},
  /* id＝試作のid（'memo'｜'vp'）。開いている間に別のコンソールへ移る時は、閉じずに入れ替える（本体の再生の記録はそのまま） */
  open(id){
    const l=this.labs.find(x=>x.id===id);if(!l)return;
    if(!this.isOpen()){
      paintPause(true);hideTip();
      $('cons').hidden=false;document.body.classList.add('consOpen');
    }
    this.show(id);
  },
  close(){
    if(!this.isOpen())return;
    const l=this.lab();if(l&&l.leave)try{l.leave()}catch(_){}
    $('cons').hidden=true;document.body.classList.remove('consOpen');MODE.cur='edit';
    paintPause(false);paintHost();
  },
  show(id){
    const l=this.labs.find(x=>x.id===id);if(!l)return;
    const prev=this.lab();if(prev&&prev!==l&&prev.leave)try{prev.leave()}catch(_){}
    this.cur=id;MODE.cur=l.mode;
    const tt=l.title||(l.ico+' コンソール'+l.no+'（'+l.name+'）');   /* title＝取り込んだHTMLのモード（番号なし。台帳Z-283） */
    $('cstl').textContent=tt;
    $('cons').setAttribute('aria-label',l.title?l.name:'コンソール'+l.no+'（'+l.name+'）');
    for(const k in this.els)this.els[k].hidden=k!==id;   /* 見せるのは、このコンソールの試作だけ */
    if(!this.els[id]){const el=document.createElement('div');el.dataset.lab=id;$('csbody').appendChild(el);this.els[id]=el;try{l.mount(el)}catch(e){el.textContent='この試作を開けませんでした：'+(e&&e.message||e)}}
    this.els[id].hidden=false;
    if(l.enter)try{l.enter()}catch(_){}
  }
};
$('csx').onclick=()=>CONSOLE.close();
addEventListener('keydown',e=>{if(e.key==='Escape'&&CONSOLE.isOpen()&&!modeIsOpen()){if(CONSOLE.onEsc&&CONSOLE.onEsc()){e.stopImmediatePropagation();e.preventDefault();return}CONSOLE.close();e.stopImmediatePropagation();e.preventDefault()}},true);   /* onEsc＝コンソールの中の開いている窓（メニューなど）を先に閉じる。閉じたらtrue */

/* ===== マニュアル窓（本体の2467-manual.jsと同じ作り。ページはVPが足す） ===== */
const MANPAGES=[];
let manCur='';
function manLiveUpdate(){
  const p=MANPAGES.find(x=>x.id===manCur),e=$('manLive');if(!e)return;
  const t=p&&p.live?p.live():'';if(e.hidden!==!t)e.hidden=!t;if(e.textContent!==t)e.textContent=t;
}
function manShow(id){
  const p=MANPAGES.find(x=>x.id===id)||MANPAGES[0];manCur=p.id;
  $('manTitle').textContent='📖 マニュアル ／ '+p.title;
  $('manBody').innerHTML=typeof p.html==='function'?p.html():p.html;
  document.querySelectorAll('#manTb button').forEach(b=>b.classList.toggle('on',b.dataset.p===p.id));
  manLiveUpdate();$('man').scrollTop=0;
}
function manOpen(id){
  const tb=$('manTb');
  if(tb.children.length!==MANPAGES.length){tb.innerHTML='';MANPAGES.forEach(p=>{const b=document.createElement('button');b.dataset.p=p.id;b.textContent=p.title;b.onclick=()=>manShow(p.id);tb.appendChild(b)})}
  $('man').hidden=false;manShow(id||manCur);$('manX').focus();
}
function manClose(){$('man').hidden=true}
$('manX').onclick=manClose;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('man').hidden)manClose()});

/* ===== 設定の窓口 SETAPI（本体の2481-setapi.jsと同じ約束：list／get／set／onInit／add）。本体を読み込んでいる間は、本体の設定も並ぶ ===== */
const SETAPI={items:[],by:{},ready:false,ext:[]};
function setapiInit(){
  if(SETAPI.ready)return;SETAPI.ready=true;
  const L=PAINT.link;
  if(L)try{for(const v of L.settings.list())SETAPI.add(Object.assign({},v,{get:()=>L.settings.get(v.id).value,set:x=>{L.settings.set(v.id,x)}}))}catch(_){}
  for(const f of SETAPI.ext){try{f(SETAPI.add)}catch(_){}}
}
/* 本体を読み込み直した時は、作り直す */
function setapiReset(){SETAPI.ready=false;SETAPI.items=[];SETAPI.by={}}
SETAPI.item=function(id){setapiInit();return Object.prototype.hasOwnProperty.call(SETAPI.by,id)?SETAPI.by[id]:null};
/* 外へ渡す形（関数は渡さない）。value＝いまの値 */
SETAPI.view=function(it){const o={id:it.id,group:it.group,label:it.label,kind:it.kind,note:it.note,value:it.get()};
  if(it.kind==='number'){o.min=it.min;o.max=it.max;o.step=it.step;o.unit=it.unit}else o.choices=it.choices.map(c=>[c[0],c[1]]);return o};
SETAPI.list=function(){setapiInit();return SETAPI.items.map(SETAPI.view)};
SETAPI.get=function(id){const it=SETAPI.item(id);if(!it)return{ok:false,reason:'知らない設定です：'+String(id).slice(0,64)};return Object.assign({ok:true},SETAPI.view(it))};
/* 値を確かめて入れる。入れた後の値を読み直し、頼んだ値と違えば（確認でやめた等）ok:false で、いまの値を返す */
SETAPI.set=function(id,v){
  const it=SETAPI.item(id);if(!it)return{ok:false,reason:'知らない設定です：'+String(id).slice(0,64)};
  const before=it.get();let want;
  if(it.kind==='number'){
    const n=typeof v==='number'?v:(typeof v==='string'&&v.trim()!==''?Number(v):NaN);
    if(!Number.isFinite(n))return{ok:false,reason:'数で指定してください',value:before};
    want=Math.round(n);
    if(want<it.min||want>it.max)return{ok:false,reason:'範囲は '+it.min+' 〜 '+it.max+' です',value:before,min:it.min,max:it.max};
  }else{
    if(typeof v!=='string'||!it.choices.some(c=>c[0]===v))return{ok:false,reason:'選べる値は '+it.choices.map(c=>c[0]).join('・')+' です',value:before,choices:it.choices.map(c=>c[0])};
    want=v;
  }
  if(want===before)return{ok:true,id,before,value:before};
  try{it.set(want)}catch(e){return{ok:false,reason:'変えられませんでした',value:it.get()}}
  const after=it.get();
  if(after!==want)return{ok:false,reason:'変わりませんでした（確認でやめた、または反映できませんでした）',value:after};
  return{ok:true,id,before,value:after};
};
SETAPI.add=function(it){setapiInit();if(!it||typeof it.id!=='string'||Object.prototype.hasOwnProperty.call(SETAPI.by,it.id))return false;SETAPI.items.push(it);SETAPI.by[it.id]=it;return true};
SETAPI.onInit=function(f){if(typeof f!=='function')return;SETAPI.ext.push(f);if(SETAPI.ready){try{f(SETAPI.add)}catch(_){}}};
