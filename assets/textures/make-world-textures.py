#!/usr/bin/env python3
"""Fabrique assets/textures/world-detail.png (256x256, se répète sans couture). Aucune source externe : bruit généré, donc aucune licence.
Canaux : R = grain fin du sol (herbe, terre, sable) · G = bitume (gravillons + fissures + réparations) · B = grandes taches (variations de teinte)."""
import numpy as np
from PIL import Image
N = 256
rng = np.random.default_rng(5829)

def periodic_noise(octaves, falloff=0.5, seed=0):
    r = np.random.default_rng(seed)
    out = np.zeros((N, N))
    for o in range(octaves):
        f = 2 ** o * 2
        k = r.random((f, f))
        # interpolation bicubique périodique
        xs = np.linspace(0, f, N, endpoint=False)
        x0 = np.floor(xs).astype(int); t = xs - x0; t = t * t * (3 - 2 * t)
        a = k[np.ix_(x0 % f, x0 % f)]; b = k[np.ix_(x0 % f, (x0 + 1) % f)]
        c = k[np.ix_((x0 + 1) % f, x0 % f)]; d = k[np.ix_((x0 + 1) % f, (x0 + 1) % f)]
        T = t[None, :]; S = t[:, None]
        out += ((a * (1 - T) + b * T) * (1 - S) + (c * (1 - T) + d * T) * S) * falloff ** o
    out -= out.min(); out /= out.max()
    return out

R = 0.15 + 0.7 * periodic_noise(6, 0.62, 1)
# bitume : gravillons fins + quelques réparations plus claires + fissures
grain = rng.random((N, N))
G = 0.5 + 0.25 * (grain - 0.5) * 2 + 0.2 * (periodic_noise(4, 0.55, 2) - 0.5)
# fissures : lignes de niveau du bruit (fines)
cr = periodic_noise(5, 0.6, 3)
crack = np.exp(-((cr - 0.5) / 0.012) ** 2)
G = G - 0.35 * crack
patch = periodic_noise(3, 0.5, 4); G += 0.12 * (patch > 0.62)
B = periodic_noise(3, 0.55, 6)
img = np.stack([R, np.clip(G, 0, 1), B], -1)
Image.fromarray((img * 255).astype(np.uint8)).save(__import__('os').path.join(__import__('os').path.dirname(__file__), 'world-detail.png'), optimize=True)
print('ok')
