// Modèles de véhicules « en blocs » — tous ORIGINAUX, construits en code, couleurs plates.
// buildModel(id, peinture) → { geo, l, w, h, lamps, rotor }. Résultat mis en cache par (id, peinture).
import { VB, shade } from './voxel.js';

const TIRE = 0x1b1b20, GLASS = 0x3b5368, LIGHT = 0xfff3b0, TAIL = 0xd63b3b, CHROME = 0xc9ced4, BLACK = 0x23242a, WHITE = 0xf4f2e9, ORANGE = 0xf08a2b, YELLOW = 0xfad24c, OLIVE = 0x5d6b3a;

function wheels(vb, W, r, zf, zr, wide = 0.38, rr = r) {
  for (const sx of [-1, 1]) {
    vb.box(sx * (W / 2 - wide / 2 + 0.05), 0, zf, wide, r * 2, r * 2, TIRE);
    vb.box(sx * (W / 2 - wide / 2 + 0.05), 0, zr, wide, rr * 2, rr * 2, TIRE);
  }
}
function lights(vb, W, L, y, sx = 0.3) {
  for (const s of [-1, 1]) {
    vb.box(s * (W / 2 - sx), y, -L / 2 - 0.02, 0.34, 0.18, 0.1, LIGHT);
    vb.box(s * (W / 2 - sx), y, L / 2 + 0.02, 0.34, 0.18, 0.1, TAIL);
  }
}
/** Voiture paramétrique : caisse + habitacle vitré + toit + feux. */
function car(vb, P, o) {
  const { L, W } = o, bh = o.bh ?? 0.7, y0 = o.y0 ?? 0.3, ch = o.ch ?? 0.62, cl = o.cl ?? L * 0.5, cz = o.cz ?? L * 0.12, r = o.r ?? 0.38;
  wheels(vb, W, r, -L / 2 + r + 0.45, L / 2 - r - 0.45);
  vb.box(0, y0, 0, W, bh, L, P);
  vb.box(0, y0 + 0.02, -L / 2 - 0.03, W - 0.1, 0.22, 0.12, BLACK);
  vb.box(0, y0 + 0.02, L / 2 + 0.03, W - 0.1, 0.22, 0.12, BLACK);
  vb.box(0, y0 + bh, cz, W - 0.24, ch, cl, GLASS);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) vb.box(sx * (W / 2 - 0.18), y0 + bh, cz + sz * (cl / 2 - 0.07), 0.14, ch, 0.14, P);
  vb.box(0, y0 + bh + ch, cz, W - 0.1, 0.1, cl + 0.1, o.roof ?? P);
  lights(vb, W, L, y0 + bh * 0.55);
  if (o.extra) o.extra(vb, P, y0 + bh + ch + 0.1, cz);
  return { l: L, w: W, h: y0 + bh + ch + 0.1 };
}
const bar = (vb, y, z = 0) => {           // barre de gyrophares (les lampes animées sont des meshes à part)
  vb.box(0, y, z, 1.2, 0.1, 0.4, BLACK);
};

const M = {
  citadine: (vb, P) => car(vb, P, { L: 3.4, W: 1.7, cl: 1.8, cz: 0.4, ch: 0.62, r: 0.33, extra: (v, p, y, z) => v.box(0, y, z + 0.9, 0.9, 0.08, 0.1, shade(p, 0.7)) }),
  berline: (vb, P) => car(vb, P, { L: 4.4, W: 1.8, cl: 2.2, cz: 0.35 }),
  taxi: (vb, P) => car(vb, P, { L: 4.4, W: 1.8, cl: 2.2, cz: 0.35, extra: (v, p, y, z) => { v.box(0, y, z, 0.7, 0.22, 0.34, WHITE); v.box(0, y + 0.02, z, 0.5, 0.14, 0.38, BLACK); for (let i = -4; i <= 4; i++) for (const sx of [-1, 1]) v.box(sx * 0.92, 0.62, -1.9 + (i + 4) * 0.46, 0.04, 0.16, 0.23, i % 2 ? BLACK : WHITE); } }),
  limo: (vb, P) => car(vb, P, { L: 6.8, W: 1.9, cl: 4.1, cz: 0.5, ch: 0.58, extra: (v, p, y, z) => v.box(0, y - 0.62, -3.46, 0.5, 0.3, 0.06, YELLOW) }),
  coupe: (vb, P) => car(vb, P, { L: 4.1, W: 1.9, bh: 0.55, ch: 0.5, cl: 1.5, cz: 0.45, y0: 0.26, r: 0.36, extra: (v, p, y) => { v.box(0, y - 0.36, 1.95, 1.7, 0.1, 0.5, BLACK); for (const s of [-1, 1]) v.box(s * 0.7, y - 0.5, 1.85, 0.08, 0.3, 0.3, BLACK); v.box(0, y - 0.28, -0.7, 0.3, 0.04, 1.5, WHITE); } }),
  bolide: (vb, P) => car(vb, P, { L: 4.5, W: 2.0, bh: 0.42, ch: 0.42, cl: 1.4, cz: 0.2, y0: 0.22, r: 0.36, extra: (v, p, y) => { v.box(0, y, 2.1, 2.2, 0.08, 0.7, BLACK); for (const s of [-1, 1]) v.box(s * 0.8, y - 0.55, 2.1, 0.08, 0.5, 0.5, BLACK); v.box(0, y - 0.44, -0.6, 0.5, 0.04, 2.6, YELLOW); } }),
  suv: (vb, P) => car(vb, P, { L: 4.7, W: 2.1, bh: 0.95, y0: 0.42, ch: 0.7, cl: 2.7, cz: 0.45, r: 0.52, extra: (v, p, y, z) => { for (const s of [-1, 1]) v.box(s * 0.8, y, z, 0.08, 0.1, 2.4, BLACK); v.box(0, y, z, 1.7, 0.08, 0.1, BLACK); v.box(0, 0.5, -2.45, 1.8, 0.5, 0.12, BLACK); } }),
  pickup: (vb, P) => {
    const W = 2.0, L = 5.0;
    wheels(vb, W, 0.46, -1.55, 1.5, 0.4);
    vb.box(0, 0.38, -0.6, W, 0.8, 3.8, P);                       // capot + cabine (avant)
    vb.box(0, 1.18, -0.3, W - 0.24, 0.62, 1.6, GLASS); vb.box(0, 1.8, -0.3, W - 0.1, 0.1, 1.7, P);
    for (const s of [-1, 1]) { vb.box(s * (W / 2 - 0.08), 0.38, 1.55, 0.16, 0.95, 1.9, P); }
    vb.box(0, 0.38, 2.45, W, 0.95, 0.16, P); vb.box(0, 0.38, 1.55, W - 0.3, 0.1, 1.9, shade(P, 0.6));
    lights(vb, W, L, 0.6); return { l: L, w: W, h: 1.9 };
  },
  fourgon: (vb, P) => {
    const W = 1.95, L = 4.6;
    wheels(vb, W, 0.38, -1.4, 1.5);
    vb.box(0, 0.3, 0, W, 1.55, L, P); vb.box(0, 1.0, -L / 2 + 0.55, W - 0.2, 0.7, 1.0, GLASS);
    vb.box(0, 1.85, 0.4, W - 0.1, 0.1, L - 1.3, WHITE); vb.box(0, 0.3, -L / 2 - 0.03, W - 0.1, 0.22, 0.12, BLACK);
    for (const s of [-1, 1]) vb.box(s * (W / 2 + 0.01), 0.9, 0.7, 0.04, 0.8, 1.8, shade(P, 1.25));
    lights(vb, W, L, 0.55); return { l: L, w: W, h: 1.95 };
  },
  tracteur: (vb, P) => {
    const W = 2.0, L = 3.8;
    for (const s of [-1, 1]) { vb.box(s * 0.95, 0, 0.9, 0.5, 1.5, 1.5, TIRE); vb.box(s * 0.85, 0, -1.2, 0.34, 0.9, 0.9, TIRE); }
    vb.box(0, 0.5, -0.6, 1.2, 0.8, 2.6, P); vb.box(0, 0.9, 1.0, 1.5, 0.3, 1.5, shade(P, 0.8));
    vb.box(0, 1.3, 0.9, 1.5, 1.0, 1.5, GLASS); vb.box(0, 2.3, 0.9, 1.7, 0.1, 1.7, P);
    vb.box(0.4, 1.3, -1.2, 0.14, 0.9, 0.14, BLACK); vb.box(0, 0.4, -L / 2 - 0.03, 0.8, 0.2, 0.1, LIGHT);
    return { l: L, w: W, h: 2.4 };
  },
  benne: (vb, P) => {
    const W = 2.4, L = 7.0;
    wheels(vb, W, 0.55, -2.4, 1.2, 0.5); wheels(vb, W, 0.55, 2.4, 2.4, 0.5);
    vb.box(0, 0.5, 0, W - 0.3, 0.5, L, BLACK);
    vb.box(0, 0.8, -2.3, W, 1.5, 2.2, P); vb.box(0, 1.6, -2.9, W - 0.3, 0.7, 1.0, GLASS);
    vb.box(0, 1.0, 1.4, W, 0.2, 4.2, shade(P, 0.6));
    for (const s of [-1, 1]) vb.box(s * (W / 2 - 0.1), 1.2, 1.4, 0.2, 1.4, 4.2, ORANGE);
    vb.box(0, 1.2, 3.4, W, 1.4, 0.2, ORANGE); vb.box(0, 1.2, -0.5, W, 1.7, 0.2, ORANGE);
    lights(vb, W, L, 0.9); return { l: L, w: W, h: 2.6 };
  },
  bus: (vb, P) => {
    const W = 2.55, L = 10;
    wheels(vb, W, 0.5, -3.4, 3.0, 0.45);
    vb.box(0, 0.35, 0, W, 2.7, L, P); vb.box(0, 1.1, 0, W + 0.02, 1.0, L - 1.0, GLASS); vb.box(0, 3.0, 0, W - 0.1, 0.1, L - 0.2, WHITE);
    vb.box(0, 1.1, -L / 2 - 0.02, W - 0.3, 1.0, 0.06, GLASS); vb.box(0, 0.35, 0, W + 0.04, 0.2, L - 0.2, shade(P, 0.7));
    for (const s of [-1, 1]) vb.box(s * (W / 2 + 0.02), 0.5, -2.8, 0.04, 1.9, 1.0, shade(P, 0.75));
    vb.box(0, 3.1, -L / 2 + 0.4, 1.4, 0.3, 0.1, YELLOW);
    lights(vb, W, L, 0.9); return { l: L, w: W, h: 3.1 };
  },
  buggy: (vb, P) => {
    const W = 2.0, L = 3.8;
    wheels(vb, W, 0.38, -1.2, 1.3, 0.4, 0.5);
    vb.box(0, 0.4, 0, 1.3, 0.35, L, P); vb.box(0, 0.7, -1.2, 1.5, 0.28, 1.2, P);
    vb.box(0, 0.75, 0.2, 0.9, 0.5, 0.9, BLACK);                            // sièges
    for (const sx of [-1, 1]) { vb.box(sx * 0.62, 0.7, 0.2, 0.08, 1.1, 0.08, CHROME); vb.box(sx * 0.62, 0.7, 1.0, 0.08, 1.1, 0.08, CHROME); }
    vb.box(0, 1.76, 0.6, 1.3, 0.08, 1.0, CHROME); vb.box(0, 1.1, 1.6, 0.8, 0.4, 0.6, shade(P, 0.7));
    lights(vb, W - 0.3, L, 0.75); return { l: L, w: W, h: 1.9 };
  },
  dragster: (vb, P) => {
    const W = 1.6, L = 6.0;
    for (const s of [-1, 1]) { vb.box(s * 0.95, 0, 1.9, 0.7, 1.2, 1.2, TIRE); vb.box(s * 0.85, 0, -2.2, 0.28, 0.6, 0.6, TIRE); }
    vb.box(0, 0.35, 0, 0.9, 0.5, L, P); vb.box(0, 0.4, -2.0, 0.5, 0.35, 2.0, shade(P, 1.2));
    vb.box(0, 0.85, 0.6, 0.7, 0.45, 1.0, GLASS); vb.box(0, 0.85, 1.7, 0.9, 0.5, 0.9, CHROME);
    vb.box(0, 1.5, 2.9, 2.0, 0.1, 0.6, BLACK); for (const s of [-1, 1]) vb.box(s * 0.7, 0.8, 2.9, 0.08, 0.7, 0.4, BLACK);
    vb.box(0, 0.5, 3.03, 0.5, 0.2, 0.06, TAIL);
    return { l: L, w: W + 0.4, h: 1.6 };
  },
  monstre: (vb, P) => {
    const W = 2.8, L = 5.4, R = 1.15;
    for (const s of [-1, 1]) for (const z of [-1.7, 1.7]) { vb.box(s * (W / 2 + 0.1), 0, z, 0.9, R * 2, R * 2, TIRE); vb.box(s * (W / 2 - 0.3), 0.7, z, 0.1, 0.9, 0.9, CHROME); }
    vb.box(0, 1.2, 0, W - 0.8, 0.4, L - 0.6, BLACK);
    vb.box(0, 1.6, 0, W - 0.5, 1.0, L, P); vb.box(0, 2.6, 0.5, W - 0.8, 0.8, 2.0, GLASS); vb.box(0, 3.4, 0.5, W - 0.6, 0.1, 2.2, P);
    vb.box(0, 2.0, -L / 2 - 0.05, W - 0.6, 0.35, 0.1, LIGHT);
    return { l: L, w: W + 1.0, h: 3.5 };
  },
  char: (vb, P) => {                                                       // « Char Pachyderme » (joueur) — aussi utilisé par l'armée
    const W = 3.4, L = 6.6;
    for (const s of [-1, 1]) { vb.box(s * 1.35, 0, 0, 0.8, 1.0, L, BLACK); vb.box(s * 1.35, 1.0, 0, 0.9, 0.12, L - 0.4, shade(P, 0.7)); }
    vb.box(0, 0.4, 0, 2.4, 0.9, L - 0.4, P); vb.box(0, 1.3, 0.3, 2.6, 0.5, 2.6, shade(P, 1.15));
    vb.box(0, 1.8, 0.3, 1.9, 0.6, 2.0, P); vb.box(0, 2.1, -2.2, 0.42, 0.42, 3.4, BLACK); vb.box(0, 2.4, 0.9, 0.5, 0.4, 0.5, shade(P, 0.7));
    return { l: L, w: W, h: 2.5 };
  },
  ovni: (vb, P) => {
    vb.box(0, 0.5, 0, 3.8, 0.35, 3.8, shade(P, 0.8)); vb.box(0, 0.85, 0, 3.0, 0.3, 3.0, P); vb.box(0, 1.15, 0, 1.6, 0.5, 1.6, 0x9be8ff);
    vb.box(0, 0.2, 0, 1.4, 0.3, 1.4, CHROME); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; vb.box(Math.sin(a) * 1.6, 0.2, Math.cos(a) * 1.6, 0.4, 0.3, 0.4, YELLOW); }
    return { l: 3.8, w: 3.8, h: 1.7 };
  },
  canard: (vb, P) => {
    vb.box(0, 0.3, 0.2, 1.9, 1.0, 3.2, P); wheels(vb, 1.9, 0.3, -0.9, 1.1, 0.36);
    vb.box(0, 1.3, -1.0, 1.1, 1.1, 1.1, P); vb.box(0, 1.65, -1.65, 0.8, 0.3, 0.4, ORANGE); for (const s of [-1, 1]) vb.box(s * 0.3, 1.9, -1.55, 0.14, 0.14, 0.08, BLACK);
    vb.box(0, 1.3, 1.9, 0.5, 0.7, 0.4, P); return { l: 3.8, w: 1.9, h: 2.4 };
  },
  caddie: (vb, P) => {
    wheels(vb, 1.1, 0.16, -0.7, 0.7, 0.14);
    vb.box(0, 0.4, 0, 1.0, 0.1, 1.6, CHROME); for (const s of [-1, 1]) vb.box(s * 0.5, 0.4, 0, 0.06, 0.8, 1.6, CHROME);
    vb.box(0, 0.4, -0.78, 1.0, 0.8, 0.06, CHROME); vb.box(0, 0.9, 0.8, 1.1, 0.08, 0.1, P); vb.box(0, 0.5, 0, 0.8, 0.12, 1.2, P);
    return { l: 1.8, w: 1.1, h: 1.0 };
  },
  // ---- forces de l'ordre ----
  patrol: (vb, P) => { const r = car(vb, P, { L: 4.4, W: 1.85, cl: 2.2, cz: 0.35, extra: (v, p, y, z) => { v.box(0, 0.66, 0, 1.87, 0.16, 4.0, 0x1d3f8a); bar(v, y, z - 0.2); } }); r.lamps = [-0.45, 0.45]; r.lampY = r.h + 0.12; r.lampZ = 0.15; return r; },
  intercepteur: (vb, P) => { const r = car(vb, P, { L: 4.4, W: 1.95, bh: 0.58, ch: 0.5, cl: 1.7, cz: 0.5, y0: 0.26, r: 0.38, extra: (v, p, y, z) => { v.box(0, y - 0.55, 0, 0.5, 0.04, 4.2, 0xe24b4b); bar(v, y, z - 0.1); v.box(0, y - 0.3, 2.1, 1.9, 0.1, 0.4, BLACK); } }); r.lamps = [-0.45, 0.45]; r.lampY = r.h + 0.12; r.lampZ = 0.4; return r; },
  fourgon_gign: (vb, P) => {
    const W = 2.1, L = 5.2;
    wheels(vb, W, 0.42, -1.6, 1.7);
    vb.box(0, 0.35, 0, W, 1.7, L, P); vb.box(0, 1.15, -L / 2 + 0.6, W - 0.2, 0.7, 1.1, GLASS);
    vb.box(0, 2.05, 0.5, W - 0.1, 0.1, L - 1.4, 0x2d3138); for (const s of [-1, 1]) vb.box(s * (W / 2 + 0.01), 1.0, 0.7, 0.04, 0.34, 3.0, WHITE);
    vb.box(0, 0.35, -L / 2 - 0.04, W - 0.1, 0.3, 0.14, BLACK); lights(vb, W, L, 0.65);
    bar(vb, 2.15, -1.6);
    return { l: L, w: W, h: 2.15, lamps: [-0.5, 0.5], lampY: 2.28, lampZ: -1.6 };
  },
  blinde: (vb, P) => {
    const W = 2.9, L = 6.6;
    for (const s of [-1, 1]) for (const z of [-2.2, 0, 2.2]) vb.box(s * (W / 2 - 0.2), 0, z, 0.5, 1.2, 1.2, TIRE);
    vb.box(0, 0.5, 0, W - 0.3, 1.5, L, P); vb.box(0, 1.2, -L / 2 + 0.7, W - 0.9, 0.5, 1.0, GLASS);
    vb.box(0, 2.0, 0.6, 2.0, 0.55, 3.0, shade(P, 0.8)); vb.box(0, 2.2, -1.6, 0.26, 0.26, 2.0, BLACK);
    vb.box(0, 2.55, 0.4, 0.8, 0.2, 0.8, CHROME); lights(vb, W - 0.3, L, 0.9);
    return { l: L, w: W, h: 2.7, lamps: [-0.6, 0.6], lampY: 2.7, lampZ: -2.6 };
  },
  camion_armee: (vb, P) => {
    const W = 2.5, L = 7.4;
    wheels(vb, W, 0.55, -2.4, 1.2, 0.5); wheels(vb, W, 0.55, 2.5, 2.5, 0.5);
    vb.box(0, 0.5, 0, W - 0.3, 0.5, L, BLACK); vb.box(0, 0.9, -2.5, W, 1.3, 2.2, P); vb.box(0, 1.5, -3.0, W - 0.3, 0.6, 1.0, GLASS);
    vb.box(0, 0.9, 1.5, W, 0.2, 4.4, shade(P, 0.7)); vb.box(0, 1.1, 1.5, W - 0.2, 1.8, 4.2, 0xa59a6d);
    vb.box(0, 2.95, 1.5, W - 0.3, 0.1, 4.3, 0x8a8058);
    return { l: L, w: W, h: 3.0 };
  },
  helico: (vb, P) => {
    vb.box(0, 0.8, 0, 1.9, 1.5, 3.0, P); vb.box(0, 1.0, -1.6, 1.5, 0.9, 0.7, GLASS);
    vb.box(0, 1.2, 3.0, 0.5, 0.6, 3.6, P); vb.box(0, 1.6, 4.6, 0.12, 1.1, 0.7, shade(P, 0.7));
    for (const s of [-1, 1]) { vb.box(s * 0.9, 0.15, 0, 0.14, 0.14, 3.4, BLACK); vb.box(s * 0.8, 0.15, -1, 0.1, 0.7, 0.12, BLACK); vb.box(s * 0.8, 0.15, 1, 0.1, 0.7, 0.12, BLACK); }
    vb.box(0, 2.3, 0, 0.35, 0.5, 0.35, BLACK);
    const rot = new VB(); rot.box(0, 0, 0, 9.0, 0.06, 0.35, BLACK); rot.box(0, 0, 0, 0.35, 0.06, 9.0, BLACK);
    return { l: 8, w: 2.0, h: 2.8, rotor: rot.geometry(), rotorY: 2.8, lamps: [-0.5, 0.5], lampY: 2.0, lampZ: 0.2, fly: 14 };
  },
};

const cache = new Map();
/** Dimensions, géométrie et accroches d'un modèle ; `paint` = couleur de carrosserie (hex d'écran). */
export function buildModel(id, paint = 0xc0c0c0) {
  const k = id + ':' + paint;
  let m = cache.get(k);
  if (m) return m;
  const vb = new VB();
  const f = M[id] || M.berline;
  const info = f(vb, paint) || { l: 4, w: 2, h: 1.5 };
  m = { id, paint, geo: vb.geometry(), ...info };
  m.geo.userData.shared = true;
  cache.set(k, m);
  return m;
}
export const MODEL_IDS = Object.keys(M);
