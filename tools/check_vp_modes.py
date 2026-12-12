#!/usr/bin/env python3
"""VPを足した時のモード欄の検査：コンソール2（ビジュアルプログラミング）が、実行時にモード表へ足される（本体のモード表には固定の行が無い）。
使い方：python3 tools/check_vp_modes.py $PWD/dist/index.html   （本体＋VPを結合したもの）
群：
  M1 並び：編集・コンソール1・コンソール2・コンソール3（いままでどおり。コンソール2はコンソール3の前）／名前／全部押せる
  M2 入れ替え：コンソール1→2は閉じずに入れ替わり、メモ帳は隠れ、再生は止めたまま／2→1でメモ帳の文字が残る
  M3 モード選択の画面から「コンソール2」へ移れる
  M4 二重に足さない（VPの断片を2回読んでも項目は1つ）／pageerror なし"""
import sys
from playwright.sync_api import sync_playwright
F = sys.argv[1]; ok = ng = 0
def chk(n, c, x=''):
    global ok, ng
    if c: ok += 1; print('OK ', n)
    else: ng += 1; print('NG ', n, x)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 900, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto('file://' + F + '?start=sample&ui=win'); pg.wait_for_timeout(800)
    ev = lambda js, a=None: pg.evaluate(js, a) if a is not None else pg.evaluate(js)
    # ---- M1
    ids = ev("()=>MODES.map(m=>m.id)")
    chk('M1 モード表の並び：編集・コンソール1・コンソール2・コンソール3', ids == ['edit', 'cons1', 'cons2', 'cons3'], ids)
    e = ev("()=>MODES.find(m=>m.id==='cons2')")
    chk('M1 コンソール2は con 印つきで、名前・説明がある', e and e['con'] is True and 'コンソール2（ビジュアルプログラミング）' == e['name'] and e['note'], e)
    ev("()=>modeOpen()"); pg.wait_for_timeout(250)
    li = ev("()=>[...document.querySelectorAll('#mdl .mdi')].map(b=>[b.dataset.mode,b.disabled])")
    chk('M1 モード選択の画面に4つ並び、全部押せる', [x[0] for x in li] == ['edit', 'cons1', 'cons2', 'cons3'] and all(x[1] is False for x in li), li)
    nm = ev("()=>[...document.querySelectorAll('#mdl .mdi b')].map(b=>b.textContent)")
    chk('M1 名前は「コンソール1（メモ帳）」「コンソール2（ビジュアルプログラミング）」', 'コンソール1（メモ帳）' in nm[1] and 'コンソール2（ビジュアルプログラミング）' in nm[2], nm)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(150)
    # ---- M2
    ev("()=>modeSet('cons1')"); pg.wait_for_timeout(250)
    pg.fill('#mmTa', 'テスト\n本体に触れない'); pg.click('#mmNew'); pg.fill('#mmTa', '2つ目'); pg.wait_for_timeout(600)
    ev("()=>modeSet('cons2')"); pg.wait_for_timeout(300)
    sw = ev("()=>({open:CONSOLE.isOpen(),paused,cur:CONSOLE.cur,mode:MODE.cur,t:$('cstl').textContent,vis:[...document.querySelectorAll('#csbody>div')].filter(e=>!e.hidden).map(e=>e.dataset.lab),memoHidden:CONSOLE.els.memo.hidden})")
    chk('M2 コンソール1→2：閉じずに入れ替わり、見えるのはコンソール2だけ。メモ帳は隠れる・再生は止めたまま',
        sw['open'] and sw['paused'] and sw['cur'] == 'vp' and sw['mode'] == 'cons2' and 'コンソール2（ビジュアルプログラミング）' in sw['t'] and sw['vis'] == ['vp'] and sw['memoHidden'], sw)
    ev("()=>modeSet('cons1')"); pg.wait_for_timeout(250)
    sw = ev("()=>({cur:CONSOLE.cur,mode:MODE.cur,vis:[...document.querySelectorAll('#csbody>div')].filter(e=>!e.hidden).map(e=>e.dataset.lab),txt:$('mmTa').value})")
    chk('M2 コンソール2→1：メモ帳に戻り、書いた文字が残っている', sw['cur'] == 'memo' and sw['mode'] == 'cons1' and sw['vis'] == ['memo'] and sw['txt'] == '2つ目', sw)
    # ---- M3
    ev("()=>modeOpen()"); pg.wait_for_timeout(250)
    pg.click('.mdi[data-mode=cons2]'); pg.wait_for_timeout(300)
    chk('M3 モード選択から「コンソール2」へ移れる（閉じずに入れ替わる）', ev("()=>CONSOLE.isOpen()&&CONSOLE.cur==='vp'&&!modeIsOpen()"))
    # ---- M4
    n = ev("()=>MODES.filter(m=>m.id==='cons2').length")
    chk('M4 コンソール2の項目は1つだけ', n == 1, n)
    chk('M4 pageerror なし', not errs, errs[:2])
    b.close()
print('OK', ok, ' NG', ng); sys.exit(1 if ng else 0)
