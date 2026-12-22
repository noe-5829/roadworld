// Réseau routier : un quadrillage infini de grandes routes (« autoroutes ») et de chemins, légèrement sinueux,
// droits près des carrefours (où se posent villes et villages). Tout se calcule à la volée, sans stockage.
import { hash2, ss, clamp } from './noise.js';
import { smoothHeight, roadAllowed, flatLand } from './shape.js';

export const S = 700;                         // pas du quadrillage (m)
export const WARP = 46;                       // sinuosité maximale (m)
// Demi-largeurs (m). Réglage facile de la largeur des autoroutes (Noé n'a pas encore tranché) : valeur par défaut ci-dessous, ou, pour essayer,
// `?routeW=3.7` dans l'adresse. 5,2 = chaussée de 10,4 m (défaut) ; 3,7 = 2 voies de 3,7 m, plus réaliste ; plage 3,2 à 8.
export const HWY_HALF_DEFAULT = 5.2;
function readHwyHalf() {
  try {
    const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('routeW');
    const v = parseFloat(q || '');
    if (v >= 3.2 && v <= 8) return v;
  } catch (e) { /* hors navigateur : valeur par défaut */ }
  return HWY_HALF_DEFAULT;
}
export const HWY_HALF = readHwyHalf(), LANE_HALF = 3.3;
const FREQ = 0.0034;

export const isHwy = (idx) => (idx & 1) === 0;
export const halfWidth = (idx) => (isHwy(idx) ? HWY_HALF : LANE_HALF);

function envelope(t) {                        // t = coordonnée le long de la route ; 0 près d'un carrefour, 1 loin
  const f = t / S, d = Math.abs(f - Math.round(f)) * S;
  return ss(70, 260, d);
}
/** Position latérale de la route verticale i (qui court le long de z) à la coordonnée z. */
export function roadX(i, z) { return i * S + WARP * Math.sin(z * FREQ + i * 2.1) * envelope(z); }
/** Position latérale de la route horizontale j (qui court le long de x) à la coordonnée x. */
export function roadZ(j, x) { return j * S + WARP * Math.sin(x * FREQ + j * 1.7 + 4) * envelope(x); }

/**
 * Route la plus proche de (x, z). Renvoie { d, half, hwy, vertical, idx } (objet réutilisé) ou d = Infinity.
 */
const _r = { d: Infinity, half: 0, hwy: false, vertical: true, idx: 0 };
export function nearestRoad(x, z) {
  _r.d = Infinity;
  const i0 = Math.round(x / S);
  for (let i = i0 - 1; i <= i0 + 1; i++) {
    const d = Math.abs(x - roadX(i, z));
    if (d < _r.d) { _r.d = d; _r.idx = i; _r.vertical = true; }
  }
  const j0 = Math.round(z / S);
  for (let j = j0 - 1; j <= j0 + 1; j++) {
    const d = Math.abs(z - roadZ(j, x));
    if (d < _r.d) { _r.d = d; _r.idx = j; _r.vertical = false; }
  }
  _r.hwy = isHwy(_r.idx); _r.half = halfWidth(_r.idx);
  return _r;
}

/** Tangente (unitaire, vers +z ou +x) de la route au point de coordonnée t, dans out {x,z}. */
export function roadTangent(vertical, idx, t, out) {
  if (vertical) { const dx = roadX(idx, t + 1) - roadX(idx, t - 1); const l = Math.hypot(dx, 2); out.x = dx / l; out.z = 2 / l; }
  else { const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1); const l = Math.hypot(dz, 2); out.x = 2 / l; out.z = dz / l; }
  return out;
}

/** Poids d'aplatissement du terrain par la route (0..1) et hauteur de la route en (x, z). */
export function roadHeight(x, z) { return smoothHeight(x, z); }
export { roadAllowed, flatLand };

// ----- Carrefours : villes et villages ------------------------------------------------------------------------------
const cache = new Map();
/**
 * Établissement au carrefour (i, j) : { kind:'city'|'village', x, z, h, r0, r1, size, seed } ou null.
 * Ville = carrefour de deux grandes routes ; village = carrefour avec au moins un chemin.
 */
export function settlementAt(i, j) {
  const k = i * 100003 + j;
  if (cache.has(k)) return cache.get(k);
  let s = null;
  const x = i * S, z = j * S;
  const h0 = hash2(i, j, 77);
  if (flatLand(x, z) > 0.98 && smoothHeight(x, z) < 60) {
    const both = isHwy(i) && isHwy(j);
    if (both && h0 < 0.35 && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => flatLand(x + a * 330, z + b * 330) > 0.6)) s = { kind: 'city', x, z, r0: 470, r1: 560, size: 2, seed: Math.floor(h0 * 1e6) };      // ville de Goofy : 720 × 744 m, posée sur un sol plat
    else if (h0 < 0.7) s = { kind: 'village', x, z, r0: 60, r1: 110, size: 1, seed: Math.floor(h0 * 1e6) };
    if (s) s.h = Math.max(1.8, smoothHeight(x, z));
  }
  cache.set(k, s);
  return s;
}
/** Établissement dont l'influence recouvre (x, z), ou null. */
export function settlementNear(x, z) {
  const i = Math.round(x / S), j = Math.round(z / S);
  let best = null, bd = 1e9;
  const s = settlementAt(i, j);
  if (s) { const d = Math.hypot(x - s.x, z - s.z); if (d < s.r1) { best = s; bd = d / s.r1; } }
  if (!best || best.kind !== 'city') {
    const fx = Math.abs(x - i * S), fz = Math.abs(z - j * S);
    if (fx > 200 || fz > 200) {                                                   // une ville voisine (rayon > 350 m) peut recouvrir ce point
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
        if (!a && !c) continue;
        const n = settlementAt(i + a, j + c);
        if (n && n.kind === 'city') { const d = Math.hypot(x - n.x, z - n.z); if (d < n.r1 && d / n.r1 < bd) { best = n; bd = d / n.r1; } }
      }
    }
  }
  return best;
}
/** Poids 0..1 de l'aplatissement de la ville/village en (x, z). */
export function settlementWeight(x, z, s) {
  return 1 - ss(s.r0, s.r1, Math.hypot(x - s.x, z - s.z));
}

// ----- Équipements de route : tremplins et plaques de vitesse -------------------------------------------------------
const SEG = 260;
const featCache = new Map();
/**
 * Structures posées sur les grandes routes dont le centre tombe dans la cellule (cx, cz) de taille `cell`.
 * Renvoie { ramps:[{x,z,yaw,len,wid,rise,dir}], pads:[{x,z,yaw}] }. « Tremplin » = montée, vide de 15 m, descente.
 */
export function roadFeatures(cx, cz, cell) {
  const key = cx * 70001 + cz + cell * 13;
  let f = featCache.get(key);
  if (f) return f;
  f = { ramps: [], pads: [] };
  featCache.set(key, f);
  if (featCache.size > 400) featCache.delete(featCache.keys().next().value);
  const x0 = cx * cell, z0 = cz * cell, x1 = x0 + cell, z1 = z0 + cell;
  const t = { x: 0, z: 0 };
  for (let i = Math.floor((x0 - WARP) / S); i <= Math.ceil((x1 + WARP) / S); i++) {          // routes verticales
    if (!isHwy(i)) continue;
    for (let k = Math.floor(z0 / SEG) - 1; k <= Math.ceil(z1 / SEG); k++) {
      if (hash2(i, k, 301) > 0.3) continue;
      const zc = (k + 0.25 + 0.5 * hash2(i, k, 302)) * SEG;
      if (zc < z0 || zc >= z1) continue;
      addRamp(f, roadX(i, zc), zc, true, i, zc, x0, x1, z0, z1, t, hash2(i, k, 303));
    }
  }
  for (let j = Math.floor((z0 - WARP) / S); j <= Math.ceil((z1 + WARP) / S); j++) {          // routes horizontales
    if (!isHwy(j)) continue;
    for (let k = Math.floor(x0 / SEG) - 1; k <= Math.ceil(x1 / SEG); k++) {
      if (hash2(j, k, 311) > 0.3) continue;
      const xc = (k + 0.25 + 0.5 * hash2(j, k, 312)) * SEG;
      if (xc < x0 || xc >= x1) continue;
      addRamp(f, xc, roadZ(j, xc), false, j, xc, x0, x1, z0, z1, t, hash2(j, k, 313));
    }
  }
  return f;
}
function addRamp(f, x, z, vertical, idx, tc, x0, x1, z0, z1, t, hr) {
  if (x < x0 || x >= x1 || z < z0 || z >= z1) return;
  if (flatLand(x, z) < 0.97) return;
  if (settlementNear(x, z) || settlementNear(x + (vertical ? 0 : 70), z + (vertical ? 70 : 0)) || settlementNear(x - (vertical ? 0 : 70), z - (vertical ? 70 : 0))) return;
  roadTangent(vertical, idx, tc, t);
  const yaw = Math.atan2(-t.x, -t.z);                  // yaw 0 = vers −Z ; la tangente pointe vers +z/+x
  f.ramps.push({ x, z, yaw, len: 14, gap: 15, wid: 7.4, rise: 2.1 + hr * 0.9 });
  for (const s of [-1, 1]) {                           // plaques de vitesse 30 m avant chaque montée
    const o = s * (14 + 15 / 2 + 14 + 14);
    f.pads.push({ x: x + t.x * o, z: z + t.z * o, yaw, dir: -s });
  }
}
