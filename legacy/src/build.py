#!/usr/bin/env python3
"""Fabrique « ../index.html » (racine du dépôt) : un seul fichier autonome (polices, three.js, icône et code intégrés).
C'est ce fichier que GitHub Pages sert : il suffit de l'ouvrir pour jouer.
Usage :  python3 build.py
L'ordre des scripts et le balisage de l'interface sont lus dans index.html (entre les repères ui: et js:)."""
import base64, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent
read = lambda p: (ROOT / p).read_text(encoding='utf-8')

def between(text, name):
    m = re.search(rf'<!-- {name}:start -->\n(.*?)\n<!-- {name}:end -->', text, re.S)
    if not m: sys.exit(f'repère {name} introuvable dans index.html')
    return m.group(1)

index = read('index.html')
ui = between(index, 'ui')
files = re.findall(r'<script src="(js/[^"]+)"></script>', between(index, 'js'))

def data_uri(path, mime):
    return f'data:{mime};base64,' + base64.b64encode((ROOT / path).read_bytes()).decode()

css = read('css/style.css')
css = re.sub(r'url\(\.\./(fonts/[^)]+\.woff)\)', lambda m: f'url({data_uri(m.group(1), "font/woff")})', css)

icon = ROOT / 'icon' / 'icon-256.png'
favicon = f'<link rel="icon" type="image/png" href="{data_uri("icon/icon-256.png", "image/png")}">\n' if icon.exists() else ''

# image de Gabriel Vatal : la première image du dossier gabriel/ est réduite (512 px max) et intégrée au jeu
def gabriel_image():
    from io import BytesIO
    exts = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'}
    pics = sorted(p for p in (ROOT / 'gabriel').glob('*') if p.suffix.lower() in exts and not p.name.startswith('.'))
    if not pics: return 'null'
    src = pics[0]
    try:
        from PIL import Image
    except ImportError:                                  # sans Pillow : on garde le fichier tel quel (s'il n'est pas énorme)
        data = src.read_bytes()
        if len(data) > 1_500_000:
            print(f'! {src.name} fait {len(data)//1000} Ko : installe Pillow (pip3 install pillow) ou utilise la touche G dans le jeu'); return 'null'
        mime = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp'}[src.suffix.lower()]
        print(f'image de Gabriel : {src.name} (telle quelle)')
        return '"data:' + mime + ';base64,' + base64.b64encode(data).decode() + '"'
    im = Image.open(src); im.thumbnail((512, 512))
    buf = BytesIO()
    if im.mode in ('RGBA', 'LA', 'P'):
        im.convert('RGBA').save(buf, 'PNG', optimize=True); mime = 'image/png'
    else:
        im.convert('RGB').save(buf, 'JPEG', quality=88); mime = 'image/jpeg'
    print(f'image de Gabriel : {src.name} ({im.width}×{im.height})')
    return '"data:' + mime + ';base64,' + base64.b64encode(buf.getvalue()).decode() + '"'

game = f'const __GABRIEL__ = {gabriel_image()};\n' + '\n'.join(f'// ---------- {f} ----------\n{read(f)}' for f in files)
assert '</script' not in game
three = read('lib/three.min.js')
assert '</script' not in three

err = ("addEventListener('error', function (e) { var b = document.getElementById('play'), h = document.getElementById('playhint'); "
       "if (b) { b.textContent = 'Erreur'; b.disabled = true; } if (h) h.textContent = String(e.message || e.error || ''); });")

html = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Route Infinie</title>
{favicon}<style>
{css}</style>
<script>{err}</script>
</head>
<body>
{ui}
<script>
{three}
</script>
<script>
(() => {{
'use strict';
{game}
}})();
</script>
</body>
</html>
'''
out = ROOT.parent / 'legacy' / 'route-infinie-v17.html'
out.write_text(html, encoding='utf-8')
print(f'{out.relative_to(ROOT.parent)} : {len(html) / 1024:.0f} Ko ({len(files)} fichiers de code)')
