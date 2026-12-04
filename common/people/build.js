// Construction des géométries d'un personnage : un corps fusionné + 4 membres articulés (+ arme). Cache par tenue.
// style 'lowpoly' : proportions réalistes (v17 améliorée : visage, oreilles, sourcils, coiffure, accessoires).
// style 'voxel'   : blocs épais, grosse tête, casquette (Arcade).
import { box, merge, lighten } from './geo.js';

const cache = new WeakMap();
export function personGeos(THREE, o, style) {
  let m = cache.get(THREE); if (!m) cache.set(THREE, (m = new Map()));
  const key = style + JSON.stringify(o);
  let e = m.get(key); if (e) return e;
  e = style === 'voxel' ? buildVoxel(THREE, o) : buildLowpoly(THREE, o);
  m.set(key, e); return e;
}

function buildLowpoly(THREE, o) {
  const HIP = 0.9, SH = 1.47, B = (w, h, d, hex, x, y, z) => box(THREE, w, h, d, hex, x, y, z);
  const skin = o.skin, dark = lighten(skin, 0.78), hc = o.hair || 0x2b1d0e, parts = [];
  parts.push(B(0.37, 0.2, 0.225, o.pants, 0, HIP + 0.02, 0), B(0.385, 0.045, 0.235, o.belt || 0x1a1a1a, 0, HIP + 0.14, 0));
  parts.push(B(0.4, 0.2, 0.23, o.top, 0, HIP + 0.27, 0), B(0.44, 0.3, 0.245, o.top, 0, HIP + 0.52, 0), B(0.5, 0.1, 0.235, o.top, 0, SH - 0.04, 0));
  if (o.collar) parts.push(B(0.22, 0.04, 0.19, o.collar, 0, SH + 0.045, 0));
  if (o.vest) {
    parts.push(B(0.47, 0.4, 0.27, o.vest, 0, HIP + 0.46, 0), B(0.1, 0.1, 0.05, lighten(o.vest, 1.25), -0.14, HIP + 0.28, -0.14), B(0.1, 0.1, 0.05, lighten(o.vest, 1.25), 0.14, HIP + 0.28, -0.14));
    if (o.patch) parts.push(B(0.22, 0.07, 0.012, o.patch, 0, HIP + 0.6, -0.141), B(0.3, 0.1, 0.012, o.patch, 0, HIP + 0.56, 0.141));
  }
  parts.push(B(0.09, 0.08, 0.09, dark, 0, SH + 0.085, 0), B(0.205, 0.23, 0.215, skin, 0, SH + 0.25, 0));
  parts.push(B(0.03, 0.065, 0.03, skin, -0.117, SH + 0.25, 0.005), B(0.03, 0.065, 0.03, skin, 0.117, SH + 0.25, 0.005));
  parts.push(B(0.036, 0.034, 0.01, 0x15161a, -0.052, SH + 0.275, -0.1125), B(0.036, 0.034, 0.01, 0x15161a, 0.052, SH + 0.275, -0.1125));
  const br = lighten(hc, 1.1);
  parts.push(B(0.05, 0.012, 0.01, br, -0.052, SH + 0.31, -0.1125), B(0.05, 0.012, 0.01, br, 0.052, SH + 0.31, -0.1125), B(0.032, 0.05, 0.035, dark, 0, SH + 0.245, -0.121), B(0.07, 0.013, 0.01, 0x7a3b2e, 0, SH + 0.19, -0.1125));
  const hs = o.hairStyle || 'short', hy = SH + 0.25;
  if (hs !== 'bald' && hs !== 'none') {
    parts.push(B(0.22, 0.07, 0.23, hc, 0, hy + 0.135, 0.005), B(0.22, 0.14, 0.05, hc, 0, hy + 0.05, 0.1), B(0.045, 0.1, 0.2, hc, -0.11, hy + 0.07, 0.01), B(0.045, 0.1, 0.2, hc, 0.11, hy + 0.07, 0.01), B(0.2, 0.04, 0.04, hc, 0, hy + 0.1, -0.107));
    if (hs === 'long') parts.push(B(0.23, 0.3, 0.05, hc, 0, hy - 0.08, 0.11));
  }
  const tc = o.hatColor || 0x222222;
  if (o.hat === 'cap') parts.push(B(0.23, 0.08, 0.24, tc, 0, hy + 0.15, 0.005), B(0.19, 0.018, 0.11, tc, 0, hy + 0.115, -0.16));
  else if (o.hat === 'kepi') parts.push(B(0.235, 0.075, 0.245, tc, 0, hy + 0.15, 0.005), B(0.27, 0.025, 0.27, tc, 0, hy + 0.2, 0), B(0.2, 0.015, 0.085, 0x0e0e10, 0, hy + 0.12, -0.16), B(0.045, 0.045, 0.012, 0xe6b730, 0, hy + 0.15, -0.126));
  else if (o.hat === 'helmet') parts.push(B(0.255, 0.15, 0.27, tc, 0, hy + 0.12, 0.005), B(0.23, 0.065, 0.02, 0x07080a, 0, hy + 0.05, -0.133), B(0.04, 0.12, 0.2, tc, -0.135, hy + 0.04, 0.01), B(0.04, 0.12, 0.2, tc, 0.135, hy + 0.04, 0.01));
  if (o.bag) parts.push(B(0.3, 0.38, 0.14, o.bag, 0, HIP + 0.52, 0.2), B(0.26, 0.12, 0.04, lighten(o.bag, 1.3), 0, HIP + 0.4, 0.28));
  if (o.weapon) parts.push(B(0.06, 0.14, 0.05, 0x151515, 0.225, HIP + 0.02, 0));
  const limb = (l) => merge(THREE, l.map(([w, h, d, hex, x, y, z]) => B(w, h, d, hex, x, y, z)));
  const sh = o.shoes || 0xf0f0f0, long = o.sleeves === 'long';
  const leg = limb([[0.165, 0.82, 0.195, o.pants, 0, -0.41, 0], [0.175, 0.095, 0.3, sh, 0, -0.865, -0.05], [0.178, 0.03, 0.305, lighten(sh, 0.55), 0, -0.9, -0.05]]);
  const arm = limb([[0.115, 0.3, 0.135, o.top, 0, -0.15, 0], [0.098, 0.27, 0.115, long ? o.top : skin, 0, -0.44, 0], [0.09, 0.095, 0.095, skin, 0, -0.63, 0]]);
  const wp = o.weapon === 'rifle' ? limb([[0.06, 0.1, 0.55, 0x121316, 0, 0.02, -0.2], [0.04, 0.04, 0.3, 0x0a0a0b, 0, 0.03, -0.62], [0.05, 0.16, 0.05, 0x121316, 0, -0.08, -0.15], [0.06, 0.12, 0.16, 0x121316, 0, -0.01, 0.15]])
    : o.weapon === 'pistol' ? limb([[0.045, 0.07, 0.2, 0x141517, 0, 0.02, -0.1], [0.04, 0.1, 0.045, 0x141517, 0, -0.04, -0.02]]) : null;
  const body = merge(THREE, parts);
  return { body, leg, arm, wp, hip: HIP, sh: SH, hipX: 0.1, shX: 0.285, armLen: 0.63, h: 1.9 };
}

function buildVoxel(THREE, o) {
  const HIP = 0.5, SH = 0.98, B = (w, h, d, hex, x, y, z) => box(THREE, w, h, d, hex, x, y, z);
  const skin = o.skin, hc = o.hair || 0x2b1d0e, hy = SH + 0.27, parts = [];
  parts.push(B(0.42, 0.24, 0.3, o.pants, 0, HIP + 0.06, 0), B(0.48, 0.46, 0.32, o.top, 0, HIP + 0.4, 0), B(0.5, 0.05, 0.34, o.belt || 0x16181b, 0, HIP + 0.19, 0));
  if (o.vest) parts.push(B(0.52, 0.4, 0.36, o.vest, 0, HIP + 0.42, 0));
  if (o.patch) parts.push(B(0.2, 0.08, 0.02, o.patch, 0, HIP + 0.55, -0.19));
  parts.push(B(0.4, 0.4, 0.4, skin, 0, hy, 0));                                     // grosse tête
  parts.push(B(0.07, 0.07, 0.02, 0x15161a, -0.1, hy + 0.04, -0.205), B(0.07, 0.07, 0.02, 0x15161a, 0.1, hy + 0.04, -0.205));
  if (o.hairStyle !== 'bald' && o.hairStyle !== 'none') parts.push(B(0.42, 0.1, 0.42, hc, 0, hy + 0.2, 0), B(0.42, 0.3, 0.08, hc, 0, hy + 0.05, 0.17));
  const tc = o.hatColor || 0x222222;
  if (o.hat === 'cap' || o.hat === 'kepi') parts.push(B(0.44, 0.14, 0.44, tc, 0, hy + 0.24, 0), B(0.36, 0.04, 0.2, tc, 0, hy + 0.2, -0.3));   // casquette à visière
  if (o.hat === 'helmet') parts.push(B(0.48, 0.28, 0.48, tc, 0, hy + 0.14, 0), B(0.4, 0.1, 0.04, 0x07080a, 0, hy + 0.02, -0.245));
  if (o.bag) parts.push(B(0.34, 0.4, 0.16, o.bag, 0, HIP + 0.42, 0.25));
  if (o.hat === 'kepi') parts.push(B(0.07, 0.07, 0.02, 0xe6b730, 0, hy + 0.25, -0.225));
  const limb = (l) => merge(THREE, l.map(([w, h, d, hex, x, y, z]) => B(w, h, d, hex, x, y, z)));
  const sh = o.shoes || 0xf0f0f0, long = o.sleeves === 'long';
  const leg = limb([[0.2, 0.46, 0.22, o.pants, 0, -0.23, 0], [0.22, 0.1, 0.3, sh, 0, -0.5, -0.04]]);
  const arm = limb([[0.16, 0.32, 0.18, o.top, 0, -0.16, 0], [0.14, 0.2, 0.16, long ? o.top : skin, 0, -0.42, 0], [0.13, 0.1, 0.14, skin, 0, -0.57, 0]]);
  const wp = o.weapon === 'rifle' ? limb([[0.08, 0.12, 0.6, 0x121316, 0, 0.02, -0.25]]) : o.weapon === 'pistol' ? limb([[0.07, 0.1, 0.24, 0x141517, 0, 0.02, -0.12]]) : null;
  return { body: merge(THREE, parts), leg, arm, wp, hip: HIP, sh: SH, hipX: 0.13, shX: 0.34, armLen: 0.57, h: 1.5 };
}
