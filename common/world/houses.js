// Maisons le long des routes, toutes tirées de la bibliothèque de Noé (village-medieval, ferme-batiments) : plus aucune maison codée à la main.
// plaine → maisons, granges, silos, moulin ; forêt/taïga/neige/marais → maisons de village ; désert/savane/jungle/badlands → petits bâtiments de bois et de pierre.
// Elles viennent par petits hameaux (le bruit lent le long de la route), tournées vers la route, et sont solides (colliders).
// Sans les modèles (pas encore chargés), il n'y a pas de maison : les cellules se refont toutes seules à leur arrivée.
import { placeModel } from './models/tree-lod.js';
import { box, lin } from './builder.js';
import { viewpointNear } from './viewpoints.js';
import { heightAt } from './terrain.js';
import { SEA, biomeAt } from './shape.js';
import { hash2 } from './noise.js';
import { roadX, roadZ, isHwy, settlementNear, nearestRoad, flatLand, S, HWY_HALF } from './roads.js';

/** Quelle construction dans ce biome ? a ∈ [0,1[ au hasard ; village = hameau (plus dense, plus de maisons). */
function kindFor(biome, a, village) {
  switch (biome) {
    case 'plains': return village ? (a < 0.62 ? 'house' : a < 0.82 ? 'barn' : null) : (a < 0.3 ? 'house' : a < 0.55 ? 'barn' : null);
    case 'forest': case 'birch': return a < 0.55 ? 'cabin' : a < 0.8 ? 'house' : null;
    case 'taiga': return a < 0.65 ? 'cabinS' : a < 0.8 ? 'house' : null;
    case 'snow': return a < 0.45 ? 'igloo' : a < 0.85 ? 'cabinS' : null;
    case 'desert': return a < 0.9 ? 'adobe' : null;
    case 'savanna': return a < 0.55 ? 'hut' : a < 0.9 ? 'adobe' : null;
    case 'jungle': return a < 0.85 ? 'hutJ' : null;
    case 'badlands': return a < 0.9 ? 'west' : null;
    case 'swamp': return a < 0.6 ? 'stilt' : a < 0.85 ? 'cabin' : null;
    default: return null;
  }
}
const SPACING = 120;
const LIBH = {
  house: ['lib_v_house4', 'lib_v_house3', 'lib_v_house1', 'lib_v_house4'],
  cabin: ['lib_v_house3', 'lib_v_house1'], cabinS: ['lib_v_house3', 'lib_v_house1'],
  barn: ['lib_f_barn', 'lib_f_small', 'lib_f_open', 'lib_f_barn', 'lib_f_silo', 'lib_f_siloh', 'lib_f_mill', 'lib_f_coop'],
  igloo: ['lib_v_house4', 'lib_v_house3'], adobe: ['lib_v_house4', 'lib_v_house3', 'lib_v_house1'], hut: ['lib_v_gazebo', 'lib_v_house4'],
  hutJ: ['lib_v_gazebo'], west: ['lib_f_open', 'lib_f_coop', 'lib_v_house4', 'lib_f_open'], stilt: ['lib_v_house4', 'lib_v_gazebo'],
};
function libTpl(M, kind, h) {
  const list = LIBH[kind];
  if (!M || !M.ready || !list || !list.every((n) => M.has(n))) return null;
  const name = list[Math.floor(h * list.length) % list.length], t = M.get(name);
  return { t, name, hx: t.w / 2, hz: t.d / 2, top: t.h, r: 0 };
}

/** Sol dessiné sous (x, z) monde, pendant la construction de la cellule. */
export const groundAt = (env, x, z) => {
  const lx = x - env.x0, lz = z - env.z0;
  return env.floor && lx >= 0 && lx <= env.cell && lz >= 0 && lz <= env.cell ? env.floor(lx, lz) : heightAt(x, z);
};
const FOOT = lin(0x8a8378);
/**
 * Terrain en pente sous une construction (centre px, pz, demi-côtés hx, hz) : rend la hauteur où la poser (le côté amont n'est pas enterré)
 * et dessine un soubassement de pierre jusqu'au sol côté aval, pour que rien ne flotte.
 */
export function footing(env, px, pz, hx, hz) {
  const c = groundAt(env, px, pz);
  let lo = c, hi = c;
  for (const [a, d] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = groundAt(env, px + a * hx, pz + d * hz); if (g < lo) lo = g; if (g > hi) hi = g; }
  const base = Math.max(c, hi - 0.25);
  if (base - lo > 0.15) box(env.b, px - env.x0, lo - 0.25, pz - env.z0, hx * 1.8, base - lo + 0.27, hz * 1.8, FOOT);
  return base;
}

export function roadsideHouses(env) {
  const { x0, z0, cell } = env;
  const put = (idx, k, vertical) => {
    const village = hash2(idx, Math.floor(k / 5), 801 + (vertical ? 0 : 7)) > 0.6;
    const h = hash2(idx, k, 811 + (vertical ? 0 : 3));
    if (h > (village ? 0.75 : 0.22)) return;
    const t = (k + 0.15 + 0.7 * hash2(idx, k, 812)) * SPACING;
    const side = hash2(idx, k, 813) > 0.5 ? 1 : -1;
    let x, z, tx, tz;
    if (vertical) { x = roadX(idx, t); z = t; const dx = roadX(idx, t + 1) - roadX(idx, t - 1), l = Math.hypot(dx, 2); tx = dx / l; tz = 2 / l; }
    else { z = roadZ(idx, t); x = t; const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz); tx = 2 / l; tz = dz / l; }
    const off = (isHwy(idx) ? HWY_HALF : 3.3) + 16 + 18 * hash2(idx, k, 814), px = x + (-tz) * off * side, pz = z + tx * off * side;
    if (px < x0 + 6 || px >= x0 + cell - 6 || pz < z0 + 6 || pz >= z0 + cell - 6) return;
    if (viewpointNear(px, pz, 30)) return;
    const y = heightAt(px, pz);
    if (y < SEA + 1.6 || flatLand(px, pz) < 0.5) return;
    const biome = biomeAt(px, pz, y), kind = kindFor(biome, hash2(idx, k, 815), village);
    if (!kind) return;
    if (settlementNear(px, pz) || settlementNear(px + 40, pz) || settlementNear(px - 40, pz) || settlementNear(px, pz + 40) || settlementNear(px, pz - 40)) return;
    const n = nearestRoad(px, pz);
    if (n.d < off * 0.7 || n.d > off + 6) return;                                          // pas au bord d'une autre route
    for (const [ex, ez] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) if (Math.abs(heightAt(px + ex, pz + ez) - y) > 2.2) return;   // terrain trop pentu
    const tpl = libTpl(env.M, kind, hash2(idx, k, 816));
    if (!tpl) return;
    const qx = -tz * side, qz = tx * side;                                                  // direction route → maison (la façade regarde donc la route)
    const yaw = Math.round(Math.atan2(-qx, -qz) / (Math.PI / 2)) * (Math.PI / 2);          // 4 orientations : colliders alignés sur les axes (façade vers +z local)
    const ca = Math.round(Math.sin(yaw)), sa = Math.round(Math.cos(yaw));
    const turned = Math.abs(ca) === 1;                                                     // façade tournée d'un quart : largeur et profondeur échangées
    const ground = footing(env, px, pz, turned ? tpl.hz : tpl.hx, turned ? tpl.hx : tpl.hz) + 0.02;
    placeModel(env, tpl.t, px - x0, ground, pz - z0, yaw, 1, null, tpl.name);
    env.excl.push(px, pz, (tpl.r || Math.max(tpl.hx, tpl.hz)) + 5);
    if (tpl.r) env.circles.push(px, pz, tpl.r, ground + tpl.top);
    else { const swap = Math.abs(ca) === 1; env.boxes.push(px, pz, swap ? tpl.hz : tpl.hx, swap ? tpl.hx : tpl.hz, ground + tpl.top); }
  };
  const run = (vertical, idx) => {
    const lo = vertical ? z0 : x0;
    for (let k = Math.floor((lo - 40) / SPACING); k <= Math.ceil((lo + cell + 40) / SPACING); k++) put(idx, k, vertical);
  };
  for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + cell + 60) / S); i++) run(true, i);
  for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + cell + 60) / S); j++) run(false, j);
}
