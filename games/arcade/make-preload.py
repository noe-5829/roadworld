#!/usr/bin/env python3
"""Régénère la liste <link rel="modulepreload"> de index.html : tous les modules JS atteints par les imports statiques de game.js
(Arcade + common/*). Le navigateur les télécharge en parallèle au lieu de les découvrir un par un (gros gain en réseau lent).
À relancer quand on ajoute ou retire un import :  python3 games/arcade/make-preload.py"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
seen, order = set(), []
def walk(path):
    path = os.path.normpath(path)
    if path in seen or not os.path.exists(path): return
    seen.add(path); order.append(path)
    src = open(path, encoding='utf-8').read()
    for m in re.finditer(r"(?:import|export)\s[^;'\"]*?from\s*['\"](\.[^'\"]+)['\"]|import\s*['\"](\.[^'\"]+)['\"]", src):
        rel = m.group(1) or m.group(2)
        walk(os.path.join(os.path.dirname(path), rel))
walk(os.path.join(HERE, 'game.js'))
boot = os.path.join(ROOT, 'common', 'core', 'index.js'); walk(boot)
links = '\n'.join('<link rel="modulepreload" href="%s">' % os.path.relpath(p, HERE).replace(os.sep, '/') for p in order if p.endswith('.js'))
idx = os.path.join(HERE, 'index.html'); html = open(idx, encoding='utf-8').read()
block = '<!-- preload:begin (généré par make-preload.py) -->\n' + links + '\n<!-- preload:end -->'
if '<!-- preload:begin' in html: html = re.sub(r'<!-- preload:begin.*?<!-- preload:end -->', block, html, flags=re.S)
else: html = html.replace('<link rel="stylesheet" href="../../common/ui/base.css">', block + '\n<link rel="stylesheet" href="../../common/ui/base.css">', 1)
open(idx, 'w', encoding='utf-8').write(html); print(len(order), 'modules préchargés', file=sys.stderr)
