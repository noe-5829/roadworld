// Éléments de décor destructibles (arbres, lampadaires, clôtures, caisses d'argent, bidons explosifs…).
// Chaque type = une géométrie partagée (couleurs de sommets) ; dans une cellule, un InstancedMesh par type.
// r = rayon de collision · top = hauteur · tough = résistance (part de vitesse perdue en le brisant) · solid = indestructible.
import { VB } from '../gfx/voxel.js';
import { TILE } from './layout.js';
const NS = 3.2;                                           // échelle des modèles « nature » (1 unité Kenney ≈ 3,2 m)

const G = 0x61b15b, G2 = 0x4ca983, DG = 0x3f8a4a, BR = 0x7a4a2a, GREY = 0x9aa5a0, DK = 0x2e3640, RED = 0xe26858, YEL = 0xfad24c, WH = 0xf4f2e9, OR = 0xf08a2b;
export const PROPS = {
  tree:    { models: ['nature/tree_default', 'nature/tree_oak', 'nature/tree_detailed', 'nature/tree_fat', 'nature/tree_simple'], sc: NS, r: 0.8, top: 5.0, tough: 0.09, debris: [G, DG, BR] },
  pine:    { models: ['nature/tree_pineTallA', 'nature/tree_pineTallB', 'nature/tree_pineRoundA', 'nature/tree_pineRoundB'], sc: NS * 1.1, r: 0.7, top: 5.4, tough: 0.09, debris: [DG, 0x2d6a45, WH] },
  palm:    { models: ['nature/tree_palm', 'nature/tree_palmTall', 'nature/tree_palmBend'], sc: NS, r: 0.5, top: 4.8, tough: 0.05, debris: [G2, 0xb98a4e] },
  cactus:  { models: ['nature/cactus_tall', 'nature/cactus_short'], sc: NS * 0.95, r: 0.5, top: 2.4, tough: 0.04, debris: [G2, DG] },
  lamp:    { models: ['roads/light-square'], sc: TILE, r: 0.35, top: 6.2, tough: 0.06, debris: [GREY, YEL], spark: true },
  fence:   { models: ['nature/fence_simple'], sc: NS, r: 1.3, top: 1.2, tough: 0.02, debris: [WH, GREY, BR] },
  cone:    { models: ['roads/construction-cone'], sc: TILE * 1.5, r: 0.5, top: 1.3, tough: 0.01, debris: [OR, WH] },
  bin:     { models: ['roads/dumpster'], sc: TILE * 0.5, r: 1.0, top: 1.2, tough: 0.04, debris: [G2, GREY] },
  hydrant: { r: 0.3, top: 0.8, tough: 0.03, debris: [RED, GREY], make: (v) => { v.box(0, 0, 0, 0.4, 0.7, 0.4, RED); v.box(0, 0.7, 0, 0.5, 0.12, 0.5, RED); v.box(0, 0.4, 0, 0.7, 0.16, 0.2, RED); } },
  bench:   { r: 0.85, top: 1.0, tough: 0.03, debris: [BR, DK], make: (v) => { v.box(0, 0.4, 0, 1.6, 0.1, 0.5, BR); v.box(0, 0.7, 0.22, 1.6, 0.4, 0.08, BR); for (const x of [-0.7, 0.7]) v.box(x, 0, 0, 0.1, 0.4, 0.45, DK); } },
  crate:   { r: 0.6, top: 1.1, tough: 0.03, reward: 110, debris: [YEL, 0xc29c68, 0x65d69a], make: (v) => { v.box(0, 0, 0, 1.1, 1.1, 1.1, 0xc29c68); v.box(0, 1.1, 0, 1.14, 0.06, 1.14, 0x65d69a); for (const s of [-1, 1]) v.box(s * 0.56, 0.1, 0, 0.06, 0.9, 1.14, YEL); } },
  barrel:  { r: 0.5, top: 1.1, tough: 0.02, explosive: 1, debris: [RED, DK, OR], make: (v) => { v.box(0, 0, 0, 0.85, 1.1, 0.85, RED); v.box(0, 0.4, 0, 0.9, 0.12, 0.9, DK); v.box(0, 0.8, 0, 0.9, 0.1, 0.9, DK); v.box(0, 1.1, 0, 0.5, 0.06, 0.5, YEL); } },
  pump:    { r: 0.65, top: 1.8, tough: 0.04, explosive: 2.2, debris: [RED, WH, DK], make: (v) => { v.box(0, 0, 0, 0.9, 1.7, 0.6, RED); v.box(0, 1.0, 0.31, 0.6, 0.4, 0.04, 0x9be8ff); v.box(0, 1.7, 0, 1.0, 0.16, 0.7, WH); v.box(0.55, 0.7, 0, 0.1, 0.6, 0.12, DK); } },
  hay:     { r: 1.0, top: 1.5, tough: 0.05, debris: [YEL, 0xc29c68], make: (v) => { v.box(0, 0, 0, 1.9, 1.5, 1.9, 0xe0b94a); v.box(0, 0.5, 0, 1.96, 0.1, 1.96, 0xb98a4e); v.box(0, 1.0, 0, 1.96, 0.1, 1.96, 0xb98a4e); } },
  snowman: { r: 0.5, top: 1.9, tough: 0.03, debris: [WH, OR], make: (v) => { v.box(0, 0, 0, 1.1, 0.8, 1.1, WH); v.box(0, 0.8, 0, 0.8, 0.7, 0.8, WH); v.box(0, 1.5, 0, 0.55, 0.5, 0.55, WH); v.box(0, 1.65, -0.3, 0.14, 0.14, 0.3, OR); v.box(0, 2.0, 0, 0.6, 0.24, 0.6, DK); } },
  mailbox: { r: 0.25, top: 1.2, tough: 0.01, debris: [0x4a6cf0, GREY], make: (v) => { v.box(0, 0, 0, 0.12, 1.0, 0.12, DK); v.box(0, 1.0, 0, 0.4, 0.28, 0.5, 0x4a6cf0); } },
  sign:    { r: 0.25, top: 3.2, tough: 0.04, debris: [0x4a6cf0, GREY, WH], make: (v) => { v.box(0, 0, 0, 0.14, 2.6, 0.14, DK); v.box(0, 2.0, 0, 1.0, 1.0, 0.1, 0x4a6cf0); v.box(0, 2.3, 0.06, 0.6, 0.3, 0.04, WH); } },
  bush:    { models: ['nature/plant_bush', 'nature/plant_bushLarge'], sc: NS, r: 0.8, top: 1.2, tough: 0.04, debris: [G, DG] },
  rock:    { models: ['nature/rock_largeA', 'nature/rock_largeB'], sc: NS, r: 1.5, top: 0.9, solid: true, debris: [GREY] },
  boulder: { models: ['nature/rock_tallA', 'nature/rock_tallB'], sc: NS * 1.3, r: 2.0, top: 4.0, solid: true, debris: [GREY] },
};
const geos = new Map();
/** Géométrie des décors faits en code (clé 'vb:type'). Les décors GLB passent par world/assets.js. */
export function propGeo(type) {
  let g = geos.get(type);
  if (!g) { const v = new VB(); PROPS[type].make(v); g = v.geometry(); g.userData.shared = true; geos.set(type, g); }
  return g;
}
