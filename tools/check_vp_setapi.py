#!/usr/bin/env python3
"""VPから使う本体の設定の窓口（SETAPI）の検査：枠の中のページの appSettings・VPの「⚙ 本体の設定」欄・VP自身の上限（台帳Z-308）。
使い方：python3 tools/check_vp_setapi.py $PWD/dist/index.html   （本体＋VPを結合したもの）
群：
  S2 枠の中のページ：読むのは確認なし／変えるのは初回だけ許可／許可しないと変わらない／動かし直すと聞き直す／不正な値・知らない設定／ログ
  S3 VPの「⚙ 本体の設定」欄：一覧・変更・理由の表示・高さの持ち手
  S5 VP自身の上限（limit.vps／vpv／vpk）：窓口に出る・変わる・端末に覚える（am_vplab_cfg）・本体の am_limits には書かない・旧い値の読み移し
  S4 触れないもの：作品・Undo・VPのソース・pageerror"""
import sys, json
from playwright.sync_api import sync_playwright
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paintfx; paintfx.need_paint()
F = sys.argv[1]; ok = ng = 0
def chk(n, c, x=''):
    global ok, ng
    if c: ok += 1; print('OK ', n)
    else: ng += 1; print('NG ', n, x)
SRC = """<!doctype html>
<html><head><meta charset="utf-8"></head><body>
<div id="out">-</div>
<script>
window.R = {};
window.go = async function (op, id, v) {
  var r;
  try { r = op === 'list' ? await appSettings.list() : op === 'get' ? await appSettings.get(id) : await appSettings.set(id, v); }
  catch (e) { r = { thrown: String(e) }; }
  window.R[op + ':' + id + ':' + JSON.stringify(v)] = r;
  document.getElementById('out').textContent = JSON.stringify(r).slice(0, 200);
  return r;
};
</script></body></html>"""
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1000, 'height': 900})
    pg = ctx.new_page(); errs = []; dlg = []; mode = {'accept': True}
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    def on_dialog(d):
        dlg.append(d.message[:40]); d.accept() if mode['accept'] else d.dismiss()
    pg.on('dialog', on_dialog)
    pg.goto('file://' + F); pg.wait_for_timeout(900); paintfx.attach(pg)
    ev = lambda js, a=None: pg.evaluate(js, a) if a is not None else pg.evaluate(js)
    pe = lambda js, a=None: paintfx.pe(pg, js, a)   # 本体の枠の中で評価する（LIM・SKIN など本体の名前）
    # ---------- S2 枠の中のページ
    ev("()=>modeSet('cons2')"); pg.wait_for_function("()=>VPL.ready===true", timeout=6000); pg.wait_for_timeout(250)
    ev("s=>vplSetSource(s,true)", SRC); pg.wait_for_function("()=>VPL.ready===true", timeout=6000); pg.wait_for_timeout(300)
    fr = pg.query_selector('#vpFrame').content_frame()
    chk('S2 枠は隔離したまま（sandbox は allow-scripts だけ）', pg.get_attribute('#vpFrame', 'sandbox') == 'allow-scripts')
    chk('S2 枠の中に appSettings がある', fr.evaluate("()=>typeof appSettings==='object'&&typeof appSettings.set==='function'"))
    n0 = len(dlg)
    r = fr.evaluate("()=>go('list')")
    chk('S2 一覧を読むのに、確認は出ない', r['ok'] and len(r['items']) >= 15 and len(dlg) == n0, (len(dlg) - n0))
    r = fr.evaluate("()=>go('get','limit.cv')"); chk('S2 いまの値を読める（確認なし）', r['ok'] and r['value'] == 8192 and len(dlg) == n0, r)
    r = fr.evaluate("()=>go('get','zzz')"); chk('S2 知らない設定は理由つきで断る', (not r['ok']) and r['reason'], r)
    mode['accept'] = False
    r = fr.evaluate("()=>go('set','limit.cv',7000)")
    chk('S2 許可しないと変わらず、理由が返る', len(dlg) == n0 + 1 and (not r['ok']) and '許可' in r['reason'] and pe("()=>LIM.cv") == 8192, (dlg[n0:], r))
    r = fr.evaluate("()=>go('set','limit.cv',7100)")
    chk('S2 許可しなかった後は、同じ動かしている間、聞き直さずに断る', len(dlg) == n0 + 1 and not r['ok'] and pe("()=>LIM.cv") == 8192, dlg[n0:])
    mode['accept'] = True
    ev("()=>vplRun()"); pg.wait_for_function("()=>VPL.ready===true", timeout=6000); pg.wait_for_timeout(300)
    fr = pg.query_selector('#vpFrame').content_frame(); n1 = len(dlg)
    r = fr.evaluate("()=>go('set','limit.cv',7000)")
    chk('S2 動かし直すと聞き直し、許可すると変わる', len(dlg) == n1 + 1 and r['ok'] and r['before'] == 8192 and r['value'] == 7000 and pe("()=>LIM.cv") == 7000 and pe("()=>$('limCv').value") == '7000', (dlg[n1:], r))
    r = fr.evaluate("()=>go('set','limit.cv',7500)")
    chk('S2 許可した後は、聞かずに変えられる', len(dlg) == n1 + 1 and r['ok'] and pe("()=>LIM.cv") == 7500, dlg[n1:])
    log = ev("()=>[...document.querySelectorAll('#vpLog div')].map(d=>d.textContent)")
    chk('S2 ログに「設定を変えた」が残る（何を・いくつからいくつへ）', any('キャンバスの長辺' in t and '7000 → 7500' in t for t in log), log[-3:])
    r = fr.evaluate("()=>go('set','limit.cv',-5)"); chk('S2 範囲外は断り、値は変わらない', (not r['ok']) and pe("()=>LIM.cv") == 7500, r)
    r = fr.evaluate("()=>appSettings.set('limit.cv',{a:1})"); chk('S2 値がオブジェクトなら断る', (not r['ok']), r)
    r = fr.evaluate("()=>appSettings.set('skin.dens','comfy')"); chk('S2 見た目の設定も、許可済みなら変えられる', r['ok'] and pe("()=>SKIN.cur.dens") == 'comfy', r)
    ev("()=>SETAPI.set('skin.dens','auto')"); ev("()=>SETAPI.set('limit.cv',8192)")
    r = fr.evaluate("()=>{try{appSettings.set=1;appSettings.evil=1}catch(e){}return Object.keys(appSettings).join()}")
    chk('S2 appSettings は書き換えられない（凍結）', r == 'list,get,set', r)
    chk('S2 VPのソース（出力するHTML）には、枠へ足す部品が混ざらない', ev("()=>VPL.src")==SRC and ev("()=>!VPL.src.includes('__vp_ov')&&vplInject(VPL.src).includes('__vp_ov')"))
    # ---------- S3 VPの欄
    chk('S3 VPに「⚙ 本体の設定」の畳んだ欄がある（上の列にボタンは増えない）', ev("()=>!!document.querySelector('#vpCfg')&&!document.querySelector('#vpCfg').open&&document.querySelectorAll('#vpStText,#vpStPaint,#vpSave,#vpFile').length===4"))
    pg.click('#vpCfg > summary'); pg.wait_for_timeout(200)
    rows = ev("()=>document.querySelectorAll('#vpCfgList .row').length")
    chk('S3 開くと、設定の一覧が出る（グループ見出しつき）', rows >= 15 and ev("()=>document.querySelectorAll('#vpCfgList h4').length") >= 3, rows)
    chk('S3 ページから使う書き方が書いてある', 'appSettings.set("limit.cv", 6000)' in ev("()=>document.querySelector('#vpCfg').textContent"))
    inp = pg.query_selector('#vpCfgList [data-sid="limit.cv"] input'); inp.fill('6500'); inp.dispatch_event('change'); pg.wait_for_timeout(150)
    chk('S3 欄で数を変えると本体の設定が変わり、知らせが出る', pe("()=>LIM.cv") == 6500 and '6500' in ev("()=>$('vpCfgMsg').textContent"), ev("()=>$('vpCfgMsg').textContent"))
    inp = pg.query_selector('#vpCfgList [data-sid="limit.cv"] input'); inp.fill('-3'); inp.dispatch_event('change'); pg.wait_for_timeout(150)
    chk('S3 範囲外は変わらず、理由が出る', pe("()=>LIM.cv") == 6500 and '範囲' in ev("()=>$('vpCfgMsg').textContent"), ev("()=>$('vpCfgMsg').textContent"))
    sel = pg.query_selector('#vpCfgList [data-sid="skin.round"] select'); sel.select_option('sharp'); pg.wait_for_timeout(150)
    chk('S3 選択肢も欄で変えられる', pe("()=>SKIN.cur.round") == 'sharp')
    ev("()=>SETAPI.set('skin.round','auto')"); ev("()=>SETAPI.set('limit.cv',8192)")
    chk('S3 一覧の高さの持ち手がある（枠の縁で大きさを変えられる）', ev("()=>!!document.querySelector('#vpCfgGrab')&&document.querySelector('#vpCfgGrab').getAttribute('role')==='separator'"))
    # ---------- S5 VP自身の上限（本体のLIMには無く、VPが窓口へ足す）
    ids = [x['id'] for x in ev("()=>SETAPI.list()")]
    chk('S5 一覧に、VP自身の上限3つがある（本体の上限とは別のグループ内）', all(k in ids for k in ('limit.vps', 'limit.vpv', 'limit.vpk')) and 'limit.cv' in ids, ids)
    chk('S5 本体のLIMには、VPの上限は入っていない', pe("()=>!('vps' in LIM)&&!('vpv' in LIM)&&!('vpk' in LIM)"))
    r = ev("()=>SETAPI.set('limit.vps',50000)")
    chk('S5 VPの上限を変えられる（VPCFGと端末の保存が同じ）', r['ok'] and ev("()=>VPCFG.v.vps") == 50000 and json.loads(ev("()=>localStorage.getItem('am_vplab_cfg')"))['vps'] == 50000, r)
    chk('S5 本体の am_limits には書かない', 'vps' not in json.loads(pe("()=>localStorage.getItem('am_limits')||'{}'")))
    r = ev("()=>SETAPI.set('limit.vps',-1)"); chk('S5 負の値は断る', not r['ok'] and ev("()=>VPCFG.v.vps") == 50000, r)
    ev("()=>{VPCFG.x.zzz=1;SETAPI.set('limit.vpk',7)}")
    chk('S5 知らないキーは捨てずに残して書き戻す', json.loads(ev("()=>localStorage.getItem('am_vplab_cfg')")).get('zzz') == 1)
    ev("()=>SETAPI.set('limit.vps',0)")
    # 旧い版の値（本体の am_limits にあった vps）を、am_vplab_cfg が無い端末でだけ1回読み移す
    pg.evaluate("()=>{localStorage.removeItem('am_vplab_cfg');localStorage.setItem('am_limits',JSON.stringify({cv:8192,vps:1234,vpv:0,vpk:9}))}")
    pg.reload(); pg.wait_for_timeout(700)
    chk('S5 旧い版の上限（am_limits の vps・vpk）を、初回に読み移す', ev("()=>VPCFG.v.vps") == 1234 and ev("()=>VPCFG.v.vpk") == 9 and ev("()=>JSON.parse(localStorage.getItem('am_limits')).vps") == 1234)
    # ---------- S4 触れないもの
    chk('S4 pageerror なし', not errs, errs[:2])
    b.close()
print('OK', ok, ' NG', ng); sys.exit(1 if ng else 0)
