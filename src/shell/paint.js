/* ===== お絵かき本体を読み込んで使う =====
   本体（animate-painting の index.html）は、このアプリに含めない。使う人が選んだファイルを端末に覚えて、枠（iframe）で開く。
   本体との受け渡しは、本体の受け渡し口 `amLink` だけを使う（本体の 2482-link.js。AGENTS.md §0.5）。本体の中の名前には触れない。 */
const PAINT={text:'',name:'',at:0,frame:null,link:null};
const paintIsApp=t=>/\bconst amLink\s*=/.test(t)&&/\bsetHost\(/.test(t);
function paintDb(){return new Promise((res,rej)=>{const q=indexedDB.open('am_vpapp',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function paintKv(v){const db=await paintDb();try{return await new Promise((res,rej)=>{const t=db.transaction('kv',v?'readwrite':'readonly'),s=t.objectStore('kv'),q=v?s.put(v,'app'):s.get('app');t.oncomplete=()=>res(q.result);t.onerror=t.onabort=()=>rej(t.error)})}finally{db.close()}}
function paintInfo(){
  $('paintInfo').textContent=PAINT.name?'読み込んである本体：'+PAINT.name+'（'+new Date(PAINT.at).toLocaleString('ja-JP')+' に読み込み）':'';
}
function paintMount(){
  if(PAINT.frame){PAINT.frame.remove();PAINT.frame=null}
  PAINT.link=null;setapiReset();document.body.classList.remove('paintOn');$('paintStart').hidden=false;paintInfo();
  if(!PAINT.text)return;
  const f=document.createElement('iframe');f.id='paintFrame';f.title='お絵かき本体';f.setAttribute('allow','fullscreen; clipboard-read; clipboard-write');
  f.onload=()=>{
    let L=null;try{L=f.contentWindow.amLink}catch(_){}
    if(!L){note('お絵かき本体を開けませんでした（受け渡し口が使えません）',9000);return}
    PAINT.link=L;setapiReset();document.body.classList.add('paintOn');$('paintStart').hidden=true;paintHost();if(CONSOLE.isOpen())L.pause(true);
  };
  f.srcdoc=PAINT.text;$('paint').appendChild(f);PAINT.frame=f;
}
/* VPのモードを、本体のモード一覧にも出す（本体の画面からVPへ移れるようにする） */
function paintHost(){
  const L=PAINT.link;if(!L)return;
  const modes=MODES.filter(m=>m.id!=='edit').map(m=>({id:m.id,ico:m.ico,name:m.name,note:m.note,before:m.id==='cons2'?'cons3':undefined}));
  L.setHost({modes,open:id=>modeSet(id),drop:fs=>vpDrop(fs)});
}
function paintPause(on){if(PAINT.link)try{PAINT.link.pause(on)}catch(_){}}
async function paintLoad(file){
  const t=memoDecode(new Uint8Array(await file.arrayBuffer()));
  if(!paintIsApp(t)){note('「'+file.name+'」は、お絵かき本体ではないか、古い版です（本体の新しい index.html を選んでください）',9000);return false}
  PAINT.text=t;PAINT.name=file.name;PAINT.at=Date.now();
  try{await paintKv({name:PAINT.name,at:PAINT.at,text:t})}catch(_){note('本体をこの端末に覚えられませんでした。次に開く時は、もう一度選んでください',9000)}
  paintMount();return true;
}
/* 本体のコードを、VPで開く（読む・直して動かす。覚えている本体そのものは変わらない） */
function paintSource(){
  if(!PAINT.text){note('先に、お絵かき本体を読み込んでください');$('paintFile').click();return}
  vplImportFile(new File([PAINT.text],PAINT.name||'index.html',{type:'text/html'}));
}
/* HTML・JSONを落とした時（本体の画面に落とした分も、ここへ渡ってくる） */
function vpDrop(fs){
  const isHtml=f=>/\.(x?html?)$/i.test(f.name||'')||f.type==='text/html';
  const hs=fs.filter(isHtml),js=fs.filter(f=>/\.json$/i.test(f.name||'')||f.type==='application/json');
  if(js.length){ftLoad();for(const f of js)ftImportFile(f);if(FTC.root)FTC.root.open=true}
  if(hs.length)vplImportFile(hs[0],hs.length>1?hs.length-1:0);
  if(!hs.length&&!js.length)note('HTMLかJSONのファイルを落としてください（画像は、お絵かきの画面に落とすと作品へ追加されます）');
}
const dropIsFiles=e=>!!(e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files'));
let dropTm=0;
function dropHint(on){
  clearTimeout(dropTm);let d=$('drophint');
  if(!on){if(d)d.hidden=true;document.body.classList.remove('dropping');return}
  if(!d){d=document.createElement('div');d.id='drophint';d.className='drophint';d.setAttribute('aria-hidden','true');d.textContent='HTMLファイルをここへ落とすと、ビジュアルプログラミングに読み込みます';document.body.appendChild(d)}
  d.hidden=false;document.body.classList.add('dropping');dropTm=setTimeout(()=>dropHint(false),1500);
}
addEventListener('dragover',e=>{if(!dropIsFiles(e))return;e.preventDefault();try{e.dataTransfer.dropEffect='copy'}catch(_){}dropHint(true)});
addEventListener('dragleave',e=>{if(!e.relatedTarget)dropHint(false)});
addEventListener('dragend',()=>dropHint(false));
addEventListener('drop',e=>{if(!dropIsFiles(e))return;e.preventDefault();dropHint(false);const fs=[...(e.dataTransfer.files||[])];if(fs.length)vpDrop(fs)});
$('paintPick').onclick=()=>$('paintFile').click();
$('paintToVp').onclick=()=>modeSet('cons2');
$('paintFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f&&await paintLoad(f))modeSet('edit')};
