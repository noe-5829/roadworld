#!/usr/bin/env python3
"""Fabrique la racine du dépôt : index.html (menu de la mission 2 + bouton hors connexion) et precache.json.
À lancer avant chaque push :  python3 chef/build_root.py
precache.json = tous les fichiers du jeu + une version (empreinte) ; sw.js s'en sert pour le bouton « jouer hors connexion »."""
import hashlib, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
subprocess.check_call([sys.executable, str(ROOT / 'menu' / 'make_racine.py')])
s = (ROOT / 'menu' / 'index-racine.html').read_text(encoding='utf-8')
s = s.replace('<meta name="theme-color"', '<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color"', 1)
btn = '<button class="rw-btn rw-btn--secondary rw-btn--small" id="offline-btn" type="button">Télécharger pour jouer hors connexion</button>\n    '
s = s.replace('<button class="rw-btn rw-btn--secondary rw-btn--small" id="open-settings"', btn + '<button class="rw-btn rw-btn--secondary rw-btn--small" id="open-settings"', 1)
s = s.replace('<script type="module" src="menu/menu.js"></script>', '<script type="module" src="menu/menu.js"></script>\n<script src="offline.js" defer></script>', 1)
assert 'offline-btn' in s and 'offline.js' in s, 'injection impossible : le menu a changé'
(ROOT / 'index.html').write_text(s, encoding='utf-8')

SKIP_DIRS = {'.git', '.github', 'chef', 'docs', 'src', 'tools', 'missions', 'inputs', 'node_modules', '_template'}
SKIP_EXT = {'.md', '.py', '.mjs', '.command', '.bat', '.zip', '.icns', '.txt'}
SKIP_NAMES = {'precache.json', 'sw.js', 'OWNERS.md', 'CLAUDE.md', 'AGENTS.md', 'vitrine.html', 'vitrine.js'}
files = []
for p in sorted(ROOT.rglob('*')):
    rel = p.relative_to(ROOT)
    if not p.is_file() or set(rel.parts[:-1]) & SKIP_DIRS or p.suffix in SKIP_EXT or p.name in SKIP_NAMES or p.name.startswith('.'):
        continue
    if p.suffix == '.txt' and 'licen' in str(rel).lower(): pass
    files.append(rel.as_posix())
extra = []
for f in files:
    if f.endswith('/index.html'):
        extra.append(f[:-len('index.html')])          # games/libre/ → games/libre/index.html
files = ['./'] + sorted(set(files + extra))
h = hashlib.sha1()
for f in files:
    h.update(f.encode())
    q = ROOT / f
    if q.is_file(): h.update(q.read_bytes())
import json
(ROOT / 'precache.json').write_text(json.dumps({'version': h.hexdigest()[:12], 'files': files}, indent=1), encoding='utf-8')
total = sum((ROOT / f).stat().st_size for f in files if (ROOT / f).is_file())
print(f'racine prête : {len(files)} fichiers hors connexion, {total/1e6:.1f} Mo')
