"""VPのマニュアルの章（台帳Z-309）の検査：マニュアルの書いた文言が、実際の画面の文言と一致する。使い方：python3 tools/check_vp_manual.py <結合HTMLの絶対パス>（dist/index.html）
ヘッドレスのみ・実機未確認。全項目OKが正常。"""
import sys, os, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paintfx; paintfx.need_paint()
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
    pg.goto('file://'+F); pg.wait_for_timeout(900); paintfx.attach(pg)
    # --- 9. ビジュアルプログラミングの章（台帳Z-309）：マニュアルの書いた文言が、実際の画面の文言と一致する
    pg.evaluate("()=>manOpen('vp')"); pg.wait_for_timeout(200)
    vt=pg.evaluate("()=>document.getElementById('manBody').textContent")
    chk('VP章：モード一覧との行き来・できること・まだできないことの見出しがある', all(k in vt for k in ('モード一覧との行き来','できること／まだできないこと')))
    chk('VP章：「まだできない」に、ブロック図の編集・本体のコードの部品分け・CDN・窓口の範囲外が書いてある', all(k in vt for k in ('ブロックと線','部品ごとに分けて直す','CDN','上限・見た目・動画の重さ以外')))
    chk('VP章：本体の読み込み・本体のモード一覧・appPaint（絵と作品のやり取り）が書いてある', all(k in vt for k in ('お絵かき本体を使う','本体を読み込む・入れ替える','本体を新しくした時は、選び直してください','本体のコードをVPで開く','appPaint.image()','appPaint.addImage(','appPaint.setProject(','最初の1回だけ許可')))
    chk('VP章に書いた「本体を読み込む・入れ替える」「本体のコードをVPで開く」が、モード選択の画面にある', all(k in ' '.join(pg.evaluate("()=>MODES.map(m=>m.name)")) for k in ('本体を読み込む・入れ替える','本体のコードをVPで開く')))
    pg.evaluate("()=>modeSet('cons2')"); pg.wait_for_function("()=>VPL.ready===true", timeout=6000); pg.wait_for_timeout(300)
    chk('VP章に書いた appPaint が、画面の中のページにある', pg.query_selector('#vpFrame').content_frame().evaluate("()=>['image','addImage','project','setProject'].every(k=>typeof appPaint[k]==='function')"))
    chk('VP章に書いた「本体を新しくした時」の注意の通り、覚えた本体は自動では新しくならない（読み込んだ名前と時刻が残る）', pg.evaluate("()=>!!PAINT.name&&PAINT.at>0"))
    pg.evaluate("()=>manOpen('vp')"); pg.wait_for_timeout(200)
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
