// Plan du monde : biomes par cellule de 64 m, routes sur une grille de lignes (une ligne tous les 64 m).
// Tout est pur et déterministe (aucun état sauf des caches).
import { hash2, fbm } from './noise.js';

export const CELL = 64, TILE = CELL / 6, ROAD_W = TILE, HW_W = TILE, SIDEWALK = 0, SEED = 1337;   // une cellule = 6 tuiles de route (modèles GLB 1 × 1 unité)
const cacheB = new Map();
const ROAD_P = { city: 0.97, suburb: 0.88, country: 0.5, desert: 0.36, snow: 0.45, port: 0.9, sea: 0 };

/** Biome d'une cellule : city | suburb | country | desert | snow | port | sea. */
export function biomeOf(cx, cz) {
  const k = cx * 100003 + cz;
  let b = cacheB.get(k);
  if (b) return b;
  const r = Math.hypot(cx + 0.5, cz + 0.5);
  const u = fbm(cx * 0.16 + 11, cz * 0.16 - 3, SEED), t = fbm(cx * 0.1 - 50, cz * 0.1 + 20, SEED + 1), w = fbm(cx * 0.12 + 90, cz * 0.12 + 40, SEED + 2);
  let id;
  if (r < 3.6) id = 'city';
  else if (w > 0.7 && r > 6) id = 'sea';
  else if (w > 0.62 && r > 6) id = 'port';
  else if (u > 0.57) id = 'city';
  else if (u > 0.46) id = 'suburb';
  else id = t > 0.6 ? 'desert' : t < 0.38 ? 'snow' : 'country';
  b = { id, u, t, w };
  cacheB.set(k, b);
  return b;
}
export const isHw = (i) => ((i % 8) + 8) % 8 === 0;
export const roadHalf = () => TILE / 2;

/** Segment de route vertical (ligne x = i·64) entre z = j·64 et (j+1)·64 ? */
export function hasV(i, j) {
  if (isHw(i)) return true;
  const a = biomeOf(i - 1, j).id, b = biomeOf(i, j).id;
  if (a === 'sea' || b === 'sea') return false;
  if (Math.hypot(i, j + 0.5) < 4.2) return true;
  return hash2(i, j, 91) < (ROAD_P[a] + ROAD_P[b]) / 2;
}
/** Segment horizontal (ligne z = j·64) entre x = i·64 et (i+1)·64 ? */
export function hasH(i, j) {
  if (isHw(j)) return true;
  const a = biomeOf(i, j - 1).id, b = biomeOf(i, j).id;
  if (a === 'sea' || b === 'sea') return false;
  if (Math.hypot(i + 0.5, j) < 4.2) return true;
  return hash2(i, j, 53) < (ROAD_P[a] + ROAD_P[b]) / 2;
}

/** Route à (x, z) ? Renvoie null ou { axis:'v'|'h', line, half }. Les croisements renvoient l'axe de la route la plus large. */
export function roadAt(x, z) {
  const i = Math.round(x / CELL), j = Math.round(z / CELL);
  const dx = Math.abs(x - i * CELL), dz = Math.abs(z - j * CELL);
  let hit = null;
  if (dx < roadHalf(i) && hasV(i, Math.floor(z / CELL))) hit = { axis: 'v', line: i, half: roadHalf(i) };
  if (dz < roadHalf(j) && hasH(Math.floor(x / CELL), j)) { const h = roadHalf(j); if (!hit || h > hit.half) hit = { axis: 'h', line: j, half: h }; }
  return hit;
}
/** Eau profonde (mer hors ponts) ? */
export function isWater(x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  if (biomeOf(cx, cz).id !== 'sea') return false;
  return !roadAt(x, z);
}
export const GROUND = { city: 0xd9cfb8, suburb: 0x86c46f, country: 0x72b95c, desert: 0xc29c68, snow: 0xf1f5f8, port: 0xa6aeb0, sea: 0x47bfd6 };
export const ROAD_COL = 0x7e6c5e, ROAD_NIGHT = 0x3c4b56;
