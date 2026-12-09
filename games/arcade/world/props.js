// Éléments de décor destructibles (arbres, lampadaires, clôtures, caisses d'argent, bidons explosifs…).
// Chaque type = une géométrie partagée (couleurs de sommets) ; dans une cellule, un InstancedMesh par type.
// r = rayon de collision · top = hauteur · tough = résistance (part de vitesse perdue en le brisant) · solid = indestructible.
import { VB } from '../gfx/voxel.js';

const G = 0x61b15b, G2 = 0x4ca983, DG = 0x3f8a4a, BR = 0x7a4a2a, GREY = 0x9aa5a0, DK = 0x2e3640, RED = 0xe26858, YEL = 0xfad24c, WH = 0xf4f2e9, OR = 0xf08a2b;
export const PROPS = {
  tree:    { r: 0.65, top: 4.0, tough: 0.09, debris: [G, DG, BR], make: (v) => { v.box(0, 0, 0, 0.5, 1.5, 0.5, BR); v.box(0, 1.4, 0, 2.3, 1.6, 2.3, G); v.box(0, 2.9, 0, 1.5, 1.2, 1.5, DG); } },
  pine:    { r: 0.6, top: 5.4, tough: 0.09, debris: [DG, 0x2d6a45, WH], make: (v) => { v.box(0, 0, 0, 0.4, 1.0, 0.4, BR); v.box(0, 0.9, 0, 2.2, 1.2, 2.2, 0x2d6a45); v.box(0, 2.0, 0, 1.6, 1.2, 1.6, DG); v.box(0, 3.1, 0, 1.0, 1.2, 1.0, 0x2d6a45); v.box(0, 4.2, 0, 0.5, 1.0, 0.5, WH); v.box(0, 3.95, 0, 1.1, 0.14, 1.1, WH); } },
  palm:    { r: 0.4, top: 4.2, tough: 0.05, debris: [G2, 0xb98a4e], make: (v) => { v.box(0, 0, 0, 0.36, 3.2, 0.36, 0xb98a4e); v.box(0, 3.1, 0, 2.8, 0.18, 0.5, G2); v.box(0, 3.15, 0, 0.5, 0.18, 2.8, G2); v.box(0, 3.3, 0, 0.7, 0.4, 0.7, 0x7a5a30); } },
  cactus:  { r: 0.45, top: 2.6, tough: 0.04, debris: [G2, DG], make: (v) => { v.box(0, 0, 0, 0.7, 2.4, 0.7, G2); v.box(-0.6, 1.0, 0, 0.5, 0.4, 0.4, G2); v.box(-0.8, 1.0, 0, 0.3, 1.0, 0.4, G2); v.box(0.6, 1.3, 0, 0.5, 0.4, 0.4, G2); v.box(0.78, 1.3, 0, 0.3, 0.8, 0.4, G2); } },
  lamp:    { r: 0.3, top: 4.6, tough: 0.06, debris: [GREY, YEL], spark: true, make: (v) => { v.box(0, 0, 0, 0.2, 4.4, 0.2, DK); v.box(0.35, 4.3, 0, 1.0, 0.18, 0.3, DK); v.box(0.7, 4.14, 0, 0.4, 0.14, 0.3, YEL); } },
  fence:   { r: 0.95, top: 1.1, tough: 0.02, debris: [WH, GREY], make: (v) => { v.box(0, 0.15, 0, 3.0, 0.2, 0.14, WH); v.box(0, 0.65, 0, 3.0, 0.2, 0.14, WH); for (const x of [-1.4, 0, 1.4]) v.box(x, 0, 0, 0.18, 1.1, 0.18, WH); } },
  cone:    { r: 0.3, top: 0.7, tough: 0.01, debris: [OR, WH], make: (v) => { v.box(0, 0, 0, 0.6, 0.1, 0.6, DK); v.box(0, 0.1, 0, 0.4, 0.3, 0.4, OR); v.box(0, 0.4, 0, 0.22, 0.28, 0.22, OR); v.box(0, 0.3, 0, 0.42, 0.08, 0.42, WH); } },
  bin:     { r: 0.4, top: 1.0, tough: 0.02, debris: [G2, GREY], make: (v) => { v.box(0, 0, 0, 0.7, 0.95, 0.7, G2); v.box(0, 0.95, 0, 0.8, 0.12, 0.8, DK); } },
  hydrant: { r: 0.3, top: 0.8, tough: 0.03, debris: [RED, GREY], make: (v) => { v.box(0, 0, 0, 0.4, 0.7, 0.4, RED); v.box(0, 0.7, 0, 0.5, 0.12, 0.5, RED); v.box(0, 0.4, 0, 0.7, 0.16, 0.2, RED); } },
  bench:   { r: 0.85, top: 1.0, tough: 0.03, debris: [BR, DK], make: (v) => { v.box(0, 0.4, 0, 1.6, 0.1, 0.5, BR); v.box(0, 0.7, 0.22, 1.6, 0.4, 0.08, BR); for (const x of [-0.7, 0.7]) v.box(x, 0, 0, 0.1, 0.4, 0.45, DK); } },
  crate:   { r: 0.6, top: 1.1, tough: 0.03, reward: 110, debris: [YEL, 0xc29c68, 0x65d69a], make: (v) => { v.box(0, 0, 0, 1.1, 1.1, 1.1, 0xc29c68); v.box(0, 1.1, 0, 1.14, 0.06, 1.14, 0x65d69a); for (const s of [-1, 1]) v.box(s * 0.56, 0.1, 0, 0.06, 0.9, 1.14, YEL); } },
  barrel:  { r: 0.5, top: 1.1, tough: 0.02, explosive: 1, debris: [RED, DK, OR], make: (v) => { v.box(0, 0, 0, 0.85, 1.1, 0.85, RED); v.box(0, 0.4, 0, 0.9, 0.12, 0.9, DK); v.box(0, 0.8, 0, 0.9, 0.1, 0.9, DK); v.box(0, 1.1, 0, 0.5, 0.06, 0.5, YEL); } },
  pump:    { r: 0.65, top: 1.8, tough: 0.04, explosive: 2.2, debris: [RED, WH, DK], make: (v) => { v.box(0, 0, 0, 0.9, 1.7, 0.6, RED); v.box(0, 1.0, 0.31, 0.6, 0.4, 0.04, 0x9be8ff); v.box(0, 1.7, 0, 1.0, 0.16, 0.7, WH); v.box(0.55, 0.7, 0, 0.1, 0.6, 0.12, DK); } },
  hay:     { r: 1.0, top: 1.5, tough: 0.05, debris: [YEL, 0xc29c68], make: (v) => { v.box(0, 0, 0, 1.9, 1.5, 1.9, 0xe0b94a); v.box(0, 0.5, 0, 1.96, 0.1, 1.96, 0xb98a4e); v.box(0, 1.0, 0, 1.96, 0.1, 1.96, 0xb98a4e); } },
  snowman: { r: 0.5, top: 1.9, tough: 0.03, debris: [WH, OR], make: (v) => { v.box(0, 0, 0, 1.1, 0.8, 1.1, WH); v.box(0, 0.8, 0, 0.8, 0.7, 0.8, WH); v.box(0, 1.5, 0, 0.55, 0.5, 0.55, WH); v.box(0, 1.65, -0.3, 0.14, 0.14, 0.3, OR); v.box(0, 2.0, 0, 0.6, 0.24, 0.6, DK); } },
  mailbox: { r: 0.25, top: 1.2, tough: 0.01, debris: [0x4a6cf0, GREY], make: (v) => { v.box(0, 0, 0, 0.12, 1.0, 0.12, DK); v.box(0, 1.0, 0, 0.4, 0.28, 0.5, 0x4a6cf0); } },
  sign:    { r: 0.25, top: 3.2, tough: 0.04, debris: [0x4a6cf0, GREY, WH], make: (v) => { v.box(0, 0, 0, 0.14, 2.6, 0.14, DK); v.box(0, 2.0, 0, 1.0, 1.0, 0.1, 0x4a6cf0); v.box(0, 2.3, 0.06, 0.6, 0.3, 0.04, WH); } },
  bush:    { r: 0.7, top: 1.2, tough: 0.04, debris: [G, DG], make: (v) => { v.box(0, 0, 0, 1.4, 1.0, 1.4, G); v.box(0, 0.8, 0, 0.9, 0.5, 0.9, DG); } },
  rock:    { r: 1.1, top: 1.6, solid: true, debris: [GREY], make: (v) => { v.box(0, 0, 0, 2.0, 1.2, 1.7, 0x8a8f8c); v.box(0.2, 1.1, 0, 1.2, 0.6, 1.0, 0x9aa09d); } },
  boulder: { r: 2.3, top: 3.4, solid: true, debris: [GREY], make: (v) => { v.box(0, 0, 0, 4.2, 2.2, 3.6, 0x7e756c); v.box(0.3, 2.0, 0, 2.8, 1.4, 2.4, 0x8d8379); } },
};
const geos = new Map();
export function propGeo(type) {
  let g = geos.get(type);
  if (!g) { const v = new VB(); PROPS[type].make(v); g = v.geometry(); g.userData.shared = true; geos.set(type, g); }
  return g;
}
