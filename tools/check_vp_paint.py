#!/usr/bin/env python3
"""お絵かき本体との受け渡しの検査（台帳Z-319の新しい作り：本体は別のアプリ。VPが選んだ本体を枠で開き、本体の受け渡し口 amLink だけで話す）。
使い方：python3 tools/check_vp_paint.py $PWD/dist/index.html   （本体は ../animate-painting/index.html か、環境変数 AM_PAINT）
群：
  A 本体の読み込み：本体でないHTMLは断る／選び直すと入れ替わる／画面を読み込み直しても覚えている
  B appPaint（VPの枠の中のページから）：読み込む前は理由つきで断る／許可は動かしている間に1回／許可しないと何も変わらない／絵・作品のやり取り
  C 本体の画面から落とした分／本体のコードをVPで開く／後始末（pageerror なし）"""
import sys, os, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paintfx; paintfx.need_paint()
from playwright.sync_api import sync_playwright
F = sys.argv[1]; ok = ng = 0
def chk(n, c, x=''):
    global ok, ng
    if c: ok += 1; print('OK ', n)
    else: ng += 1; print('NG ', n, x)
PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
SRC = """<!doctype html>
<html><head><meta charset="utf-8"></head><body><div id="out">-</div>
<script>
window.go = async function (op, a) {
  var r;
  try { r = await appPaint[op].apply(null, a || []); } catch (e) { r = { thrown: String(e) }; }
  document.getElementById('out').textContent = JSON.stringify(r).slice(0, 80);
  return r;
};
</script></body></html>"""
tmp = tempfile.mkdtemp(prefix='vppaint_')
NOTAPP = os.path.join(tmp, 'notapp.html'); open(NOTAPP, 'w', encoding='utf-8').write('<!doctype html><html><body><h1>ただのページ</h1></body></html>')
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 1000, 'height': 900}).new_page(); errs = []; dlg = []; mode = {'accept': True}
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    def on_dialog(d):
        dlg.append(d.message[:30]); d.accept() if mode['accept'] else d.dismiss()
    pg.on('dialog', on_dialog)
    pg.goto('file://' + F); pg.wait_for_timeout(900)
    ev = lambda js, a=None: pg.evaluate(js, a) if a is not None else pg.evaluate(js)
    pe = lambda js, a=None: paintfx.pe(pg, js, a)
    def frame():
        return pg.query_selector('#vpFrame').content_frame()
    def run_src():
        ev("s=>vplSetSource(s,true)", SRC); pg.wait_for_function("()=>VPL.ready===true", timeout=6000); pg.wait_for_timeout(300)
    # ---------- B（読み込む前）
    ev("()=>modeSet('cons2')"); pg.wait_for_function("()=>VPL.ready===true", timeout=6000); run_src()
    chk('B 枠の中に appPaint がある（4つの操作・凍結）', frame().evaluate("()=>Object.keys(appPaint).sort().join()==='addImage,image,project,setProject'&&Object.isFrozen(appPaint)"))
    n0 = len(dlg); r = frame().evaluate("()=>go('image')")
    chk('B 本体を読み込む前は、確認を出さず、読み込む方法つきの理由で断る', (not r['ok']) and '本体を読み込んでいません' in r['reason'] and len(dlg) == n0, r)
    # ---------- A 読み込み
    ev("()=>{try{localStorage.setItem('am_ui','win')}catch(e){}}")
    pg.set_input_files('#paintFile', NOTAPP); pg.wait_for_timeout(500)
    chk('A 本体でないHTMLは断り、知らせが出る（本体は入れ替わらない）', ev("()=>!PAINT.text&&!PAINT.link&&/本体ではないか/.test($('ht').textContent)&&!$('hint').hidden"))
    paintfx.attach(pg)
    at0 = ev("()=>PAINT.at"); name0 = ev("()=>PAINT.name")
    chk('A 本体の index.html を選ぶと、枠で開き、受け渡し口がつながる', ev("()=>!!PAINT.link&&document.body.classList.contains('paintOn')&&!!document.querySelector('#paint #paintFrame')") and name0 == 'index.html', name0)
    chk('A 本体は、枠の中で動く（同じ場所の保存を使うため、枠は sandbox なし＝VPと同じ出どころ）', ev("()=>!document.querySelector('#paintFrame').hasAttribute('sandbox')") and pe("()=>typeof amLink==='object'&&amLink.hello().v>=1"))
    # ---------- B 受け渡し
    run_src()
    n1 = len(dlg); r = frame().evaluate("()=>go('image')")
    chk('B 絵を受け取ると、許可を1回聞き、PNGのデータURLが返る', len(dlg) == n1 + 1 and r['ok'] and r['data'].startswith('data:image/png;base64,') and len(r['data']) > 1000, (dlg[n1:], str(r)[:100]))
    r = frame().evaluate("()=>go('project')")
    chk('B 作品を受け取れる（許可は聞き直さない）', len(dlg) == n1 + 1 and r['ok'] and isinstance(r['data'], str) and len(r['data']) > 200, str(r)[:100])
    proj = r['data']
    ac0 = pe("()=>AC.length")
    r = frame().evaluate("(u)=>go('addImage',[u,'点'])", PNG)
    chk('B 絵を足すと、本体の作品にオブジェクトが1つ増える', r['ok'] and pe("()=>AC.length") == ac0 + 1, (r, pe("()=>AC.length"), ac0))
    log = ev("()=>[...document.querySelectorAll('#vpLog div')].map(d=>d.textContent)")
    chk('B ログに「絵を足した」が残る', any('絵を足した' in t for t in log), log[-2:])
    r = frame().evaluate("(t)=>go('setProject',[t])", proj)
    chk('B 作品を読み込ませると、元の作品に戻る（オブジェクト数が元通り）', r['ok'] and pe("()=>AC.length") == ac0, (r, pe("()=>AC.length"), ac0))
    r = frame().evaluate("()=>go('setProject',['これは作品ではない'])")
    chk('B 作品でない文字は、理由つきで断る（本体は壊れない）', (not r['ok']) and r['reason'] and pe("()=>AC.length") == ac0, str(r)[:100])
    r = frame().evaluate("()=>go('addImage',['data:text/plain,x','x'])")
    chk('B 画像でないものも断る', not r['ok'], str(r)[:100])
    # 許可しない
    mode['accept'] = False; run_src(); n2 = len(dlg)
    r = frame().evaluate("()=>go('project')")
    chk('B 許可しないと、何も返らず、理由が返る', len(dlg) == n2 + 1 and (not r['ok']) and '許可していません' in r['reason'], (dlg[n2:], r))
    r = frame().evaluate("(u)=>go('addImage',[u,'点'])", PNG)
    chk('B 許可しなかった後は、同じ動かしている間、聞き直さずに断り、作品は変わらない', len(dlg) == n2 + 1 and not r['ok'] and pe("()=>AC.length") == ac0, (dlg[n2:], r))
    mode['accept'] = True; run_src(); n3 = len(dlg)
    r = frame().evaluate("()=>go('project')")
    chk('B 動かし直すと聞き直し、許可すると使える', len(dlg) == n3 + 1 and r['ok'])
    r = frame().evaluate("()=>{try{appPaint.image=1;appPaint.evil=1}catch(e){}return Object.keys(appPaint).sort().join()+'|'+typeof appPaint.image}")
    chk('B appPaint は書き換えられない', r == 'addImage,image,project,setProject|function', r)
    # ---------- A 入れ替え・覚える
    pg.wait_for_timeout(1100)
    paintfx.attach(pg, sample=False)
    chk('A 選び直すと、本体の枠が入れ替わる（読み込んだ時刻が新しくなる）', ev("()=>PAINT.at") > at0 and ev("()=>!!PAINT.link"), (at0, ev("()=>PAINT.at")))
    pg.reload(); pg.wait_for_function("()=>!!PAINT.link", timeout=40000); pg.wait_for_timeout(500)
    chk('A 画面を読み込み直しても、覚えた本体が自動で開く（選び直し不要）', ev("()=>PAINT.name==='index.html'&&document.body.classList.contains('paintOn')"))
    # ---------- C
    n = ev("()=>MODES.map(m=>m.id).join()")
    ev("()=>modeSet('paintsrc')"); pg.wait_for_function("()=>CONSOLE.isOpen()&&VPL.src.length>900000", timeout=20000)
    chk('C 「本体のコードをVPで開く」で、VPに本体のコードが読み込まれる', ev("()=>CONSOLE.cur==='vp'&&VPL.src.length>900000"), n)
    chk('C pageerror なし', not errs, errs[:2])
    b.close()
print('OK', ok, ' NG', ng); sys.exit(1 if ng else 0)
