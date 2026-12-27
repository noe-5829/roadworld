// Faune d'ambiance (Libre) : oiseaux qui volent et poissons qui nagent. Même format de modèle que les animaux ;
// l'origine est au CENTRE du corps (pas au sol) : c'est le comportement (ambient.js) qui fixe l'altitude ou la profondeur.
// Tailles « dessin animé », volontairement un peu grandes pour rester lisibles de loin.
import { B, S, C, T, tint } from './geo.js';

const PI = Math.PI;

/** Oiseau en vol : L = longueur du corps, span = envergure, flap = battements par seconde, glide = planeur ou non. */
function bird(o) {
  const { L, span, col, belly, wing, tip, beak, flap } = o, head = o.head === undefined ? col : o.head, tailC = o.tail === undefined ? tint(col, 0.7) : o.tail;
  const body = [S(L * 0.45, L * 0.4, L, col, 0, 0, 0), S(L * 0.4, L * 0.36, L * 0.45, belly, 0, -L * 0.04, -L * 0.18),
    B(L * 0.04, L * 0.12, L * 0.04, 0xd0a070, -L * 0.08, -L * 0.25, L * 0.1), B(L * 0.04, L * 0.12, L * 0.04, 0xd0a070, L * 0.08, -L * 0.25, L * 0.1)];
  const hd = [S(L * 0.3, L * 0.3, L * 0.32, head, 0, 0, -L * 0.05), C(L * 0.11, L * 0.24, L * 0.11, beak, 0, -L * 0.02, -L * 0.28, -PI / 2, 0, 0),
    S(L * 0.06, L * 0.06, L * 0.05, 0x111111, -L * 0.12, L * 0.04, -L * 0.1), S(L * 0.06, L * 0.06, L * 0.05, 0x111111, L * 0.12, L * 0.04, -L * 0.1)];
  const d = { rig: 'bird', body, upper: null, head: { pivot: [0, L * 0.13, -L * 0.48], parts: hd, base: { x: 0, y: 0, z: 0 } },
    tail: { pivot: [0, 0, L * 0.48], parts: [B(L * 0.3, L * 0.02, L * (o.tailLen || 0.5), tailC, 0, 0, L * (o.tailLen || 0.5) * 0.5), B(L * 0.18, L * 0.02, L * 0.2, tint(tailC, 0.85), 0, 0, L * (o.tailLen || 0.5) * 0.9)] },
    limbs: [], roll: 0, baseY: 0, height: L * 0.7, length: L * 1.5, radius: span * 0.5,
    gait: { kind: 'fly', stride: 1, walk: o.cruise, run: o.cruise * 1.6, bob: L * 0.05, flap } };
  for (const sx of [-1, 1]) d.limbs.push({ pivot: [sx * L * 0.18, L * 0.08, -L * 0.05], ph: 0, ax: 'z', amp: 0.85, sg: sx, role: 'wing',
    parts: [S(span * 0.5, L * 0.07, L * 0.5, wing, sx * span * 0.25, 0, L * 0.05), S(span * 0.34, L * 0.06, L * 0.4, tip, sx * span * 0.48, 0, L * 0.09)] });
  return d;
}

/** Moineau / mésange / cardinal (0 brun, 1 bleu et jaune, 2 rouge). */
export function sparrow(v) {
  const i = (v | 0) % 3;
  return bird({ L: 0.3, span: 0.5, col: [0x9a7a55, 0x5f8fd0, 0xc23b32][i], belly: [0xd8c8a8, 0xf0e060, 0xd86a5a][i], wing: [0x7a5a3a, 0x3f6fb0, 0xa02a24][i], tip: [0x4a3a2a, 0x2a4a80, 0x601a18][i], beak: 0xd8b060, flap: 9, cruise: 7 });
}
/** Corbeau (0 noir, 1 corneille grise). */
export function crow(v) {
  const g = (v | 0) % 2 === 1;
  return bird({ L: 0.5, span: 0.95, col: g ? 0x8a8d94 : 0x26262c, belly: g ? 0x9a9da4 : 0x34343a, wing: g ? 0x2a2a30 : 0x1c1c22, tip: 0x111114, head: g ? 0x2a2a30 : 0x26262c, beak: 0x16161a, flap: 4.5, cruise: 9 });
}
/** Mouette (côtes). */
export function gull() {
  return bird({ L: 0.55, span: 1.2, col: 0xf1f1ee, belly: 0xffffff, wing: 0xb4bcc6, tip: 0x2a2d33, beak: 0xf0c040, tail: 0xf1f1ee, flap: 3.2, cruise: 9 });
}
/** Aigle (montagne, désert, savane) : grandes ailes, plane beaucoup. */
export function eagle() {
  return bird({ L: 0.9, span: 2.3, col: 0x6b4a2f, belly: 0x8a6a48, wing: 0x59391f, tip: 0x2a1a0e, head: 0xf1efe6, beak: 0xf0c040, tailLen: 0.55, flap: 1.8, cruise: 12 });
}
/** Perroquet (jungle) : 0 vert à tête rouge, 1 rouge et bleu, 2 bleu et jaune. */
export function parrot(v) {
  const i = (v | 0) % 3;
  return bird({ L: 0.45, span: 0.7, col: [0x3fbf5a, 0xd8402f, 0x2f7fd8][i], belly: [0x8fdf5a, 0xe86a4a, 0xf5d04a][i], wing: [0x2f9f4a, 0x2f6fd8, 0x1f5fb8][i], tip: [0x1f6f3a, 0xf5d04a, 0x0f3f88][i],
    head: [0xd8402f, 0xd8402f, 0x2f7fd8][i], beak: 0x2a2a2a, tailLen: 0.9, tail: [0x2f9f4a, 0x2f6fd8, 0xf5d04a][i], flap: 7, cruise: 8 });
}

/** Poisson : L = longueur, coloris, rayures. */
function fish(o) {
  const { L, col, belly, fin } = o;
  const body = [S(L * 0.3, L * 0.34, L * 0.8, col, 0, 0, -L * 0.04), S(L * 0.24, L * 0.2, L * 0.7, belly, 0, -L * 0.1, -L * 0.04), S(L * 0.12, L * 0.3, L * 0.22, fin, 0, L * 0.22, L * 0.05),
    S(L * 0.06, L * 0.06, L * 0.05, 0x111111, -L * 0.13, L * 0.07, -L * 0.3), S(L * 0.06, L * 0.06, L * 0.05, 0x111111, L * 0.13, L * 0.07, -L * 0.3)];
  if (o.stripe) for (let i = 0; i < 3; i++) body.push(S(L * 0.32, L * 0.36, L * 0.06, o.stripe, 0, 0, -L * 0.2 + i * L * 0.16));
  const d = { rig: 'fish', body, upper: null, head: null,
    tail: { pivot: [0, 0, L * 0.34], parts: [S(L * 0.05, L * 0.42, L * 0.3, fin, 0, 0, L * 0.14), S(L * 0.05, L * 0.2, L * 0.2, tint(fin, 0.85), 0, 0, L * 0.02)] },
    limbs: [], roll: 0, baseY: 0, height: L * 0.5, length: L * 1.2, radius: L * 0.5, gait: { kind: 'swim', stride: 1, walk: o.cruise, run: o.cruise * 2.5, bob: 0 } };
  for (const sx of [-1, 1]) d.limbs.push({ pivot: [sx * L * 0.13, -L * 0.06, -L * 0.14], ph: 0, ax: 'z', amp: 0.4, sg: sx, role: 'fin', parts: [S(L * 0.26, L * 0.03, L * 0.18, fin, sx * L * 0.12, 0, L * 0.04)] });
  return d;
}
/** Poisson de rivière / de récif (0 orange rayé, 1 bleu, 2 jaune). */
export function fishSmall(v) {
  const i = (v | 0) % 3;
  return fish({ L: 0.4, col: [0xff8a3c, 0x4aa3d8, 0xf5d04a][i], belly: [0xffe0b0, 0xcfe8f5, 0xfff2b0][i], fin: [0xf26a1c, 0x2f7fb8, 0xe8a82a][i], stripe: i === 0 ? 0xf6f3ea : 0, cruise: 1.4 });
}
/** Grand poisson (large) : 0 argenté, 1 saumon. */
export function fishBig(v) {
  const s = (v | 0) % 2 === 1;
  return fish({ L: 1.0, col: s ? 0xe8806a : 0xb8c4cc, belly: s ? 0xf6d0c0 : 0xeef2f5, fin: s ? 0xc85a4a : 0x7f8c96, cruise: 2.2 });
}

// ---------------- insectes ----------------
/** Insecte volant : L = corps, span = envergure, deux ou quatre ailes plates qui battent très vite (flap en Hz). */
function insect(o) {
  const { L, span, col, wing, flap } = o, body = o.body || [];
  const d = { rig: 'bird', body: [S(L * 0.34, L * 0.34, L * 0.55, col, 0, 0, -L * 0.2), S(L * 0.3, L * 0.3, L * 0.3, o.headCol || col, 0, 0, -L * 0.55), ...body], upper: null, head: null, tail: null, limbs: [],
    roll: 0, baseY: 0, height: L * 0.5, length: Math.max(L, span * 0.7), radius: span * 0.5, gait: { kind: 'fly', stride: 1, walk: o.cruise, run: o.cruise * 2, bob: L * 0.03, flap } };
  for (const sx of [-1, 1]) for (const w of o.wings) {
    d.limbs.push({ pivot: [sx * L * 0.12, L * 0.14, (w.z || 0) * L], ph: w.ph || 0, ax: 'z', amp: 0.9, sg: sx, role: 'wing',
      parts: [S(span * w.w, L * 0.03, L * w.d, w.c || wing, sx * span * w.w * 0.5, 0, L * w.off), ...(w.spot ? [S(span * w.w * 0.3, L * 0.035, L * w.d * 0.3, w.spot, sx * span * w.w * 0.55, 0, L * w.off)] : [])] });
  }
  return d;
}
/** Papillon (0 orange, 1 bleu, 2 jaune). */
export function butterfly(v) {
  const i = (v | 0) % 3, c = [0xf08a2a, 0x4aa0e8, 0xf5e050][i], dk = [0x2a1a10, 0x1a2a5a, 0x7a5a1a][i];
  return insect({ L: 0.16, span: 0.34, col: 0x2a2018, wing: c, flap: 8, cruise: 2, wings: [{ w: 0.5, d: 1.3, off: -0.5, c, spot: dk }, { w: 0.34, d: 0.9, off: 0.45, c: dk }],
    body: [S(L2(0.06), L2(0.06), L2(0.4), 0x2a2018, 0, 0, L2(0.2))] });
}
/** Abeille. */
export function bee() {
  const L = 0.1;
  return insect({ L, span: 0.13, col: 0x2a2a2a, headCol: 0x2a2a2a, wing: 0xe8f0f8, flap: 30, cruise: 3.5, wings: [{ w: 0.5, d: 0.9, off: -0.1 }],
    body: [S(L * 0.34, L * 0.34, L * 0.56, 0xf5c82a, 0, 0, L * 0.18), B(L * 0.36, L * 0.36, L * 0.07, 0x2a2a2a, 0, 0, L * 0.16), B(L * 0.3, L * 0.3, L * 0.07, 0x2a2a2a, 0, 0, L * 0.32)] });
}
/** Libellule (0 bleue, 1 rouge) : corps long et fin, deux paires d'ailes. */
export function dragonfly(v) {
  const r = (v | 0) % 2 === 1, c = r ? 0xd8402f : 0x2f9fd0, L = 0.3;
  return insect({ L, span: 0.36, col: c, headCol: tint(c, 1.15), wing: 0xdce8f2, flap: 22, cruise: 4, wings: [{ w: 0.5, d: 0.7, off: -0.25 }, { w: 0.5, d: 0.7, off: 0.2, ph: PI / 2 }],
    body: [T([[0, 0, L * 0.1], [0, 0, L * 0.55], [0, 0, L * 1.0]], L * 0.07, L * 0.025, c)] });
}
/** Luciole : petit corps sombre, abdomen qui brille (aplat vert-jaune vif), clignote (voir ambient.js). */
export function firefly() {
  const L = 0.06;
  return insect({ L, span: 0.07, col: 0x3a2a1a, wing: 0x9a8a6a, flap: 14, cruise: 0.8, wings: [{ w: 0.5, d: 0.8, off: -0.1 }], body: [S(L * 0.4, L * 0.4, L * 0.56, 0xd8f040, 0, 0, L * 0.18)] });
}
const L2 = (k) => 0.16 * k;
