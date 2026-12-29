// Relief, climat et biomes de GOOFY (port exact de games/goofy/world/00-core.js, v17) : c'est la carte la plus belle, donc la source du monde commun.
// Fonctions pures de (x, z) en mètres. La carte de Goofy a son niveau d'eau à -13 m ; ici tout est remonté de 13 m pour que l'eau soit à 0 (SEA = 0).
// Graine 0 = la carte de Goofy, identique mètre pour mètre ; une autre graine décale le bruit (une seule carte par page).
import { SEED } from './noise.js';

export const LIFT = 13;                                   // niveau d'eau de Goofy (-13) ramené à 0
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mixv = (a, b, t) => a + (b - a) * t;

/** Hachage entier de Goofy (h2). */
export function gh2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ SEED;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** Bruit de valeur de Goofy (vn). */
export function vn(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = gh2(ix, iz), b = gh2(ix + 1, iz), c = gh2(ix, iz + 1), d = gh2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function gfbm(x, z) {
  return (0.5 * vn(x, z) + 0.25 * vn(x * 2.03 + 11, z * 2.03 + 7) + 0.125 * vn(x * 4.1 + 3, z * 4.1 + 19) + 0.0625 * vn(x * 8.3 + 23, z * 8.3 + 5)) / 0.9375;
}
/** Générateur de Goofy (mulberry32) : même suite de tirages que dans Goofy. */
export function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ----- biomes (température × humidité), poids mélangés dans BW -----
export const B_TUNDRA = 0, B_TAIGA = 1, B_PLAINS = 2, B_FOREST = 3, B_JUNGLE = 4, B_SAVANNA = 5, B_DESERT = 6, B_BADLANDS = 7, B_SWAMP = 8, B_BIRCH = 9;
export const BW = new Float32Array(10);
/** Remplit BW (10 poids, somme ≈ 1) pour (x, z). */
export function biomeWeights(x, z) {
  const T = 0.65 * vn(x * 0.0006 + 300, z * 0.0006 + 120) + 0.35 * vn(x * 0.0013 + 50, z * 0.0013 + 70);
  const M = 0.65 * vn(x * 0.0006 + 900, z * 0.0006 + 40) + 0.35 * vn(x * 0.0013 + 400, z * 0.0013 + 20);
  const cold = 1 - ss(0.29, 0.45, T), hot = ss(0.55, 0.71, T), tmp = 1 - cold - hot;
  const dry = 1 - ss(0.33, 0.49, M), wet = ss(0.51, 0.67, M), mid = 1 - dry - wet;
  BW[B_TUNDRA] = cold * dry; BW[B_TAIGA] = cold * (1 - dry);
  BW[B_PLAINS] = tmp * (dry + mid * 0.35); BW[B_FOREST] = tmp * (mid * 0.65 + wet);
  BW[B_JUNGLE] = hot * wet; BW[B_SAVANNA] = hot * mid;
  const wd = hot * dry, bm = ss(0.5, 0.75, vn(x * 0.0009 + 40, z * 0.0009 + 80));
  BW[B_BADLANDS] = wd * bm; BW[B_DESERT] = wd * (1 - bm);
  const swN = ss(0.77, 0.85, vn(x * 0.0011 + 500, z * 0.0011 + 300)), bN = ss(0.72, 0.8, vn(x * 0.001 + 700, z * 0.001 + 900));
  BW[B_SWAMP] = 0; BW[B_BIRCH] = 0;
  const pf0 = BW[B_PLAINS] + BW[B_FOREST];
  if (swN > 0 && pf0 > 0.0001) { const sw = pf0 * swN, f = 1 - sw / pf0; BW[B_SWAMP] = sw; BW[B_PLAINS] *= f; BW[B_FOREST] *= f; }
  const pf = BW[B_PLAINS] + BW[B_FOREST];
  if (bN > 0 && pf > 0.0001) { const ch = pf * bN, f = 1 - ch / pf; BW[B_BIRCH] = ch; BW[B_PLAINS] *= f; BW[B_FOREST] *= f; }
  return BW;
}
export function dominant() { let b = 0; for (let i = 1; i < 10; i++) if (BW[i] > BW[b]) b = i; return b; }
/** Tirage d'un biome selon les poids BW (u dans [0,1)). */
export function roulette(u) { let acc = 0; for (let i = 0; i < 10; i++) { acc += BW[i]; if (u < acc) return i; } return dominant(); }

// ----- relief naturel (sans routes ni villes) -----
/** Hauteur du relief de Goofy sans le couloir d'autoroute, remontée de LIFT. */
export function reliefHeight(x, z) {
  const n = gfbm(x * 0.0035, z * 0.0035), m = vn(x * 0.0007 + 100, z * 0.0007 + 50);
  let t = (n - 0.5) * 80;
  const rise = mountainRise(x, z);
  t += rise;                                                                // montagnes
  biomeWeights(x, z);
  // pas de marais creusé dans un massif : la route (qui monte avec la montagne) se retrouvait sur un mur de remblai de 180 m
  const wd = BW[B_DESERT], wb = BW[B_BADLANDS], wsw = BW[B_SWAMP] * (1 - ss(2, 30, rise));
  if (wsw > 0.001) t += ((0.6 - LIFT + (vn(x * 0.018 + 31, z * 0.018 + 77) - 0.5) * 10 + (vn(x * 0.06, z * 0.06) - 0.5) * 1.2) - t) * wsw * 0.9;   // marais : plat, bas, avec des mares (le relief passe sous le niveau de l'eau)
  if (wd > 0.001) t += ((vn(x * 0.012 + 5, z * 0.012 + 9) - 0.5) * 16 + (vn(x * 0.03, z * 0.03) - 0.5) * 3) * wd;   // dunes
  if (wb > 0.001) { const s = t / 7, f = Math.floor(s), fr = s - f; t += ((f + ss(0.3, 0.7, fr)) * 7 - t) * wb * 0.85; }   // mesas en terrasses
  return t + LIFT;
}
/** Hauteur que les montagnes ajoutent au relief (très douce : les routes la suivent et traversent donc les massifs au lieu de s'arrêter). */
export function mountainRise(x, z) { return Math.pow(Math.max(0, vn(x * 0.0007 + 100, z * 0.0007 + 50) - 0.5) * 2, 1.5) * 300; }
/** Relief doux sans montagnes, lacs compris : sert de base aux routes. */
export function baseHeight(x, z) { return (gfbm(x * 0.0035, z * 0.0035) - 0.5) * 80 + LIFT; }
/** Masse montagneuse 0..1 (là où les routes s'effacent). */
export function mountainMass(x, z) { return ss(0.47, 0.56, vn(x * 0.0007 + 100, z * 0.0007 + 50)); }
