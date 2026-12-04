#!/usr/bin/env python3
"""Fabrique menu/index-racine.html : la page du menu avec les chemins corrigés pour être posée À LA RACINE du dépôt (index.html).
Le chef n'a qu'à lancer  python3 menu/make_racine.py  puis copier menu/index-racine.html vers index.html (menu.css, menu.js et icon/ restent dans menu/).
menu.js n'a pas besoin de changer : ses imports sont relatifs au fichier JS, qui reste dans menu/."""
import pathlib, re
HERE = pathlib.Path(__file__).resolve().parent
s = (HERE / 'index.html').read_text(encoding='utf-8')
s = re.sub(r'(href|src|data-fallback)="\.\./', r'\1="./', s)               # ../common → ./common, ../games → ./games, ../legacy → ./legacy
s = re.sub(r'(href|src)="icon/', r'\1="menu/icon/', s)                      # icônes
s = s.replace('href="menu.css"', 'href="menu/menu.css"').replace('src="menu.js"', 'src="menu/menu.js"')
s = re.sub(r'<!-- Chemins écrits pour menu/index\.html.*?-->\n', '<!-- Version RACINE générée par menu/make_racine.py : ne pas modifier à la main. -->\n', s, flags=re.S)
(HERE / 'index-racine.html').write_text(s, encoding='utf-8')
print('écrit menu/index-racine.html')
