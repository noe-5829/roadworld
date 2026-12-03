#!/usr/bin/env python3
"""Fabrique les dessins de Road World (icône, vignettes du menu) : tout est ORIGINAL, construit avec des boîtes isométriques
(esprit « blocs » de la direction artistique, aucun dessin repris). Écrit des SVG propres à côté de ce script.
Usage :  python3 menu/icon/make_art.py     (puis make_icon.py pour les PNG et le .icns)"""
import math, pathlib

OUT = pathlib.Path(__file__).resolve().parent
INK = '#12120e'

def shade(hexc, k):
    r, g, b = (int(hexc[i:i + 2], 16) for i in (1, 3, 5))
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(c * k))) for c in (r, g, b))

class Scene:
    """Boîtes isométriques dessinées dans l'ordre donné (du fond vers l'avant). Axe x → bas-droite, axe y → bas-gauche, z → haut."""
    def __init__(self, s, cx, cy):
        self.s, self.cx, self.cy, self.items = s, cx, cy, []
    def p(self, x, y, z):
        return ((x - y) * 0.866 * self.s + self.cx, (x + y) * 0.5 * self.s - z * self.s + self.cy)
    def poly(self, pts, fill):
        self.items.append(('poly', [self.p(*q) for q in pts], fill))
    def box(self, x, y, z, w, d, h, c, top=None):
        top = top or c
        self.poly([(x, y + d, z), (x + w, y + d, z), (x + w, y + d, z + h), (x, y + d, z + h)], shade(c, .78))        # face avant-gauche (+y)
        self.poly([(x + w, y, z), (x + w, y + d, z), (x + w, y + d, z + h), (x + w, y, z + h)], shade(c, .58))        # face avant-droite (+x)
        self.poly([(x, y, z + h), (x + w, y, z + h), (x + w, y + d, z + h), (x, y + d, z + h)], top)                  # dessus
    def face(self, kind, x, y, z, w, d, h, u0, u1, v0, v1, c):
        """Rectangle posé sur une face d'une boîte : kind 'y' (face +y) ou 'x' (face +x), u le long de la face, v en hauteur."""
        if kind == 'y':
            self.poly([(x + w * u0, y + d + .001, z + h * v0), (x + w * u1, y + d + .001, z + h * v0), (x + w * u1, y + d + .001, z + h * v1), (x + w * u0, y + d + .001, z + h * v1)], c)
        else:
            self.poly([(x + w + .001, y + d * u0, z + h * v0), (x + w + .001, y + d * u1, z + h * v0), (x + w + .001, y + d * u1, z + h * v1), (x + w + .001, y + d * u0, z + h * v1)], c)
    def flat(self, pts, fill):   # polygone en coordonnées écran (ombres plates, lettres)
        self.items.append(('poly_raw', pts, fill))
    def shadow(self, pts, off):
        """Ombre plate longue : le pied de la boîte (au sol) étiré vers `off` (en pixels écran), couleur unie sans flou."""
        P = [self.p(*q) for q in pts]
        Q = [(a + off[0], b + off[1]) for a, b in P]
        self.items.insert(0, ('shadow', [P[0], P[1], Q[1], Q[2], Q[3], P[3]], 'shadow'))
    def bbox(self):
        xs = [q[0] for it in self.items for q in it[1]]; ys = [q[1] for it in self.items for q in it[1]]
        return min(xs), min(ys), max(xs), max(ys)
    def placed(self, box, outline_px, anchor='center'):
        """Groupe SVG mis à l'échelle pour tenir dans box=(x0,y0,x1,y1) ; le contour noir fait outline_px pixels finis."""
        bx0, by0, bx1, by1 = self.bbox()
        x0, y0, x1, y1 = box
        k = min((x1 - x0) / (bx1 - bx0 + 2 * outline_px / 1.0), (y1 - y0) / (by1 - by0 + 2 * outline_px / 1.0))
        k = min((x1 - x0 - 2 * outline_px) / (bx1 - bx0), (y1 - y0 - 2 * outline_px) / (by1 - by0))
        tx = x0 + ((x1 - x0) - (bx1 - bx0) * k) / 2 - bx0 * k
        ty = (y1 - (by1 - by0) * k - outline_px - by0 * k) if anchor == 'bottom' else y0 + ((y1 - y0) - (by1 - by0) * k) / 2 - by0 * k
        return '<g transform="translate(%.1f %.1f) scale(%.4f)">%s</g>' % (tx, ty, k, self.svg_group(outline_px / k))
    def svg_group(self, outline):
        pts = lambda l: ' '.join('%.1f,%.1f' % q for q in l)
        sh = ''.join('<polygon points="%s" fill="rgba(18,18,14,.26)"/>' % pts(p) for kind, p, f in self.items if kind == 'shadow')
        polys = [(it[1], it[2]) for it in self.items if it[0] == 'poly']
        back = ''.join('<polygon points="%s" fill="%s" stroke="%s" stroke-width="%.2f" stroke-linejoin="round"/>' % (pts(p), INK, INK, outline * 2) for p, f in polys)
        front = ''.join('<polygon points="%s" fill="%s" stroke="%s" stroke-width="1.2" stroke-linejoin="round"/>' % (pts(p), f, f) for p, f in polys)
        return sh + back + front

def car(sc, x0, y0, z0, body, accent='#ffffff', roof=None, lamp=False, wheels=INK):
    """Petite voiture en blocs : longueur sur x, largeur sur y."""
    L, W = 7, 4
    for (wx, wy) in [(1.0, -0.2), (5.0, -0.2)]:                       # roues du fond
        sc.box(x0 + wx, y0 + wy, z0, 1.3, 0.8, 1.3, wheels)
    sc.box(x0, y0, z0 + .5, L, W, 1.5, body)
    sc.box(x0 + 1.4, y0 + .35, z0 + 2.0, 3.6, W - .7, 1.5, roof or body, top=shade(roof or body, 1.12))
    sc.face('y', x0 + 1.4, y0 + .35, z0 + 2.0, 3.6, W - .7, 1.5, .1, .46, .2, .85, '#1c2a3a')   # vitres côté +y
    sc.face('y', x0 + 1.4, y0 + .35, z0 + 2.0, 3.6, W - .7, 1.5, .54, .9, .2, .85, '#1c2a3a')
    sc.face('x', x0 + 1.4, y0 + .35, z0 + 2.0, 3.6, W - .7, 1.5, .15, .85, .2, .85, '#1c2a3a')   # pare-brise
    sc.face('y', x0, y0, z0 + .5, L, W, 1.5, 0, 1, .42, .58, accent)                             # bande latérale
    sc.face('x', x0, y0, z0 + .5, L, W, 1.5, .12, .3, .3, .7, '#fff3b0'); sc.face('x', x0, y0, z0 + .5, L, W, 1.5, .7, .88, .3, .7, '#fff3b0')   # phares
    if lamp:
        sc.box(x0 + 2.4, y0 + .5, z0 + 3.5, .9, 1.2, .55, '#3b57c0'); sc.box(x0 + 2.4, y0 + 2.3, z0 + 3.5, .9, 1.2, .55, '#e24b4b')
    for (wx, wy) in [(1.0, W - .6), (5.0, W - .6)]:                   # roues avant (côté +y, visibles)
        sc.box(x0 + wx, y0 + wy, z0, 1.3, 0.8, 1.3, wheels)
        sc.face('y', x0 + wx, y0 + wy, z0, 1.3, .8, 1.3, .3, .7, .3, .7, '#8a8a8a')

def person(sc, x, y, z, shirt='#fad24c', cap='#e24b4b', skin='#f2b98a'):
    sc.box(x, y, z, .5, .5, 1.0, '#2c3e8c'); sc.box(x + .6, y, z, .5, .5, 1.0, '#2c3e8c')       # jambes
    sc.box(x - .1, y - .05, z + 1.0, 1.3, .8, 1.3, shirt)                                       # torse
    sc.box(x + .05, y + .05, z + 2.3, 1.0, 1.0, 1.0, skin)                                       # tête
    sc.face('y', x + .05, y + .05, z + 2.3, 1.0, 1.0, 1.0, .2, .4, .4, .65, INK); sc.face('y', x + .05, y + .05, z + 2.3, 1.0, 1.0, 1.0, .6, .8, .4, .65, INK)   # yeux
    sc.box(x, y, z + 3.1, 1.2, 1.1, .45, cap)                                                    # casquette
    sc.box(x + .1, y + 1.05, z + 3.1, 1.0, .65, .18, shade(cap, .85))                            # visière

GLYPH = {'R': ['XXXX.', 'X...X', 'XXXX.', 'X..X.', 'X...X'], 'W': ['X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'], 'O': ['.XXX.', 'X...X', 'X...X', 'X...X', '.XXX.'], 'A': ['.XXX.', 'X...X', 'XXXXX', 'X...X', 'X...X'], 'D': ['XXXX.', 'X...X', 'X...X', 'X...X', 'XXXX.'], 'L': ['X....', 'X....', 'X....', 'X....', 'XXXXX']}
def pixel_text(txt, x, y, cell, fill, outline=None, gap=1):
    """Lettres pixel en rectangles (contour noir par agrandissement). Renvoie une chaîne SVG."""
    rects = []
    cx = x
    for ch in txt:
        for r, row in enumerate(GLYPH[ch]):
            for c, v in enumerate(row):
                if v == 'X': rects.append((cx + c * cell, y + r * cell))
        cx += (5 + gap) * cell
    o = outline or 0
    back = ''.join('<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>' % (rx - o, ry - o, cell + 2 * o, cell + 2 * o, INK) for rx, ry in rects)
    shadow = ''.join('<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>' % (rx - o + cell * .45, ry - o + cell * .45, cell + 2 * o, cell + 2 * o, INK) for rx, ry in rects)
    front = ''.join('<rect x="%d" y="%d" width="%d" height="%d" fill="%s"/>' % (rx, ry, cell, cell, fill) for rx, ry in rects)
    return shadow + back + front

def svg(w, h, body, bg=None):
    r = '<rect width="%d" height="%d" fill="%s"/>' % (w, h, bg) if bg else ''
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" shape-rendering="geometricPrecision">%s%s</svg>\n' % (w, h, w, h, r, body)

# ---------------------------------------------------------------- icône 1024 × 1024
def icon():
    """Un seul gros « R » pixel jaune, contour noir épais, sur fond turquoise : lisible de 16 px à 1024 px."""
    cell, ox, oy, o = 124, 202, 104, 24
    R7 = ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.XX.', 'X..XX', 'X...X']      # R pixel de 7 lignes : le trou du haut reste bien ouvert
    cells = [(c, r) for r, row in enumerate(R7) for c, v in enumerate(row) if v == 'X']
    rect = lambda x, y, w, h, f: '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s"/>' % (x, y, w, h, f)
    sh = ''.join(rect(ox + c * cell - o + 40, oy + r * cell - o + 40, cell + 2 * o, cell + 2 * o, 'rgba(18,18,14,.22)') for c, r in cells)
    back = ''.join(rect(ox + c * cell - o, oy + r * cell - o, cell + 2 * o, cell + 2 * o, INK) for c, r in cells)
    front = ''.join(rect(ox + c * cell, oy + r * cell, cell + 1, cell + 1, '#fad24c') for c, r in cells)
    return svg(1024, 1024, sh + back + front, bg='#47d6fd')

# ---------------------------------------------------------------- vignettes du menu (fond transparent, 640 × 420)
def tile_libre():
    sc = Scene(46, 0, 0)
    sc.box(-1, 3.6, 0, 16, 5, .25, '#6b6b66', top='#85857f')                      # route
    for i in range(6): sc.box(-.5 + i * 2.5, 5.9, .26, 1.3, .35, .03, '#f4f2e9')
    for (x, y, k) in [(1, -1, 1), (7, -2.5, 1.3), (11, 0, 1)]:                    # arbres
        sc.box(x + .45 * k, y + .45 * k, 0, .6 * k, .6 * k, 1.8 * k, '#8a5a30')
        sc.box(x - .4 * k, y - .4 * k, 1.6 * k, 2 * k, 2 * k, 1.4 * k, '#3f9a4a'); sc.box(x, y, 3.0 * k, 1.2 * k, 1.2 * k, 1.2 * k, '#61b15b')
    car(sc, 3.5, 5.5, .26, '#ffffff', accent='#47d6fd', roof='#e8f6ff')
    return svg(640, 420, sc.placed((10, 10, 630, 410), 7))

def tile_goofy():
    sc = Scene(46, 0, 0)
    sc.box(-1, 2, 0, 15, 6, .25, '#8f4f8a', top='#a45fa0')
    car(sc, 1.5, 3.6, .26, '#ff9a3c', accent='#12120e', roof='#ffd36b')
    sc.box(3.2, 4.6, 3.6, 3.8, .9, .9, '#4a4a55'); sc.box(6.9, 4.5, 3.5, .9, 1.1, 1.1, '#f05b58')       # canon sur le toit
    for (dx, dy, dz, s_, c) in [(10.8, 2.6, 0, 1.6, '#fad24c'), (12.0, 3.8, .6, 1.2, '#ff9a3c'), (10.2, 4.3, 1.2, 1.0, '#f05b58'), (12.7, 2.4, 1.6, .9, '#fad24c'), (11.2, 3.1, 2.4, .7, '#12120e')]:
        sc.box(dx, dy, dz, s_, s_, s_, c)                                                               # explosion en cubes
    return svg(640, 420, sc.placed((10, 10, 630, 410), 7))

def tile_arcade():
    sc = Scene(44, 0, 0)
    sc.box(-1, -1.5, 0, 16, 11, .25, '#7e6c5e', top='#948070')
    for i in range(5): sc.box(.2 + i * 2.8, 4.0, .26, 1.4, .35, .03, '#f4f2e9')
    car(sc, 7.5, -.5, .26, '#12120e', accent='#f4f2e9', roof='#f4f2e9', lamp=True)    # la police, loin derrière à droite
    car(sc, 0, 5.2, .26, '#e24b4b', accent='#fff3b0', roof='#e24b4b')                 # la voiture rouge, devant à gauche
    return svg(640, 420, sc.placed((10, 10, 630, 410), 7))

# ---------------------------------------------------------------- logo « Road World » en pixels (640 × 300)
def logo():
    cell = 24
    road = pixel_text('ROAD', (640 - 23 * cell) // 2, 22, cell, '#ffffff', outline=10)
    plate = ('<rect x="120" y="180" width="420" height="110" fill="%s"/><rect x="100" y="160" width="420" height="110" fill="%s"/><rect x="108" y="168" width="404" height="94" fill="#bc4a4b"/>' % (INK, INK))
    world = pixel_text('WORLD', 100 + (420 - 29 * 12) // 2, 160 + (110 - 60) // 2, 12, '#fad24c', outline=2)
    return svg(640, 300, road + plate + world).replace('geometricPrecision', 'crispEdges')

if __name__ == '__main__':
    for name, fn in [('icon.svg', icon), ('tile-libre.svg', tile_libre), ('tile-goofy.svg', tile_goofy), ('tile-arcade.svg', tile_arcade)]:
        (OUT / name).write_text(fn(), encoding='utf-8'); print('écrit', name)
    (OUT / 'favicon.svg').write_text(icon(), encoding='utf-8')
    (OUT / 'logo.svg').write_text(logo(), encoding='utf-8'); print('écrit logo.svg')
