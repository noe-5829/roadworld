#!/usr/bin/env python3
"""Icône de Road World : SVG → PNG (16/32/180/192/512/1024), favicon.ico et RoadWorld.icns (Mac).
Étapes : 1) python3 make_art.py (dessine icon.svg)  2) python3 make_icon.py (PNG + .ico + .icns)
Le rendu du SVG utilise, dans l'ordre : cairosvg, rsvg-convert, Playwright/Chromium. Le .icns est écrit à la main (PNG intégrés) :
aucun outil Mac (iconutil) n'est nécessaire, ça marche partout. Le .icns reçoit des coins arrondis et une marge, à la façon de macOS."""
import io, pathlib, shutil, struct, subprocess, sys
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
SVG = HERE / 'icon.svg'
SIZES = [16, 32, 180, 192, 512, 1024]

def render(size, out):
    try:
        import cairosvg
        cairosvg.svg2png(url=str(SVG), write_to=str(out), output_width=size, output_height=size); return
    except Exception:
        pass
    if shutil.which('rsvg-convert'):
        subprocess.run(['rsvg-convert', '-w', str(size), '-h', str(size), '-o', str(out), str(SVG)], check=True); return
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content('<body style="margin:0"><img src="data:image/svg+xml;base64,%s" width="%d" height="%d" style="display:block"></body>' % (__import__('base64').b64encode(SVG.read_bytes()).decode(), size, size))
        pg.wait_for_timeout(200); pg.screenshot(path=str(out), omit_background=False); b.close()

def mac_rounded(im1024):
    """Carré arrondi à la mode macOS : 824 px de dessin dans 1024, coins à 22,5 %."""
    m = 100; box = 1024 - 2 * m
    art = im1024.convert('RGBA').resize((box, box), Image.LANCZOS)
    mask = Image.new('L', (box * 2, box * 2), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, box * 2 - 1, box * 2 - 1), radius=int(box * 2 * 0.225), fill=255)
    art.putalpha(mask.resize((box, box), Image.LANCZOS))
    out = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); out.alpha_composite(art, (m, m)); return out

def write_icns(im1024, path):
    chunks = []
    for tag, px in [(b'ic07', 128), (b'ic08', 256), (b'ic09', 512), (b'ic10', 1024)]:
        buf = io.BytesIO(); im1024.resize((px, px), Image.LANCZOS).save(buf, 'PNG')
        data = buf.getvalue(); chunks.append(tag + struct.pack('>I', len(data) + 8) + data)
    body = b''.join(chunks)
    path.write_bytes(b'icns' + struct.pack('>I', len(body) + 8) + body)

if __name__ == '__main__':
    if not SVG.exists(): sys.exit('icon.svg manquant : lance d\'abord make_art.py')
    for s in SIZES:
        render(s, HERE / ('icon-%d.png' % s)); print('PNG', s)
    big = Image.open(HERE / 'icon-1024.png').convert('RGBA')
    big.resize((48, 48), Image.LANCZOS).save(HERE / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
    # petites tailles : le rendu direct est plus net que la réduction ; on les garde, et on refabrique l'ico à partir d'elles
    ims = [Image.open(HERE / ('icon-%d.png' % s)).convert('RGBA') for s in (16, 32)]
    ims[1].save(HERE / 'favicon.ico', sizes=[(16, 16), (32, 32)], append_images=[ims[0]])
    write_icns(mac_rounded(big), HERE / 'RoadWorld.icns'); print('icns')
    mac_rounded(big).save(HERE / 'icon-mac-1024.png'); print('fait')
