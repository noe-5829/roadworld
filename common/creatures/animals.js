// Animaux simples et stylisés, par biome. Chaque fonction reçoit un numéro de variante (couleur, motif) et
// renvoie une description de modèle (voir rigs.js). Tout est construit par code : aucun fichier, aucun réseau.
import { B, S, C, T, tint } from './geo.js';
import { quadruped } from './rigs.js';

const PI = Math.PI;
const pick = (list, v) => list[(v | 0) % list.length];

// ---------------- taïga ----------------
/** Cerf (variante 0 : mâle à bois ; 1 : biche tachetée). */
export function deer(v) {
  const stag = (v | 0) % 2 === 0, col = stag ? 0x9a6a3b : 0xb3814f, cream = 0xf1e8d8, bone = 0xd8cdb4;
  const len = 1.4, by = 0.85 + 0.275;
  const head = [];
  if (stag) for (const sx of [-1, 1]) {                       // bois : une perche et deux andouillers
    head.push(T([[sx * 0.06, 0.1, 0.02], [sx * 0.12, 0.35, 0], [sx * 0.2, 0.6, -0.06], [sx * 0.2, 0.86, -0.12]], 0.028, 0.012, bone),
      T([[sx * 0.12, 0.35, 0], [sx * 0.2, 0.46, -0.13], [sx * 0.22, 0.6, -0.22]], 0.02, 0.01, bone),
      T([[sx * 0.2, 0.6, -0.06], [sx * 0.32, 0.7, -0.05], [sx * 0.38, 0.84, -0.07]], 0.02, 0.01, bone));
  }
  const body = [S(0.3, 0.32, 0.1, cream, 0, by + 0.05, len * 0.5 - 0.03)];     // miroir clair de la croupe
  if (!stag) for (let i = 0; i < 6; i++) body.push(S(0.07, 0.05, 0.07, cream, (i % 2 ? 1 : -1) * 0.14, by + 0.2, -0.45 + i * 0.2));
  return quadruped({ len, wid: 0.5, hgt: 0.55, legH: 0.85, neck: 0.55, nw: 0.2, hw: 0.2, hh: 0.22, hl: 0.4, lw: 0.09, col, dark: 0x5a3b22, belly: 0xd9c4a0, legCol: tint(col, 0.82), snout: 'pointy', snoutCol: 0x6b4a30, ears: 'round', earCol: 0x6b4a30, reach: 0.1, headExtra: head, bodyExtra: body, tailParts: [S(0.1, 0.14, 0.1, cream, 0, -0.04, 0.05)], walk: 1.6, run: 8, stride: 2.2, height: stag ? 2.35 : 1.75 });
}
/** Loup (0 gris, 1 sombre, 2 blanc). */
export function wolf(v) {
  const col = pick([0x777b80, 0x34383d, 0xdcdcd8], v), len = 1.3, by = 0.6 + 0.25;
  return quadruped({ len, wid: 0.42, hgt: 0.5, legH: 0.6, neck: 0.12, nw: 0.26, hw: 0.24, hh: 0.26, hl: 0.5, lw: 0.085, col, dark: tint(col, 0.5), belly: tint(col, 1.3), snout: 'pointy', snoutCol: tint(col, 1.15), ears: 'pointed', earCol: tint(col, 0.6), eye: 0xe6c24a, reach: 0.12,
    bodyExtra: [S(0.4, 0.34, 0.4, tint(col, 1.12), 0, by + 0.1, -len * 0.28)], tailParts: [S(0.18, 0.18, 0.62, col, 0, -0.11, 0.15), S(0.13, 0.13, 0.22, tint(col, 0.5), 0, -0.17, 0.45)], walk: 1.7, run: 7.5, stride: 1.9 });
}

// ---------------- forêt de bouleaux ----------------
/** Lièvre (0 brun, 1 blanc d'hiver) : se déplace par bonds. */
export function hare(v) {
  const white = (v | 0) % 2 === 1, col = white ? 0xf1f1ee : 0xb59a7e, by = 0.26 + 0.17;
  return quadruped({ len: 0.7, wid: 0.34, hgt: 0.4, legH: 0.26, neck: 0.05, nw: 0.2, hw: 0.19, hh: 0.21, hl: 0.28, lw: 0.07, col, dark: white ? 0x2a2a2a : 0x65574d, belly: 0xf0e8da, snout: 'short', snoutCol: tint(col, 1.1), ears: 'long', earCol: white ? 0x2a2a2a : 0xd8b8a8, reach: 0.04,
    gait: 'bound', thigh: 3.4, bodyExtra: [S(0.36, 0.4, 0.34, col, 0, by + 0.04, 0.2)], tailParts: [S(0.15, 0.15, 0.15, 0xf6f3ea, 0, 0.0, 0.07)], walk: 1.0, run: 6.5, stride: 1.5, bob: 0.07, height: 0.75 });
}
/** Renard (0 roux, 1 argenté). */
export function fox(v) {
  const col = (v | 0) % 2 === 0 ? 0xd2692a : 0x7b808a, white = 0xf6f1e6;
  return quadruped({ len: 0.95, wid: 0.34, hgt: 0.4, legH: 0.4, neck: 0.1, nw: 0.22, hw: 0.22, hh: 0.22, hl: 0.42, lw: 0.07, col, dark: 0x2b1d15, belly: white, legCol: 0x2b1d15, hoof: 0x1a120d, snout: 'pointy', snoutCol: white, ears: 'pointed', earCol: 0x2b1d15, reach: 0.1,
    headExtra: [S(0.26, 0.12, 0.2, white, 0, -0.08, -0.12)], tailParts: [S(0.2, 0.2, 0.62, col, 0, -0.04, 0.17), S(0.19, 0.19, 0.2, white, 0, -0.04, 0.48)], walk: 1.5, run: 8, stride: 1.6 });
}

// ---------------- désert ----------------
/** Petit crawler : le lézard et le scorpion partagent le même gabarit (corps bas, pattes écartées). */
function crawler(o) {
  const def = { rig: 'crawl', body: o.body, upper: null, head: o.head, tail: o.tail, limbs: [], roll: 0, baseY: 0, height: o.height, length: o.length, radius: o.radius, gait: { kind: 'crawl', stride: o.stride, walk: o.walk, run: o.run, bob: 0.01 } };
  return def;
}
/** Lézard (0 vert, 1 orangé du désert). */
export function lizard(v) {
  const sand = (v | 0) % 2 === 1, col = sand ? 0xd18a3a : 0x6fa84a, belly = sand ? 0xf0d9a0 : 0xe2e0a0, dark = sand ? 0x8a4d1f : 0x3f6b2e;
  const body = [S(0.3, 0.14, 0.5, col, 0, 0.15, 0.02), S(0.24, 0.08, 0.44, belly, 0, 0.11, 0.02), B(0.06, 0.03, 0.4, dark, 0, 0.225, 0.02)];
  for (let i = 0; i < 4; i++) body.push(C(0.04, 0.07, 0.04, dark, 0, 0.245, -0.12 + i * 0.1));
  const head = [S(0.2, 0.12, 0.24, col, 0, 0, -0.08), S(0.14, 0.08, 0.14, tint(col, 1.1), 0, -0.01, -0.2), S(0.05, 0.06, 0.05, 0x111111, -0.08, 0.05, -0.08), S(0.05, 0.06, 0.05, 0x111111, 0.08, 0.05, -0.08)];
  const d = crawler({ body, head: { pivot: [0, 0.16, -0.27], parts: head, base: { x: 0, y: 0, z: 0 } }, tail: { pivot: [0, 0.14, 0.27], parts: [T([[0, 0, 0], [0, -0.01, 0.3], [0, -0.03, 0.55], [0, -0.04, 0.82]], 0.07, 0.012, col)] }, height: 0.3, length: 1.2, radius: 0.5, stride: 0.45, walk: 0.7, run: 3.2 });
  for (const sx of [-1, 1]) for (const front of [true, false]) {
    d.limbs.push({ pivot: [sx * 0.14, 0.13, front ? -0.17 : 0.17], ph: (sx > 0) === front ? 0 : PI, ax: 'y', amp: 0.5, lift: 0.3, liftAx: 'z', sg: sx, role: 'leg',
      parts: [T([[0, 0, 0], [sx * 0.1, -0.02, 0], [sx * 0.14, -0.12, 0]], 0.03, 0.02, col), B(0.08, 0.02, 0.1, dark, sx * 0.15, -0.13, -0.02)] });
  }
  return d;
}
/** Scorpion (0 sable, 1 noir) : pinces, huit pattes, queue relevée qui oscille. */
export function scorpion(v) {
  const black = (v | 0) % 2 === 1, col = black ? 0x2d2a2f : 0xd8b05a, dark = black ? 0x6d2d2d : 0x8a5f2a, light = tint(col, 1.12);
  const body = [S(0.42, 0.2, 0.5, col, 0, 0.24, 0.02), S(0.36, 0.18, 0.3, light, 0, 0.27, -0.2), S(0.05, 0.05, 0.05, 0x111111, -0.06, 0.34, -0.3), S(0.05, 0.05, 0.05, 0x111111, 0.06, 0.34, -0.3)];
  for (let i = 0; i < 3; i++) body.push(B(0.3 - i * 0.03, 0.07, 0.1, dark, 0, 0.35 - i * 0.015, 0.1 + i * 0.1));
  const d = crawler({ body, head: null, tail: { pivot: [0, 0.26, 0.3], parts: [
    T([[0, 0, 0], [0, 0.1, 0.18], [0, 0.32, 0.3], [0, 0.55, 0.28], [0, 0.7, 0.12], [0, 0.72, -0.05]], 0.07, 0.035, col),
    C(0.08, 0.2, 0.08, 0x3a2020, 0, 0.735, -0.075, -2.09, 0, 0)] }, height: 0.95, length: 1.1, radius: 0.45, stride: 0.3, walk: 0.6, run: 2.6 });
  const dz = [-1, -0.35, 0.35, 1];
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    d.limbs.push({ pivot: [sx * 0.17, 0.22, [-0.14, -0.02, 0.1, 0.22][i]], ph: ((i % 2 === 0) === (sx > 0)) ? 0 : PI, ax: 'y', amp: 0.4, lift: 0.35, liftAx: 'z', sg: sx, role: 'leg',
      parts: [T([[0, 0, 0], [sx * 0.18, 0.07, dz[i] * 0.04], [sx * 0.3, -0.02, dz[i] * 0.08], [sx * 0.34, -0.22, dz[i] * 0.1]], 0.024, 0.012, dark)] });
  }
  for (const sx of [-1, 1]) {                                  // pinces
    d.limbs.push({ pivot: [sx * 0.16, 0.26, -0.34], ph: sx > 0 ? 0 : PI, ax: 'y', amp: 0.22, sg: sx, role: 'claw',
      parts: [T([[0, 0, 0], [sx * 0.07, 0, -0.09], [sx * 0.12, -0.02, -0.18]], 0.035, 0.028, col), S(0.13, 0.08, 0.16, col, sx * 0.14, -0.02, -0.24), S(0.05, 0.05, 0.14, dark, sx * 0.09, -0.02, -0.36), S(0.05, 0.05, 0.14, dark, sx * 0.19, -0.02, -0.36)] });
  }
  return d;
}

// ---------------- plaine ----------------
/** Vache (0 noire et blanche, 1 brune et blanche). */
export function cow(v) {
  const brown = (v | 0) % 2 === 1, white = 0xf2efe8, dark = brown ? 0x8a5a35 : 0x2a2a2a, by = 0.7 + 0.425, len = 2.0;
  const body = [S(0.9, 0.5, 0.5, dark, 0.05, by + 0.18, 0.25), S(0.88, 0.46, 0.4, dark, -0.03, by - 0.05, -0.45), S(0.7, 0.5, 0.3, dark, 0, by + 0.2, -0.05), S(0.3, 0.2, 0.3, 0xeaa9a0, 0, 0.66, len * 0.28)];
  const head = [S(0.27, 0.22, 0.3, dark, 0, 0.1, -0.16)];
  for (const sx of [-1, 1]) head.push(C(0.07, 0.22, 0.07, 0xe8dcc0, sx * 0.21, 0.2, 0.0, 0, 0, -sx * 0.7));
  return quadruped({ len, wid: 0.85, hgt: 0.85, legH: 0.7, neck: -0.28, nw: 0.5, hw: 0.4, hh: 0.38, hl: 0.52, lw: 0.14, col: white, dark, snoutCol: 0xe8b8b0, ears: 'round', earCol: dark, legCol: white, hoof: 0x3a302a, reach: 0.05,
    bodyExtra: body, headExtra: head, tailParts: [T([[0, 0, 0], [0, -0.2, 0.05], [0, -0.7, 0.08]], 0.03, 0.02, white), S(0.1, 0.18, 0.1, dark, 0, -0.78, 0.08)], walk: 1.1, run: 4.5, stride: 1.9, bob: 0.02, height: 1.75 });
}
/** Mouton (0 blanc, 1 noir, 2 brun clair). */
export function sheep(v) {
  const wool = pick([0xeeeadf, 0x3a3735, 0xc8b89a], v), by = 0.45 + 0.3, face = 0x3b3430;
  const puffs = [[0.2, 0.12, -0.2], [-0.2, 0.12, -0.2], [0.2, 0.1, 0.25], [-0.2, 0.1, 0.25], [0, 0.3, 0], [0, 0.15, -0.45], [0, 0.12, 0.48]].map((p) => S(0.42, 0.4, 0.42, wool, p[0], by + p[1], p[2]));
  return quadruped({ len: 1.0, wid: 0.6, hgt: 0.6, legH: 0.45, neck: 0.15, nw: 0.25, hw: 0.2, hh: 0.22, hl: 0.3, lw: 0.07, col: wool, dark: face, headCol: face, legCol: face, hoof: 0x1d1814, snout: 'short', snoutCol: face, ears: 'floppy', earCol: face, eye: 0xe8e0c0, reach: 0.05,
    bodyExtra: puffs, headExtra: [S(0.24, 0.14, 0.2, wool, 0, 0.14, 0)], tailParts: [S(0.16, 0.16, 0.2, wool, 0, -0.05, 0.1)], walk: 1.0, run: 4.5, stride: 1.4, bob: 0.025, height: 1.1 });
}

// ---------------- montagne ----------------
/** Bouquetin (0 mâle aux grandes cornes, 1 femelle). */
export function ibex(v) {
  const male = (v | 0) % 2 === 0, col = 0x9b7a56, horn = 0xcfc3a5, k = male ? 1 : 0.45, head = [];
  for (const sx of [-1, 1]) {
    head.push(T([[sx * 0.07, 0.1, 0.05], [sx * 0.1, 0.1 + 0.2 * k, 0.1], [sx * 0.12, 0.1 + 0.38 * k, 0.1 + 0.18 * k], [sx * 0.1, 0.1 + 0.45 * k, 0.1 + 0.42 * k]], 0.05, 0.016, horn));
    if (male) for (let i = 1; i < 4; i++) head.push(B(0.12, 0.025, 0.04, 0x8f8467, sx * 0.1, 0.1 + i * 0.1, 0.07 + i * 0.07 * i * 0.5));
  }
  head.push(C(0.07, 0.16, 0.07, 0x4a3626, 0, -0.14, -0.17, PI, 0, 0));             // barbiche
  return quadruped({ len: 1.3, wid: 0.45, hgt: 0.55, legH: 0.65, neck: 0.3, nw: 0.26, hw: 0.22, hh: 0.24, hl: 0.38, lw: 0.1, col, dark: 0x4a3626, belly: 0xd8c7a4, legCol: 0x6d553b, snout: 'short', snoutCol: 0xb89a74, ears: 'round', earCol: 0x6d553b, reach: 0.06,
    headExtra: head, bodyExtra: [S(0.2, 0.12, 0.8, 0x4a3626, 0, 0.65 + 0.55 + 0.02, 0)], tailParts: [S(0.1, 0.14, 0.1, 0x4a3626, 0, -0.05, 0.05)], walk: 1.4, run: 7, stride: 1.7, height: 1.45 });
}
/** Dahu : pattes de droite plus courtes (pour brouter à flanc de montagne), corps penché, poil épais. */
export function dahu() {
  const col = 0x7a5a3c, by = 0.62 + 0.3, tuft = tint(col, 1.18), head = [];
  for (const sx of [-1, 1]) head.push(T([[sx * 0.07, 0.12, 0], [sx * 0.08, 0.26, -0.03], [sx * 0.09, 0.35, 0.06]], 0.03, 0.012, 0x3a2f27));
  const fur = [];
  for (const sx of [-1, 1]) for (const z of [-0.35, 0, 0.35]) fur.push(S(0.3, 0.3, 0.34, tuft, sx * 0.24, by + 0.04, z));
  fur.push(S(0.34, 0.26, 0.5, tuft, 0, by + 0.28, -0.1));                           // crinière
  return quadruped({ len: 1.2, wid: 0.55, hgt: 0.6, legH: 0.62, neck: 0.2, nw: 0.3, hw: 0.28, hh: 0.3, hl: 0.36, lw: 0.1, col, dark: 0x3a2f27, belly: 0xd7c29a, legCol: 0x4d3a27, snout: 'short', snoutCol: 0xd7c29a, ears: 'round', earCol: 0x3a2f27, eye: 0x1a1a1a, reach: 0.06,
    legR: 0.78, roll: -0.42, headRoll: 0.4, headExtra: head, bodyExtra: fur, tailParts: [S(0.22, 0.22, 0.3, tuft, 0, 0.0, 0.14)], walk: 1.1, run: 5, stride: 1.3, height: 1.4 });
}

// ---------------- ville ----------------
/** Chien (0 doré, 1 noir feu, 2 blanc taché de brun), collier rouge. */
export function dog(v) {
  const col = pick([0xd9a24a, 0x2f2a28, 0xf1ece0], v), tan = 0xb77b3d, brown = 0x8a5a35, by = 0.4 + 0.17;
  const extra = [B(0.24, 0.11, 0.1, 0xbc4a4b, 0, by + 0.05, -0.28)];
  if ((v | 0) % 3 === 1) extra.push(S(0.2, 0.2, 0.3, tan, 0, by - 0.12, -0.2));
  if ((v | 0) % 3 === 2) extra.push(S(0.34, 0.2, 0.3, brown, 0.04, by + 0.08, 0.15), S(0.3, 0.2, 0.2, brown, -0.02, by + 0.04, -0.12));
  return quadruped({ len: 0.85, wid: 0.32, hgt: 0.34, legH: 0.4, neck: 0.14, nw: 0.2, hw: 0.2, hh: 0.22, hl: 0.34, lw: 0.07, col, dark: (v | 0) % 3 === 1 ? tan : tint(col, 0.55), snout: 'short', snoutCol: (v | 0) % 3 === 1 ? tan : tint(col, 1.08), ears: 'floppy', earCol: (v | 0) % 3 === 2 ? brown : tint(col, 0.6), reach: 0.08,
    legCol: (v | 0) % 3 === 1 ? tan : col, bodyExtra: extra, tailParts: [T([[0, 0, 0], [0, 0.12, 0.1], [0, 0.28, 0.12]], 0.035, 0.02, col)], walk: 1.5, run: 6.5, stride: 1.2, height: 0.85 });
}
/** Pigeon (0 gris, 1 blanc, 2 brun) : marche en hochant la tête. */
export function pigeon(v) {
  const i = (v | 0) % 3, col = [0x8f98a6, 0xeeeeea, 0x8d6c55][i], neck = [0x5aa593, 0xdcdcd5, 0x7c5ea0][i], foot = 0xd16a6a;
  const body = [S(0.26, 0.24, 0.42, col, 0, 0.28, 0.0), S(0.2, 0.2, 0.18, neck, 0, 0.34, -0.14), B(0.13, 0.03, 0.2, tint(col, 0.75), 0, 0.27, 0.27),
    S(0.075, 0.18, 0.34, tint(col, 0.88), -0.125, 0.3, 0.03), S(0.075, 0.18, 0.34, tint(col, 0.88), 0.125, 0.3, 0.03),
    B(0.08, 0.02, 0.2, 0x3a3f4a, -0.125, 0.35, 0.05), B(0.08, 0.02, 0.2, 0x3a3f4a, 0.125, 0.35, 0.05)];
  const head = [S(0.14, 0.14, 0.15, i === 1 ? col : tint(col, 1.05), 0, 0, -0.02), C(0.05, 0.1, 0.05, 0x3d3532, 0, -0.01, -0.11, -PI / 2, 0, 0),
    S(0.035, 0.035, 0.03, 0xe8872a, -0.06, 0.02, -0.06), S(0.035, 0.035, 0.03, 0xe8872a, 0.06, 0.02, -0.06)];
  const d = { rig: 'bird', body, upper: null, head: { pivot: [0, 0.42, -0.17], parts: head, base: { x: 0, y: 0, z: 0 } }, tail: null, limbs: [], roll: 0, baseY: 0, height: 0.5, length: 0.5, radius: 0.2,
    gait: { kind: 'bird', stride: 0.45, walk: 0.8, run: 3, bob: 0.02 } };
  for (const sx of [-1, 1]) d.limbs.push({ pivot: [sx * 0.06, 0.19, 0.02], ph: sx < 0 ? 0 : PI, ax: 'x', amp: 0.8, role: 'leg',
    parts: [T([[0, 0, 0], [0, -0.1, 0], [0, -0.18, 0]], 0.018, 0.012, foot), B(0.07, 0.015, 0.1, foot, 0, -0.185, -0.03)] });
  return d;
}
