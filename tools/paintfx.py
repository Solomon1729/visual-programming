"""検査の共通部分：お絵かき本体（animate-painting の index.html）をVPに読み込ませる。
本体の場所：環境変数 AM_PAINT、無ければ隣の ../animate-painting/index.html。どちらも無ければ、本体が要る検査は「SKIP」と出して成功扱いで終わる（黙って通さない）。
VPの画面は、本体を枠（#paintFrame）で開く。本体の名前（AC・ser・US など）は、枠の中で呼ぶ（pe）。"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def paint_html():
    p = os.path.abspath(os.environ.get('AM_PAINT') or os.path.join(ROOT, '..', 'animate-painting', 'index.html'))
    return p if os.path.exists(p) else None
def need_paint():
    if not paint_html():
        print('SKIP 本体（animate-painting の index.html）が見つかりません。AM_PAINT=/絶対パス を指定してください。この検査は本体が要ります')
        print('OK 0  NG 0'); sys.exit(0)
def attach(pg, sample=True, ui='win', wait=True):
    """本体を読み込ませる（VPの画面が開いた後）。sample＝サンプルの絵で始める、ui＝操作窓の方式（検査の従来の起動）。読み込むと、VPのコンソールは閉じて本体の画面になる"""
    pg.evaluate("([s,u])=>{try{if(s)localStorage.setItem('am_start','sample');localStorage.setItem('am_ui',u)}catch(e){}}", [sample, ui])
    pg.set_input_files('#paintFile', paint_html())
    if wait:
        pg.wait_for_function("()=>!!PAINT.link&&!CONSOLE.isOpen()", timeout=40000)
        pg.wait_for_timeout(700)
def pframe(pg):
    return pg.query_selector('#paintFrame').content_frame()
def pe(pg, js, arg=None):
    f = pframe(pg)
    return f.evaluate(js) if arg is None else f.evaluate(js, arg)
