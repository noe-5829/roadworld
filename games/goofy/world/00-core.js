// Porté de legacy/src/js/00-core.js (v17). Voir games/goofy/AGENT.md.
import { GS } from '../engine/shared.js';
// ================= constantes, bruit, routes, biomes, relief =================
export const ROAD_SP = 1500;
export const ROAD_HALF = 7.5;
export const CH = 160;
export const SEG = 48;
export const SP = CH / SEG; GS.R = 4;
export const WATER = -13;
// Cycle jour/nuit, en secondes : journée courte, mais la nuit tombe LENTEMENT.
//   dawn  = aube (nuit noire -> plein jour)   day = plein jour
//   dusk  = tombée de la nuit (plein jour -> nuit noire)   night = nuit noire
export const DAY_PLAN = { dawn: 100, day: 300, dusk: 240, night: 360 };
export const DAY = DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk + DAY_PLAN.night;   // 1000 s = 16 min 40
export const SKY_START = 150;                                                        // la partie commence en matinée

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mixv = (a, b, t) => a + (b - a) * t;
export const normAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function h2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vn(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  return (0.5 * vn(x, z) + 0.25 * vn(x * 2.03 + 11, z * 2.03 + 7) +
          0.125 * vn(x * 4.1 + 3, z * 4.1 + 19) + 0.0625 * vn(x * 8.3 + 23, z * 8.3 + 5)) / 0.9375;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ================= routes =================
export function wig(z, k) { return Math.sin(z * 0.003 + k * 1.7) * 100 + Math.sin(z * 0.0011 + k * 3.1) * 250; }
export function roadOffset(x, z) { const k = Math.round(x / ROAD_SP); return x - (k * ROAD_SP + wig(z, k)); }

// ================= biomes (température × humidité) =================
export const B_TUNDRA = 0;
export const B_TAIGA = 1;
export const B_PLAINS = 2;
export const B_FOREST = 3;
export const B_JUNGLE = 4;
export const B_SAVANNA = 5;
export const B_DESERT = 6;
export const B_BADLANDS = 7;
export const B_SWAMP = 8;
export const B_BIRCH = 9;
export const BIOME_NAMES = ['Toundra', 'Taïga', 'Plaines', 'Forêt', 'Jungle', 'Savane', 'Désert', 'Badlands', 'Marais', 'Forêt de bouleaux'];
export const BW = new Float32Array(10);
export function biomeAt(x, z) {
  const T = 0.65 * vn(x * 0.0006 + 300, z * 0.0006 + 120) + 0.35 * vn(x * 0.0013 + 50, z * 0.0013 + 70);
  const M = 0.65 * vn(x * 0.0006 + 900, z * 0.0006 + 40) + 0.35 * vn(x * 0.0013 + 400, z * 0.0013 + 20);
  const cold = 1 - ss(0.33, 0.43, T), hot = ss(0.57, 0.67, T), tmp = 1 - cold - hot;
  const dry = 1 - ss(0.37, 0.47, M), wet = ss(0.53, 0.63, M), mid = 1 - dry - wet;
  BW[B_TUNDRA] = cold * dry;
  BW[B_TAIGA] = cold * (1 - dry);
  BW[B_PLAINS] = tmp * (dry + mid * 0.35);
  BW[B_FOREST] = tmp * (mid * 0.65 + wet);
  BW[B_JUNGLE] = hot * wet;
  BW[B_SAVANNA] = hot * mid;
  const wd = hot * dry;
  const bm = ss(0.55, 0.7, vn(x * 0.0009 + 40, z * 0.0009 + 80));
  BW[B_BADLANDS] = wd * bm;
  BW[B_DESERT] = wd * (1 - bm);
  // Marais et forêt de bouleaux : rares, en plaques nettes (transition courte, intérieur pur). Ils ne se mélangent plus aux autres biomes.
  const swN = ss(0.8, 0.83, vn(x * 0.0011 + 500, z * 0.0011 + 300));
  const bN = ss(0.76, 0.79, vn(x * 0.001 + 700, z * 0.001 + 900));
  BW[B_SWAMP] = 0; BW[B_BIRCH] = 0;
  const pf0 = BW[B_PLAINS] + BW[B_FOREST];
  if (swN > 0 && pf0 > 0.0001) { const sw = pf0 * swN, f = 1 - sw / pf0; BW[B_SWAMP] = sw; BW[B_PLAINS] *= f; BW[B_FOREST] *= f; }
  const pf = BW[B_PLAINS] + BW[B_FOREST];
  if (bN > 0 && pf > 0.0001) { const ch = pf * bN, f = 1 - ch / pf; BW[B_BIRCH] = ch; BW[B_PLAINS] *= f; BW[B_FOREST] *= f; }
}
export function dominantBiome() {
  let b = 0;
  for (let i = 1; i < 10; i++) if (BW[i] > BW[b]) b = i;
  return b;
}

// ================= relief =================
export function heightAt(x, z) {
  const k = Math.round(x / ROAD_SP);
  const d = Math.abs(x - (k * ROAD_SP + wig(z, k)));
  const n = fbm(x * 0.0035, z * 0.0035);
  const m = vn(x * 0.0007 + 100, z * 0.0007 + 50);
  let t = (n - 0.5) * 80;
  t += Math.pow(Math.max(0, m - 0.5) * 2, 1.5) * 300 * ss(40, 500, d);
  biomeAt(x, z);
  const wd = BW[B_DESERT], wb = BW[B_BADLANDS], wsw = BW[B_SWAMP];
  if (wsw > 0.001) t += (3 - t) * wsw * 0.75;
  if (wd > 0.001) t += ((vn(x * 0.012 + 5, z * 0.012 + 9) - 0.5) * 16 + (vn(x * 0.03, z * 0.03) - 0.5) * 3) * wd;
  if (wb > 0.001) {
    const s = t / 7, f = Math.floor(s), fr = s - f;
    t += ((f + ss(0.3, 0.7, fr)) * 7 - t) * wb * 0.85;
  }
  const hr = Math.sin(z * 0.004 + k) * 6 + Math.sin(z * 0.0013 + k * 2) * 12 + 8;
  const w = ss(ROAD_HALF + 3, ROAD_HALF + 100, d) * (1 - GS.CITY.mask(x, z));   // en ville le relief est aplati : profil de l'autoroute
  return hr + (t - hr) * w;
}

// hauteur EXACTE de la surface affichée (même triangulation que le maillage)
export function surfaceAt(x, z) {
  const gx = x / SP, gz = z / SP;
  const i = Math.floor(gx), j = Math.floor(gz);
  const u = gx - i, v = gz - j;
  const hA = heightAt(i * SP, j * SP), hB = heightAt((i + 1) * SP, j * SP), hC = heightAt(i * SP, (j + 1) * SP);
  if (u + v <= 1) return hA + (hB - hA) * u + (hC - hA) * v;
  const hD = heightAt((i + 1) * SP, (j + 1) * SP);
  return hD + (hB - hD) * (1 - v) + (hC - hD) * (1 - u);
}

