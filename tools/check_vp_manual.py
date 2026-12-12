"""VPのマニュアルの章（台帳Z-309）の検査：マニュアルの書いた文言が、実際の画面の文言と一致する。使い方：python3 tools/check_vp_manual.py <結合HTMLの絶対パス>（dist/index.html）
ヘッドレスのみ・実機未確認。全項目OKが正常。"""
import sys, os, tempfile
from playwright.sync_api import sync_playwright
F=sys.argv[1]; OUT=tempfile.mkdtemp(prefix="szman_")+os.sep
ok=ng=0
def chk(name,cond,extra=''):
    global ok,ng
    if cond: ok+=1; print('OK  ',name,extra)
    else: ng+=1; print('NG  ',name,extra)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':420,'height':900})
    errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('file://'+F+'?start=sample'); pg.wait_for_timeout(700)
    # --- 9. ビジュアルプログラミングの章（台帳Z-309）：マニュアルの書いた文言が、実際の画面の文言と一致する
    pg.evaluate("()=>manOpen('vp')"); pg.wait_for_timeout(200)
    vt=pg.evaluate("()=>document.getElementById('manBody').textContent")
    chk('VP章：モード一覧との行き来・できること・まだできないことの見出しがある', all(k in vt for k in ('モード一覧との行き来','できること／まだできないこと')))
    chk('VP章：「まだできない」に、ブロック図の編集・本体の参照・CDN・窓口の範囲外が書いてある', all(k in vt for k in ('ブロックと線','最新のまま参照','CDN','上限・見た目・動画の重さ以外')))
    pg.evaluate("()=>{manClose();setTab('ed')}") if False else None
    labels=pg.evaluate("()=>{const t=(typeof partAddBar==='function')?partAddBar().textContent:'';return t}")
    chk('VP章に書いた「📥 HTMLを足す」が、モード一覧の画面にある', '📥 HTMLを足す' in vt and '📥 HTMLを足す' in labels, labels[:60])
    src=pg.evaluate("()=>partAddBar.toString()")
    chk('VP章に書いた「🧩 ビジュアルプログラミングのいまのソースを足す」が、画面の部品にある', '🧩 ビジュアルプログラミングのいまのソースを足す' in vt and '🧩 ビジュアルプログラミングのいまのソースを足す' in src)
    chk('VP章：本体の設定の窓口（appSettings・許可・出力HTMLには無い）が書いてある', all(k in vt for k in ('本体の設定を、ここから調べる・変える','appSettings.set("limit.cv", 6000)','初回だけ','typeof appSettings')))
    chk('VP章に書いた設定の名前（limit.cv）が、窓口に実在する', pg.evaluate("()=>!!SETAPI.item('limit.cv')"))
    pg.evaluate("()=>manClose()")
    chk('ページエラー無し', not errs, str(errs))
    print('OK',ok,' NG',ng)
    b.close()
sys.exit(1 if ng else 0)
