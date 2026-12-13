// Groupe de modules (world.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { BIOME_FR, HWY_HALF, S, SEA, heightAt as wHeight, nearestRoad, roadX as wRoadX, settlementNear, settlementWeight, biomeWeights, dominant, BW as WB } from '../../../common/world/index.js';

// ======== world/world.js ========
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const normAngle = a => { a %= 6.283185307179586; if (a > Math.PI) a -= 6.283185307179586; if (a < -Math.PI) a += 6.283185307179586; return a; };
// cycle du jour (le ciel de la v17)
export const DAY_PLAN = { dawn: 100, day: 300, dusk: 240, night: 360 };
export const DAY = DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk + DAY_PLAN.night;
export const SKY_START = 150;

export const CH = 128;                                     // taille d'une cellule du monde commun (m)
export const WATER = SEA;
export const ROAD_SP = S;                                  // pas du quadrillage des routes
export const ROAD_HALF = HWY_HALF;
export const BW = WB;                                      // poids de biomes du monde commun (mêmes numéros : 0 Toundra … 9 Bouleaux)

// ---- biomes : le monde commun nomme ses biomes, Goofy les numérote (0 Toundra … 9 Bouleaux) ----
export const BIOME_NAMES = ['Toundra', 'Taïga', 'Plaines', 'Forêt', 'Jungle', 'Savane', 'Désert', 'Badlands', 'Marais', 'Forêt de bouleaux'];
let lastBiome = 2;
export function biomeAt(x, z) { biomeWeights(x, z); lastBiome = dominant(); return lastBiome; }   // le CLIMAT décide (comme dans Goofy) : un sommet enneigé de forêt reste « Forêt »
export const dominantBiome = () => lastBiome;
const ROULETTE = [0.08, 0.22, 0.42, 0.58, 0.64, 0.72, 0.82, 0.88, 0.92, 1];
export function rouletteBiome(r) { for (let i = 0; i < ROULETTE.length; i++) if (r < ROULETTE[i]) return i; return 2; }

// ---- relief et routes ----
export const heightAt = wHeight;
export const surfaceAt = (x, z) => host.world && host.world.terrainAt ? host.world.terrainAt(x, z) : wHeight(x, z);   // sol DESSINÉ (maillage), comme la voiture ; sous WATER : c'est de l'eau
export function roadOffset(x, z) { return nearestRoad(x, z).d; }                         // distance à la route la plus proche (≥ 0)
export const roadX = (z, k) => wRoadX(k, z);                                                // abscisse de la route verticale k à la profondeur z (ancien ordre des arguments)
export const wig = (z, k) => wRoadX(k, z) - k * S;
export const roadWd = (z, k) => (wRoadX(k, z + 1) - wRoadX(k, z - 1)) / 2;                  // pente de la route (dx/dz)
export const hwyK = x => 2 * Math.round(x / (2 * S));                                       // index de la grande route (paire) la plus proche : le trafic et la police y circulent
export function spawnPoint() {                                                              // départ : sur la grande route centrale, au sec, hors village
  for (let z = -140; z > -3500; z -= 70) { const x = wRoadX(0, z); if (wHeight(x, z) > SEA + 4 && !settlementNear(x, z)) return { x: x + 2.4, z, yaw: 0 }; }
  return { x: 2.4, z: -140, yaw: 0 };
}

// ---- obstacles : arbres, rochers, bâtiments (colliders du monde commun) ----
const wp = (x, z, y, r) => host.world.push(x, z, y === undefined ? 0 : y, r);
export const solidBlockedAt = (x, z, r) => wp(x, z, 0.6, r).hit;
export function solidPushObj(o, r) { const p = wp(o.x, o.z, o.y === undefined ? 0.6 : o.y, r); if (!p.hit) return null; o.x = p.x; o.z = p.z; return { x: p.nx, z: p.nz }; }
export const inTown = (x, z) => { const s = settlementNear(x, z); return !!s && settlementWeight(x, z, s) > 0.35; };

// ---- « la ville » vue par le jeu : plus de circulation ni de passants de la v17 ; les murs et les masques viennent du monde commun ----
const mask = (x, z) => { const s = settlementNear(x, z); return s ? settlementWeight(x, z, s) : 0; };
GS.CITY = {
  mask, inside: () => mask(GS.P.x, GS.P.z) > 0.5, locksMode: () => false,
  blocked: (x, z, r) => solidBlockedAt(x, z, r),
  push: (o, r) => (solidPushObj(o, r) ? 1 : 0),
  blast: () => {}, cars: [], step: () => {}, pedKills: () => (GS.pedKills || 0),
};
GS.updateWindows = () => {};
GS.solidBlocked = solidBlockedAt;
GS.world = null;
