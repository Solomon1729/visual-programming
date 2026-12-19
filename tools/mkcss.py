#!/usr/bin/env python3
"""本体の styles.css から、VPの画面で使う規則だけを src/shell/base.css に取り出す。使い方：python3 tools/mkcss.py ../animate-painting/src/styles.css
（本体の見た目を変えて、VPも合わせたい時だけ使う。ふだんは base.css をそのまま持つ）"""
import re, sys, os, glob
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
css = open(sys.argv[1], encoding='utf-8').read()
used = ''
for f in glob.glob(os.path.join(root, 'src', 'shell', '*.html')) + glob.glob(os.path.join(root, 'src', 'shell', '*.js')) + glob.glob(os.path.join(root, 'src', 'js', '*.js')) + [os.path.join(root, 'src', 'vp.css')]:
    used += open(f, encoding='utf-8').read() + '\n'
words = set(re.findall(r'[A-Za-z_][\w-]*', used))
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
def split(s):
    """一番外側の規則に分ける：(前置き, 中身 or None)"""
    out = []; i = 0; n = len(s)
    while i < n:
        j = i
        while j < n and s[j] not in '{;': j += 1
        if j >= n: break
        if s[j] == ';': out.append((s[i:j + 1].strip(), None)); i = j + 1; continue
        d = 1; k = j + 1
        while d:
            if s[k] == '{': d += 1
            elif s[k] == '}': d -= 1
            k += 1
        out.append((s[i:j].strip(), s[j + 1:k - 1])); i = k
    return out
def selectors(sel):
    d = 0; cur = ''; out = []
    for c in sel:
        if c == '(': d += 1
        if c == ')': d -= 1
        if c == ',' and not d: out.append(cur); cur = ''
        else: cur += c
    return out + [cur]
def keep(sel):
    bare = re.sub(r':not\([^()]*(?:\([^()]*\))?[^()]*\)', '', sel)
    bare = re.sub(r'\[[^\]]*\]', '', bare)
    return all(w in words for w in re.findall(r'[.#]([A-Za-z_][\w-]*)', bare))
def walk(s):
    res = ''
    for head, body in split(s):
        if body is None: res += head + '\n'; continue
        if head.startswith('@media') or head.startswith('@supports'):
            inner = walk(body)
            if inner: res += head + '{\n' + inner + '}\n'
        elif head.startswith('@'): res += head + '{' + body.strip() + '}\n'
        else:
            sels = [x.strip() for x in selectors(head) if keep(x)]
            if sels: res += ','.join(sels) + '{' + body.strip() + '}\n'
    return res
out = '/* 本体（animate-painting）の styles.css から、VPの画面で使う規則だけを取り出したもの（tools/mkcss.py）。 */\n' + walk(css)
open(os.path.join(root, 'src', 'shell', 'base.css'), 'w', encoding='utf-8').write(out)
print(len(css), '->', len(out))
