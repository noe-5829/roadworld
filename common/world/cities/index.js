// Villes et villages construits avec les modèles GLB (routes Kenney « roads », maisons « buildings », arbres et rochers « nature »).
// Les gabarits sont chargés une seule fois (models/) et recopiés dans la géométrie de la cellule : aucun objet Three de plus.
// Si les modèles ne sont pas disponibles, on retombe sur la ville construite en code (cities/code.js).
import { farModels, placeModel } from '../models/tree-lod.js';
import { S, settlementAt } from '../roads.js';
import { addChimney, makePen, penFits } from '../village-life.js';
import { rng } from '../noise.js';
import { box, lin, blob, template } from '../builder.js';
import { hash2 } from '../noise.js';
import { HOUSES, TILE } from '../models/catalog.js';
import { buildCodeSettlements } from './code.js';
import { goofyCity, picketFence } from './goofy.js';

export const P = 60;                                         // pas des rues d'une ville : 6 tuiles (rue d'une tuile + îlot de 5)
const SLAB = lin(0xb9b7ae), LAWN = lin(0x78b052), PARK = lin(0x6aa84b), SOIL = lin(0x9b8a63);
const Y0 = 0.14;

export function buildSettlements(env) {
  const M = env.M;
  const ready = !!(M && M.ready && M.has('straight') && M.has('crossroad') && M.has('house_a'));
  if (!ready && !env.far) buildCodeSettlements(env);                 // villages de secours en code tant que les modèles ne sont pas là
  const { x0, z0, cell } = env;
  for (let i = Math.floor((x0 - 320) / S); i <= Math.floor((x0 + cell + 320) / S) + 1; i++) {
    for (let j = Math.floor((z0 - 320) / S); j <= Math.floor((z0 + cell + 320) / S) + 1; j++) {
      const s = settlementAt(i, j);
      if (!s || s.x + s.r1 < x0 || s.x - s.r1 > x0 + cell || s.z + s.r1 < z0 || s.z - s.r1 > z0 + cell) continue;
      // la ville de Goofy est en code : elle ne dépend d'aucun modèle, on la dessine dès la première image (et en silhouette au loin)
      if (s.kind === 'city') { try { goofyCity(env, s); } catch (e) { console.error('[ville] ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } } else if (ready) village(env.far ? { ...env, b: env.deco, M: farModels(M) } : env, s);
    }
  }
}

const inCell = (env, x, z) => x >= env.x0 && x < env.x0 + env.cell && z >= env.z0 && z < env.z0 + env.cell;
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

/** Pose un gabarit (coordonnées monde) s'il tombe dans la cellule ; renvoie vrai si posé. */
// Fumée de cheminée : une colonne de boules grises qui grossissent et s'éclaircissent en montant, penchée par le vent (statique : aucun coût d'animation).
let SMOKE = null;
function smoke(env, x, y, z, sc) {
  if (!SMOKE) SMOKE = template((b) => { for (let i = 0; i < 6; i++) blob(b, 0.35 * i * i * 0.35 + 0.15 * i, i * 1.15, 0.05 * i, 0.42 + 0.2 * i, 0.38 + 0.17 * i, 0.42 + 0.2 * i, lin(i < 2 ? 0xc9c9cc : i < 4 ? 0xdcdce0 : 0xeeeef2), i * 3 + 1, 0.22); });
  env.b.add(SMOKE, x - env.x0, y, z - env.z0, 0, sc, sc);
}
function put(env, name, x, y, z, yaw = 0, sc = 1, tint = null) {
  const t = env.M.get(name);
  if (!t || !inCell(env, x, z)) return false;
  if (/^lib_[vf]_|^house/.test(name)) placeModel(env, t, x - env.x0, y, z - env.z0, yaw, sc, tint, name);  // bâtiments et objets : allégés au loin
  else env.b.add(t, x - env.x0, y, z - env.z0, yaw, sc, sc, tint);
  return true;
}
/** Colliders d'un bâtiment (boîte alignée : yaw multiple de π/2). */
function solid(env, name, x, z, yaw, sc, y) {
  const t = env.M.get(name); if (!t) return;
  const turned = Math.abs(Math.sin(yaw)) > 0.5, hw = (turned ? t.d : t.w) * sc / 2, hd = (turned ? t.w : t.d) * sc / 2;
  env.boxes.push(x, z, hw, hd, y + t.h * sc);
}
function tree(env, name, x, y, z, r, sc) {
  const t = env.M.get(name); if (!t) return;
  if (put(env, name, x, y, z, r() * 6.28, sc)) env.circles.push(x, z, 0.5 * sc, y + t.h * sc);
}

function city(env, s) {
  const { boxes } = env, y = s.h, K = 2;
  // rues : une rangée de tuiles tous les P m (l'avenue centrale est la grande route du réseau)
  for (let k = -K; k <= K; k++) {
    if (k === 0) continue;
    for (let m = -K * P / TILE - 3; m <= K * P / TILE + 3; m++) {
      const u = m * TILE, cross = (((u % P) + P) % P) === 0 && Math.abs(u) / P <= K;
      if (Math.abs(u) < TILE * 1.2) continue;                                   // pas sur l'avenue
      put(env, cross ? 'crossroad' : 'straight', s.x + u, y + Y0, s.z + k * P, 0);
      if (!cross) put(env, 'straight', s.x + k * P, y + Y0, s.z + u, Math.PI / 2, 1);       // rue verticale (les croisements sont déjà posés)
    }
  }
  // îlots
  for (let kx = -K; kx < K; kx++) for (let kz = -K; kz < K; kz++) {
    const cx = s.x + (kx + 0.5) * P, cz = s.z + (kz + 0.5) * P;
    if (!inCell(env, cx, cz)) continue;
    const r = rng(s.seed * 31 + (kx + 5) * 97 + (kz + 5) * 13);
    const q = Math.hypot(kx + 0.5, kz + 0.5) / 2.3, w = P - TILE - 2;
    const park = r() < 0.12 && q > 0.25, suburb = !park && (q > 0.62 || (q > 0.45 && r() < 0.3));
    box(env.b, cx - env.x0, y, cz - env.z0, w, 0.28, w, park ? PARK : suburb ? LAWN : SLAB);
    const yy = y + 0.28;
    if (park) {
      for (let n = 0; n < 7; n++) tree(env, pick(r, ['oak', 'oakDark', 'tree', 'treeTall']), cx + (r() - 0.5) * (w - 10), yy, cz + (r() - 0.5) * (w - 10), r, 0.9 + r() * 0.5);
      put(env, 'stoneL', cx, yy, cz, r() * 6, 1.2); env.circles.push(cx, cz, 3, yy + 2);
      put(env, 'planter', cx + 9, yy, cz, 0, 1); put(env, 'planter', cx - 9, yy, cz, 0, 1);
    } else if (suburb) {
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
        const hx = cx + (a - 0.5) * 24, hz = cz + (c - 0.5) * 24, nm = pick(r, HOUSES), yaw = c ? 0 : Math.PI;
        if (put(env, nm, hx, yy, hz, yaw, 1)) solid(env, nm, hx, hz, yaw, 1, yy);
        if (r() < 0.8) tree(env, pick(r, ['gardenTree', 'gardenTreeSmall', 'oak']), hx + (a ? 9 : -9), yy, hz + (r() - 0.5) * 8, r, 0.8);
        put(env, 'fence', hx, yy, hz + (c ? 9 : -9), 0, 1);
      }
    } else {
      const core = q < 0.28 ? 1 : q < 0.5 ? 0.5 : 0;
      if (core === 1) {                                                          // centre : grosses masses (maisons agrandies)
        const nm = pick(r, HOUSES), sc = 2.4 + r() * 0.8, yaw = Math.floor(r() * 4) * Math.PI / 2;
        if (put(env, nm, cx, yy, cz, yaw, sc)) solid(env, nm, cx, cz, yaw, sc, yy);
      } else {
        const sc = core ? 1.7 : 1.35, n = 2;
        for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
          const hx = cx + (a - 0.5) * 25, hz = cz + (c - 0.5) * 25, nm = pick(r, HOUSES), yaw = c ? 0 : Math.PI;
          if (put(env, nm, hx, yy, hz, yaw, sc)) solid(env, nm, hx, hz, yaw, sc, yy);
        }
      }
    }
  }
  // lampadaires et panneaux aux carrefours
  for (let kx = -K; kx <= K; kx++) for (let kz = -K; kz <= K; kz++) {
    const px = s.x + kx * P + 6, pz = s.z + kz * P + 6;
    if (put(env, kx & 1 ? 'lamp' : 'lampDouble', px, y + Y0, pz, Math.PI / 2 * ((kx + kz) & 3), 1)) { env.circles.push(px, pz, 0.3, y + 6); env.lamps.push(px, y + Y0, pz); }
    if (kx && kz && ((kx + kz) & 1)) put(env, 'stopSign', px - 12, y + Y0, pz - 12, 0, 1);
  }
  env.excl.push(s.x, s.z, s.r0 + 30);
}

// un enclos à bêtes à la sortie du village : même choix quelle que soit la cellule qui le construit
function pen(env, s) {
  for (let k = 0; k < 14; k++) {
    const a = hash2(s.seed, k, 611) * 6.2832, rr = 74 + hash2(s.seed, k, 612) * 10, x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr;
    if (!penFits(x, z)) continue;
    if (inCell(env, x, z)) makePen(env, env.floor, x, z, s.seed);
    return;
  }
}

const MED = ['lib_v_house1', 'lib_v_house3', 'lib_v_house4', 'lib_v_house1', 'lib_v_house3', 'lib_v_house2'];     // village médiéval de la bibliothèque de Noé
function village(env, s) {
  const med = MED.every((m) => env.M.has(m)) && env.M.has('lib_v_inn');
  const r = rng(s.seed * 7 + 5), y = s.h, n = 7 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) {
    const a = r() * 6.2832, rr = 26 + r() * 34, hx = s.x + Math.cos(a) * rr, hz = s.z + Math.sin(a) * rr;
    if (Math.abs(hx - s.x) < 14 || Math.abs(hz - s.z) < 14 || !inCell(env, hx, hz)) continue;
    const nm = pick(r, med ? MED : HOUSES), yaw = Math.round(Math.atan2(s.x - hx, s.z - hz) / (Math.PI / 2)) * (Math.PI / 2), sc = med ? 0.9 + r() * 0.25 : 0.85 + r() * 0.3;
    if (put(env, nm, hx, y, hz, yaw, sc)) {
      solid(env, nm, hx, hz, yaw, sc, y);
      if (!env.far) addChimney(env, nm, hx, y, hz, yaw, sc);
      if (!med && hash2(Math.round(hx), Math.round(hz), 41) < 0.6) smoke(env, hx + 1.2, y + 6.6 * sc, hz - 0.8, 0.8 * sc);   // cheminée
      if (r() < 0.7) tree(env, pick(r, med ? ['lib_oak_0', 'lib_oak_1', 'lib_oak_2', 'lib_birch_0'] : ['gardenTree', 'oak', 'tree']), hx + (r() < 0.5 ? -9 : 9), y, hz + (r() - 0.5) * 8, r, 0.9);
      if (r() < 0.55) picketFence(env, hx, hz + 8.5, y, 12, 0);                          // clôture blanche de Goofy devant la maison
    }
  }
  if (med) {                                                                             // puits, étal, forge, tonneaux et foin autour de la place
    if (put(env, 'lib_v_well', s.x + 17, y, s.z + 17, 0, 1)) env.circles.push(s.x + 17, s.z + 17, 1.6, y + 2);
    if (put(env, 'lib_v_stand', s.x + 17, y, s.z - 17, Math.PI, 1)) env.circles.push(s.x + 17, s.z - 17, 1.6, y + 3);
    if (put(env, 'lib_v_cart', s.x - 17, y, s.z - 17, 0.7, 1)) env.circles.push(s.x - 17, s.z - 17, 1.4, y + 2);
    for (const [dx, dz, nm] of [[19.5, 18.5, 'lib_v_barrel'], [15, 19, 'lib_v_crate'], [-19, -19, 'lib_v_hay'], [-15, -19.5, 'lib_v_barrel']]) put(env, nm, s.x + dx, y, s.z + dz, dx * 7, 1);
  } else if (put(env, 'stoneL', s.x + 17, y, s.z + 17, 0.6, 0.5)) env.circles.push(s.x + 17, s.z + 17, 1.6, y + 1.5);       // pierre du village
  if (inCell(env, s.x - 24, s.z + 26)) { const big = med ? (s.seed % 3 === 0 ? 'lib_v_smith' : 'lib_v_inn') : 'house_u', k = med ? 1 : 1.5; put(env, big, s.x - 24, y, s.z + 26, Math.PI, k); solid(env, big, s.x - 24, s.z + 26, Math.PI, k, y); if (!env.far) addChimney(env, big, s.x - 24, y, s.z + 26, Math.PI, k); }       // la « mairie » (auberge ou forge)   // la « mairie »
  for (const [dx, dz] of [[-12, -12], [12, 12], [-12, 12], [12, -12]]) { if (put(env, 'lamp', s.x + dx, y + Y0, s.z + dz, 0, 1)) env.lamps.push(s.x + dx, y + Y0, s.z + dz); }
  for (const [dx, dz, yaw] of [[21, 13.5, -Math.PI / 2], [13.5, 21, Math.PI]]) if (put(env, 'lib_v_bench', s.x + dx, y, s.z + dz, yaw, 1)) env.circles.push(s.x + dx, s.z + dz, 0.8, y + 1);   // bancs près du puits
  if (!env.far) pen(env, s);
  env.excl.push(s.x, s.z, s.r0 + 10);
}
