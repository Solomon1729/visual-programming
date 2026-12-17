#!/usr/bin/env python3
"""VP側の全検査を回し、最後に1行で結果を出す（本体の tools/check_all.py のVP版）。
使い方：  python3 tools/check_all.py                 全部（dist/index.html を凍結コピーして検査する）
          python3 tools/check_all.py --list          検査の一覧だけ
          python3 tools/check_all.py --only vp       名前に含まれる検査だけ（カンマ区切り）
          python3 tools/check_all.py --jobs 3        並列数（既定3）
          python3 tools/check_all.py --html PATH     検査するHTML（既定：dist/index.html。単独のVPのアプリ）
先に `node tools/build.js` で dist を作ること。お絵かき本体の index.html は、環境変数 AM_PAINT か、隣の ../animate-painting/index.html を使う（無ければ、その検査は SKIP）。
終わり：全部OKなら最後の行が `ALL_OK n/n`、NGがあれば `FAILED n/m: 名前…`（終了コード1）。失敗した検査の末尾20行を出す（全文は --verbose）。
ヘッドレスのみ。実機（スマホの指）の確認は別。新しい検査を足したら、下の PY／NODE の表に1つ足す。"""
import sys, os, re, subprocess, tempfile, shutil, time, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
argv = sys.argv[1:]
def opt(n, d=None):
    if n in argv:
        i = argv.index(n); return argv[i + 1] if i + 1 < len(argv) else d
    return d
HTML = os.path.abspath(opt('--html', 'dist/index.html')); JOBS = int(opt('--jobs', 3)); ONLY = [s for s in (opt('--only', '') or '').split(',') if s]
VERBOSE = '--verbose' in argv
PY = ['vp', 'vp_modes', 'vp_setapi', 'vp_manual', 'vp_paint', 'mode_parts', 'features']                                    # ブラウザの検査（引数＝結合HTML）
NODE = [('feature_core_test.js', []), ('feature_scope_check.js', ['{html}'])]   # 画面なしの検査
tmp = tempfile.mkdtemp(prefix='checkvp_'); frozen = os.path.join(tmp, 'index.html'); shutil.copy(HTML, frozen)
T = [(n, ['python3', 'tools/check_%s.py' % n, frozen]) for n in PY if os.path.exists('tools/check_%s.py' % n)]
for n, a in NODE: T.append((n.replace('.js', ''), ['node', 'tools/' + n] + [frozen if x == '{html}' else x for x in a]))
if '--list' in argv:
    for n, c in T: print(n)
    print(len(T), '件'); sys.exit(0)
if ONLY: T = [t for t in T if any(o in t[0] for o in ONLY)]
npm = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
env = dict(os.environ); env['NODE_PATH'] = (env.get('NODE_PATH', '') + os.pathsep + npm).strip(os.pathsep)
def run(t):
    n, c = t; t0 = time.time(); r = subprocess.run(c, capture_output=True, text=True, env=env); o = (r.stdout + r.stderr).strip()
    last = o.splitlines()[-1] if o else ''
    ok = r.returncode == 0 and not re.search(r'NG\s+[1-9]|^NG:', o, re.M)   # 終了コード0で、NGが1件も無い
    return n, ok, last, o, time.time() - t0
bad = []
with cf.ThreadPoolExecutor(JOBS) as ex:
    for n, ok, last, o, dt in ex.map(run, T):
        print(('OK  ' if ok else 'NG  ') + n.ljust(26) + (last if ok else '') + '  %ds' % dt, flush=True)
        if not ok:
            bad.append(n); print('\n'.join('      ' + l for l in (o.splitlines() if VERBOSE else o.splitlines()[-20:])))
shutil.rmtree(tmp, ignore_errors=True)
print('ALL_OK %d/%d' % (len(T), len(T)) if not bad else 'FAILED %d/%d: %s' % (len(bad), len(T), ' '.join(bad)))
sys.exit(1 if bad else 0)
