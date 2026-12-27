#!/usr/bin/env python3
"""Fabrique la racine du dépôt : index.html (menu de la mission 2 + bouton hors connexion) et precache.json.
À lancer avant chaque push :  python3 chef/build_root.py
precache.json = tous les fichiers du jeu + une version (empreinte) ; sw.js s'en sert pour le bouton « jouer hors connexion »."""
import hashlib, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
subprocess.check_call([sys.executable, str(ROOT / 'menu' / 'make_racine.py')])
s = (ROOT / 'menu' / 'index-racine.html').read_text(encoding='utf-8')
s = s.replace('<meta name="theme-color"', '<link rel="manifest" href="manifest.webmanifest">\n<meta name="theme-color"', 1)
btn = '<p class="m-offline"><button class="rw-btn rw-btn--secondary rw-btn--small" id="offline-btn" type="button">Télécharger pour jouer hors connexion</button></p>\n'
if 'offline-btn' not in s:
    s = s.replace('  </nav>\n', '  </nav>\n' + btn, 1)
if 'offline.js' not in s:
    s = s.replace('<script type="module" src="menu/menu.js"></script>', '<script type="module" src="menu/menu.js"></script>\n<script src="offline.js" defer></script>', 1)
assert 'offline-btn' in s and 'offline.js' in s, 'injection impossible : le menu a changé'
(ROOT / 'index.html').write_text(s, encoding='utf-8')

# écartés seulement s'ils sont À LA RACINE (games/arcade/missions et games/goofy/tools doivent partir hors connexion)
SKIP_ROOT = {'.git', '.github', 'chef', 'docs', 'src', 'tools', 'missions', 'inputs', 'node_modules', 'legacy', 'tests', 'assets-a-trier', 'portable', 'admin'}
SKIP_ANY = {'_template', 'demo', 'node_modules', '.git'}   # démos et gabarits n'ont rien à faire hors connexion
SKIP_PATHS = {'assets/models/galerie.html'}
SKIP_EXT = {'.md', '.py', '.mjs', '.command', '.bat', '.zip', '.icns'}
SKIP_NAMES = {'precache.json', 'sw.js', 'OWNERS.md', 'CLAUDE.md', 'AGENTS.md', 'vitrine.html', 'vitrine.js'}
files = []
for p in sorted(ROOT.rglob('*')):
    rel = p.relative_to(ROOT)
    if not p.is_file() or rel.parts[0] in SKIP_ROOT or set(rel.parts[:-1]) & SKIP_ANY or rel.as_posix() in SKIP_PATHS or p.suffix in SKIP_EXT or p.name in SKIP_NAMES or p.name.startswith('.') or p.name.startswith('apercu'):
        continue
    files.append(rel.as_posix())
# bibliothèque de modèles : tout est dans le dépôt, mais seuls les modèles RÉFÉRENCÉS par le code vont hors connexion
# (chemin complet « assets/bibliotheque/dossier/x.glb », ou préfixe « assets/bibliotheque/dossier/ » pour un chargement dynamique,
# ou une ligne par chemin/préfixe dans assets/bibliotheque/utilises.txt)
import re
BIB = 'assets/bibliotheque/'
refs = set()
pat = re.compile(r"bibliotheque/([A-Za-z0-9_\-./@ ]+)")
for f in files:
    if f.startswith(BIB) or not f.endswith(('.js', '.html', '.json', '.mjs')) or f == 'precache.json':
        continue
    try: txt = (ROOT / f).read_text(encoding='utf-8', errors='ignore')
    except OSError: continue
    for m in pat.finditer(txt): refs.add(BIB + m.group(1))
u = ROOT / 'assets/bibliotheque/utilises.txt'
if u.is_file():
    for l in u.read_text(encoding='utf-8').splitlines():
        l = l.strip()
        if l and not l.startswith('#'): refs.add(BIB + l.replace('assets/bibliotheque/', ''))
def used(f):
    return any(f == r or (r.endswith('/') and f.startswith(r)) or (not r.endswith(('.glb', '.gltf')) and f.startswith(r.rstrip('/') + '/')) for r in refs)
files = [f for f in files if not f.startswith(BIB) or used(f)]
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
total = sum((ROOT / f).stat().st_size for f in files if (ROOT / f).is_file())
zip_extra = [f for f in ('lancer.bat', 'LANCER.command', 'LICENSE') if (ROOT / f).is_file()]
(ROOT / 'precache.json').write_text(json.dumps({'version': h.hexdigest()[:12], 'octets': total, 'files': files, 'zipExtra': zip_extra}, indent=1), encoding='utf-8')
print(f'racine prête : {len(files)} fichiers hors connexion, {total/1e6:.1f} Mo')
