#!/usr/bin/env python3
"""VPのモード欄の検査：VPのアプリ（外側）のモード表と、本体の画面（枠の中）のモード一覧に足した項目（setHost）。
使い方：python3 tools/check_vp_modes.py $PWD/dist/index.html   （本体は ../animate-painting/index.html か、環境変数 AM_PAINT）
群：
  M1 外側のモード表：お絵かき・コンソール2・本体のコードをVPで開く・本体を読み込む。名前／全部押せる
  M2 本体を読み込むと、本体のモード一覧にVPの項目が足される（コンソール2は、コンソール3の前）
  M3 本体の画面→コンソール2：本体のモード選択から移れる／再生は止まる／お絵かきへ戻ると再生が戻る
  M4 二重に足さない／pageerror なし"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paintfx; paintfx.need_paint()
from playwright.sync_api import sync_playwright
F = sys.argv[1]; ok = ng = 0
def chk(n, c, x=''):
    global ok, ng
    if c: ok += 1; print('OK ', n)
    else: ng += 1; print('NG ', n, x)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 900, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto('file://' + F); pg.wait_for_timeout(900)
    ev = lambda js, a=None: pg.evaluate(js, a) if a is not None else pg.evaluate(js)
    # ---- M1 外側（VPのアプリ）
    ids = ev("()=>MODES.map(m=>m.id)")
    chk('M1 外側のモード表の並び：お絵かき・コンソール2・本体のコード・本体の読み込み', ids == ['edit', 'cons2', 'paintsrc', 'paintload'], ids)
    e = ev("()=>MODES.find(m=>m.id==='cons2')")
    chk('M1 コンソール2は con 印つきで、名前・説明がある', e and e['con'] is True and 'コンソール2（ビジュアルプログラミング）' == e['name'] and e['note'], e)
    ev("()=>modeOpen()"); pg.wait_for_timeout(250)
    li = ev("()=>[...document.querySelectorAll('#mdl .mdi')].map(b=>[b.dataset.mode,b.disabled])")
    chk('M1 モード選択の画面に並び、全部押せる', [x[0] for x in li] == ['edit', 'cons2', 'paintsrc', 'paintload'] and all(x[1] is False for x in li), li)
    nm = ev("()=>[...document.querySelectorAll('#mdl .mdi b')].map(b=>b.textContent)")
    chk('M1 名前に「コンソール2（ビジュアルプログラミング）」「本体のコードをVPで開く」「本体を読み込む」がある', 'コンソール2（ビジュアルプログラミング）' in nm[1] and '本体のコード' in nm[2] and '本体を読み込む' in nm[3], nm)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    chk('M1 本体を読み込む前は、お絵かきの画面は無く、始め方が出ている', ev("()=>!PAINT.link&&!document.body.classList.contains('paintOn')"))
    # ---- 本体を読み込む
    paintfx.attach(pg)
    # ---- M2 本体の側
    inner = paintfx.pe(pg, "()=>MODES.map(m=>m.id)")
    chk('M2 本体のモード一覧：編集・コンソール1・コンソール2・コンソール3・VPの項目（コンソール2は3の前）', inner == ['edit', 'cons1', 'cons2', 'cons3', 'paintsrc', 'paintload'], inner)
    h = paintfx.pe(pg, "()=>MODES.filter(m=>m.host).map(m=>m.id)")
    chk('M2 VPが足した項目には host 印がある', h == ['cons2', 'paintsrc', 'paintload'], h)
    chk('M2 本体の画面になり（VPのコンソールは閉じる）、再生は動いている', ev("()=>!CONSOLE.isOpen()&&document.body.classList.contains('paintOn')") and paintfx.pe(pg, "()=>!paused"))
    # ---- M3 本体の画面からコンソール2へ
    paintfx.pe(pg, "()=>modeSet('cons1')"); pg.wait_for_timeout(250)
    f = paintfx.pframe(pg)
    f.fill('#mmTa', 'テスト\n本体に触れない'); pg.wait_for_timeout(500)
    paintfx.pe(pg, "()=>modeOpen()"); pg.wait_for_timeout(250)
    f.click('.mdi[data-mode=cons2]'); pg.wait_for_timeout(500)
    sw = ev("()=>({open:CONSOLE.isOpen(),cur:CONSOLE.cur,mode:MODE.cur,t:$('cstl').textContent})")
    chk('M3 本体のモード選択から「コンソール2」へ移れる（VPのコンソールが開く）', sw['open'] and sw['cur'] == 'vp' and sw['mode'] == 'cons2' and 'コンソール2（ビジュアルプログラミング）' in sw['t'], sw)
    chk('M3 移ると、本体の再生は止まる', paintfx.pe(pg, "()=>paused"))
    chk('M3 本体のメモ帳の窓は閉じている（コンソール2と重ならない）', paintfx.pe(pg, "()=>!CONSOLE.isOpen()"))
    ev("()=>modeSet('edit')"); pg.wait_for_timeout(400)
    chk('M3 お絵かきへ戻ると、VPのコンソールは閉じ、再生が戻る', ev("()=>!CONSOLE.isOpen()") and paintfx.pe(pg, "()=>!paused"))
    paintfx.pe(pg, "()=>modeSet('cons1')"); pg.wait_for_timeout(250)
    chk('M3 本体のメモ帳に、書いた文字が残っている', f.evaluate("()=>$('mmTa').value") == 'テスト\n本体に触れない')
    paintfx.pe(pg, "()=>modeSet('edit')"); pg.wait_for_timeout(200)
    # VPのモード表からも、お絵かきとコンソール2を行き来できる
    ev("()=>modeSet('cons2')"); pg.wait_for_timeout(300)
    chk('M3 外側のモード選択でも「コンソール2」へ移れ、再生は止まる', ev("()=>CONSOLE.isOpen()&&CONSOLE.cur==='vp'") and paintfx.pe(pg, "()=>paused"))
    ev("()=>modeSet('edit')"); pg.wait_for_timeout(300)
    # ---- M4
    n = ev("()=>MODES.filter(m=>m.id==='cons2').length"); n2 = paintfx.pe(pg, "()=>MODES.filter(m=>m.id==='cons2').length")
    chk('M4 コンソール2の項目は、外側にも本体にも1つだけ', n == 1 and n2 == 1, (n, n2))
    ev("()=>paintHost()"); ev("()=>paintHost()")
    chk('M4 VPの項目を登録し直しても、増えない（入れ替わる）', paintfx.pe(pg, "()=>MODES.filter(m=>m.host).length") == 3)
    chk('M4 pageerror なし', not errs, errs[:2])
    b.close()
print('OK', ok, ' NG', ng); sys.exit(1 if ng else 0)
