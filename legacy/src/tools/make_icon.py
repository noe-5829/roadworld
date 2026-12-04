#!/usr/bin/env python3
"""Dessine l'icône (route en perspective, ligne jaune, soleil) et fabrique icon/RouteInfinie.icns + PNG."""
import io, struct, pathlib
from PIL import Image, ImageDraw, ImageFilter
OUT = pathlib.Path(__file__).resolve().parent.parent / 'icon'; OUT.mkdir(exist_ok=True)
S = 2048                       # dessin ×2 puis réduit à 1024
def draw():
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    m = int(S * 0.098); box = (m, m, S - m, S - m); rad = int((S - 2 * m) * 0.225)
    art = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(art)
    # ciel : dégradé crépuscule
    top, bot = (23, 32, 48), (240, 160, 70)
    hz = int(S * 0.50)
    for y in range(S):
        t = min(1, y / hz); c = tuple(int(top[i] + (bot[i] - top[i]) * (t ** 1.6)) for i in range(3))
        d.line([(0, y), (S, y)], fill=c + (255,))
    # soleil
    sun = Image.new('RGBA', (S, S), (0, 0, 0, 0)); sd = ImageDraw.Draw(sun)
    cx, cy, r = S // 2, hz - int(S * 0.02), int(S * 0.13)
    sd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(255, 226, 150, 255))
    art.alpha_composite(sun.filter(ImageFilter.GaussianBlur(S * 0.004)))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.ellipse((cx - r * 2.2, cy - r * 2.2, cx + r * 2.2, cy + r * 2.2), fill=(255, 190, 90, 90))
    art.alpha_composite(glow.filter(ImageFilter.GaussianBlur(S * 0.03)))
    d = ImageDraw.Draw(art)
    # collines sombres
    d.polygon([(0, hz), (S * 0.18, hz - S * 0.05), (S * 0.38, hz - S * 0.012), (S * 0.62, hz - S * 0.06), (S * 0.85, hz - S * 0.02), (S, hz - S * 0.045), (S, hz + 4), (0, hz + 4)], fill=(18, 24, 30, 255))
    # terre (herbe sombre) puis route
    d.rectangle((0, hz, S, S), fill=(26, 38, 32, 255))
    vx, vy = S // 2, hz
    def road(w_top, w_bot, col):
        d.polygon([(vx - w_top, vy), (vx + w_top, vy), (vx + w_bot, S), (vx - w_bot, S)], fill=col)
    road(S * 0.012, S * 0.62, (22, 25, 28, 255))
    road(S * 0.0085, S * 0.58, (34, 38, 42, 255))
    # lignes de rive blanches
    for sg in (-1, 1):
        d.polygon([(vx + sg * S * 0.0085, vy), (vx + sg * S * 0.0105, vy), (vx + sg * S * 0.585, S), (vx + sg * S * 0.545, S)], fill=(239, 234, 219, 255))
    # tirets jaunes (perspective)
    n = 7; prev = 0.0
    for i in range(n):
        t0 = ((i / n) ** 2.1) * 0.95 + 0.04; t1 = t0 + (0.55 / n) * (0.4 + 1.9 * t0)
        y0, y1 = vy + (S - vy) * t0, vy + (S - vy) * min(t1, 1.0)
        w0, w1 = S * (0.004 + 0.032 * t0), S * (0.004 + 0.032 * min(t1, 1.0))
        d.polygon([(vx - w0, y0), (vx + w0, y0), (vx + w1, y1), (vx - w1, y1)], fill=(242, 176, 30, 255))
    mask = Image.new('L', (S, S), 0); ImageDraw.Draw(mask).rounded_rectangle(box, rad, fill=255)
    # ombre portée douce
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((box[0], box[1] + S * 0.012, box[2], box[3] + S * 0.012), rad, fill=(0, 0, 0, 120))
    im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(S * 0.011)))
    im.paste(art, (0, 0), mask)
    # fin liseré clair en haut
    hl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(hl).rounded_rectangle(box, rad, outline=(255, 255, 255, 46), width=int(S * 0.004))
    im.alpha_composite(hl)
    return im.resize((1024, 1024), Image.LANCZOS)
big = draw()
big.save(OUT / 'icon-1024.png')
big.resize((256, 256), Image.LANCZOS).save(OUT / 'icon-256.png')
def png(n):
    b = io.BytesIO(); big.resize((n, n), Image.LANCZOS).save(b, 'PNG'); return b.getvalue()
chunks = [(b'icp4', 16), (b'icp5', 32), (b'icp6', 64), (b'ic07', 128), (b'ic08', 256), (b'ic09', 512), (b'ic10', 1024), (b'ic11', 32), (b'ic12', 64), (b'ic13', 256), (b'ic14', 512)]
body = b''
for tag, n in chunks:
    data = png(n); body += tag + struct.pack('>I', len(data) + 8) + data
(OUT / 'RouteInfinie.icns').write_bytes(b'icns' + struct.pack('>I', len(body) + 8) + body)
print('icône ok')
