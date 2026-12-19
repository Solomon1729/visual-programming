/* ===== 起動：お絵かき本体のモードを足して、ビジュアルプログラミングを開く。覚えている本体があれば、裏で読み込む ===== */
/* 取り込んだHTMLのモード（part:…）が覚えてあって先に登録されていても、組み込みのモードは、その前に並べる */
const _pi=MODES.findIndex(m=>m.part);
MODES.splice(_pi<0?MODES.length:_pi,0,
  {id:'paintsrc',con:true,ico:'📜',name:'本体のコードをVPで開く',note:'読み込んだお絵かき本体のコードを、ビジュアルプログラミングで読む・直して動かします。',open(){paintSource()}},
  {id:'paintload',con:true,ico:'📂',name:'本体を読み込む・入れ替える',note:'お絵かき本体の index.html を選びます（本体を新しくした時も、ここから）。',open(){$('paintFile').click()}}
);
armTips(document.body);
modeSet('cons2');
paintKv().then(v=>{if(v&&typeof v.text==='string'&&paintIsApp(v.text)&&!PAINT.text){PAINT.text=v.text;PAINT.name=v.name;PAINT.at=v.at;paintMount()}}).catch(()=>{});
