// Falaises : sur certaines côtes, la terre se relève d'un coup juste au-dessus de la plage. Pures fonctions de (x, z) ; le rivage ne bouge pas.
import { ss, noise2, hash2 } from './noise.js';
import { template, shade, lin } from './builder.js';
import { nearestRoad } from './roads.js';

export const CLIFF_H = 14;                                                        // hauteur ajoutée au plus (m)
/** 0..1 : part de falaise du secteur (taches d'environ 300 m). */
export const cliffZone = (x, z) => ss(0.5, 0.64, noise2(x / 330, z / 330, 31));

/** Mètres à ajouter au relief naturel h. La paroi naît entre 0,7 et 1,9 m (juste au-dessus de la plage) et s'efface dans les hauteurs :
 *  la fonction reste croissante en h (pas de fossé ni de bourrelet). */
export function cliffLift(x, z, h) {
  if (h <= 0.7 || h >= 34) return 0;
  const k = cliffZone(x, z);
  if (k <= 0) return 0;
  return CLIFF_H * k * ss(0.7, 1.5, h) * (1 - ss(9, 34, h)) * (0.72 + 0.56 * noise2(x / 21, z / 21, 32));   // crête découpée
}

// ----- bancs de roche qui sortent de la paroi (20 triangles pièce) ----------------------------------------------------
// un bloc de strate : pavé aux coins bousculés (12 triangles), dessus plus clair
function slab(b, c, seed) {
  const V = [];
  for (let k = 0; k < 8; k++) {
    const top = k >> 2, j = (n) => (hash2(seed, k * 3 + n, 711) - 0.5);
    V.push([((k & 1) ? 1.45 : -1.45) * (top ? 0.82 : 1) + j(0) * 0.8, (top ? 0.55 : -0.55) + j(1) * 0.34, ((k & 2) ? 0.8 : -0.8) * (top ? 0.78 : 1) + j(2) * 0.55]);
  }
  const face = (i0, i1, i2, i3, k) => { b.triOut(V[i0], V[i1], V[i2], shade(c, k), [0, 0, 0]); b.triOut(V[i0], V[i2], V[i3], shade(c, k * 0.96), [0, 0, 0]); };
  face(4, 5, 7, 6, 1.18); face(0, 1, 3, 2, 0.6); face(2, 3, 7, 6, 0.95); face(0, 1, 5, 4, 0.8); face(0, 2, 6, 4, 0.86); face(1, 3, 7, 5, 0.9);
}
let rocks = null;
const tpl = () => rocks || (rocks = [0x8b8175, 0x7d746a, 0x988a78, 0x857865].map((c, i) => template((b) => slab(b, lin(c), 31 + i * 13))));
const GRID = 3.9;

/** Pose les bancs de roche d'une cellule dans env.b, sur les parois seulement : allongés le long de la pente, à moitié enfoncés.
 *  floor(lx, lz) = hauteur du sol DESSINÉ (rien ne flotte). Ceux du pied sont solides (env.circles). */
export function makeCliffRocks(env, floor) {
  const { b, x0, z0, cell } = env;
  let any = false;
  for (let i = 0; i <= 2 && !any; i++) for (let j = 0; j <= 2; j++) if (cliffZone(x0 + (i * cell) / 2, z0 + (j * cell) / 2) > 0) { any = true; break; }
  if (!any) return;
  const T = tpl(), n = Math.floor(cell / GRID);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const gx = Math.round(x0 / GRID) + i, gz = Math.round(z0 / GRID) + j;
    const lx = (i + 0.15 + hash2(gx, gz, 701) * 0.7) * GRID, lz = (j + 0.15 + hash2(gx, gz, 702) * 0.7) * GRID, x = x0 + lx, z = z0 + lz;
    const h = floor(lx, lz);
    if (h < 0.3 || h > 19 || hash2(gx, gz, 703) > 0.66 || cliffZone(x, z) < 0.2) continue;
    const sx = (floor(lx + 3, lz) - floor(lx - 3, lz)) / 6, sz = (floor(lx, lz + 3) - floor(lx, lz - 3)) / 6, slope = Math.hypot(sx, sz);
    if (slope < 0.6 || nearestRoad(x, z).d < 18) continue;
    const s = 1.3 + hash2(gx, gz, 704) * 1.5, yaw = Math.atan2(-sx, -sz) + (hash2(gx, gz, 706) - 0.5) * 0.35;      // +z local = vers le bas de la pente
    const tall = 0.8 + hash2(gx, gz, 707) * 0.8, y = Math.round(h / 1.9) * 1.9 + (h - Math.round(h / 1.9) * 1.9) * 0.35 - s * 0.2;   // en bancs : hauteurs regroupées
    b.add(T[(hash2(gx, gz, 705) * 4) | 0], lx, y, lz, yaw, s, s * tall);
    if (env.circles && h < 4) env.circles.push(x, z, s * 0.8, y + s * tall * 0.8);
  }
}
