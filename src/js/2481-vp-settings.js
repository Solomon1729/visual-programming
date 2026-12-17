/* ===== VPの設定：VP自身の上限と、「⚙ 本体の設定」欄（台帳Z-308。VP側）=====
   ・設定の窓口 SETAPI は、VPの枠（shell/common.js）にあり、読み込んだ本体の設定も並べる。VPが使うのは、その list／get／set／onInit／add だけ（本体の中の名前 LIM・VD・SKIN などには、直接触れない）。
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
  n1.textContent='お絵かき本体を読み込んでいる間は、本体の細かい設定も、ここで直接変えられます（上限・見た目・動画の重さは、背景・出力タブの「⚙ 動作」と同じ設定です。ビジュアルプログラミングの上限は、ここだけにあります）。左のビューワーで動かすページからも、appSettings で読み書きできます（変えるには、動かすたびに初回だけ許可を聞きます）。';d.appendChild(n1);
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
