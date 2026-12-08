// Panneaux routiers au bord des grandes routes, construits en code (aucun fichier) : limites de vitesse, virage, stop, entrée de village.
// Chaque panneau est lisible des deux sens (face avant et face arrière dessinées). Un panneau tous les ~230 m le long des routes principales, du côté droit.
import { template, cyl, box, lin } from './builder.js';
import { heightAt } from './terrain.js';
import { SEA } from './shape.js';
import { hash2 } from './noise.js';
import { roadX, roadZ, isHwy, settlementNear, nearestRoad, S, HWY_HALF } from './roads.js';

const WHITE = lin(0xf3f3ee), RED = lin(0xc4202b), BLUE = lin(0x1d5db0), BLACK = lin(0x18181b), YEL = lin(0xf2c318), GREY = lin(0x8d9097), BACK = lin(0x777a80);

/** Polygone plein (éventail) dans le plan du panneau, z = relief ; flip = face arrière (miroir en x, sens inversé). */
function poly(b, pts, col, z, flip) {
  const P = pts.map(([x, y]) => [flip ? -x : x, y]);
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[0], c = flip ? P[i + 1] : P[i], d = flip ? P[i] : P[i + 1];
    b.tri(a[0], a[1], flip ? -z : z, c[0], c[1], flip ? -z : z, d[0], d[1], flip ? -z : z, col);
  }
}
const ngon = (cx, cy, r, n, rot = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(rot + i * 2 * Math.PI / n), cy + r * Math.sin(rot + i * 2 * Math.PI / n)]);
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// chiffres à 7 segments (a b c d e f g)
const SEG = { 0: 'abcdef', 3: 'abcdg', 5: 'afgcd', 7: 'abc', 9: 'abcdfg', 1: 'bc' };
function digit(b, d, x, y, w, h, t, col, z, flip) {
  const s = SEG[d] || '', x1 = x + w, ym = y + h / 2, y1 = y + h;
  const R = { a: [x, y1 - t, x1, y1], b: [x1 - t, ym, x1, y1], c: [x1 - t, y, x1, ym], d: [x, y, x1, y + t], e: [x, y, x + t, ym], f: [x, ym, x + t, y1], g: [x, ym - t / 2, x1, ym + t / 2] };
  for (const k of s) poly(b, rect(...R[k]), col, z, flip);
}

function faces(b, draw) { draw(false); draw(true); }
const post = (b, h = 2.5) => cyl(b, 0, 0, 0, 0.045, 0.045, h, 6, GREY);

function speedSign(v) {
  const [a, c] = String(v).split('').map(Number);
  return template((b) => {
    post(b); const cy = 2.5 + 0.1;
    faces(b, (f) => {
      poly(b, ngon(0, cy, 0.56, 20), BACK, f ? -0.03 : 0.03, f); poly(b, ngon(0, cy, 0.54, 20), RED, 0.045, f); poly(b, ngon(0, cy, 0.4, 20), WHITE, 0.055, f);
      digit(b, a, -0.27, cy - 0.17, 0.2, 0.34, 0.06, BLACK, 0.065, f); digit(b, c, 0.04, cy - 0.17, 0.2, 0.34, 0.06, BLACK, 0.065, f);
    });
  });
}
const curveSign = () => template((b) => {
  post(b, 2.4); const cy = 2.5;
  faces(b, (f) => {
    const tri = (r, rot) => ngon(0, cy, r, 3, rot);
    poly(b, tri(0.72, Math.PI / 2), BACK, 0.03, f); poly(b, tri(0.7, Math.PI / 2), RED, 0.045, f); poly(b, tri(0.46, Math.PI / 2), WHITE, 0.055, f);
    poly(b, [[-0.04, cy - 0.28], [0.06, cy - 0.28], [0.06, cy + 0.02], [0.2, cy + 0.12], [0.14, cy + 0.2], [-0.04, cy + 0.08]], BLACK, 0.065, f);   // flèche de virage
  });
});
const stopSign = () => template((b) => {
  post(b, 2.3); const cy = 2.5;
  faces(b, (f) => {
    poly(b, ngon(0, cy, 0.5, 8, Math.PI / 8), WHITE, 0.03, f); poly(b, ngon(0, cy, 0.46, 8, Math.PI / 8), RED, 0.045, f);
    poly(b, rect(-0.32, cy - 0.06, 0.32, cy + 0.06), WHITE, 0.055, f);
  });
});
const villageSign = () => template((b) => {
  cyl(b, -0.55, 0, 0, 0.04, 0.04, 2.0, 6, GREY); cyl(b, 0.55, 0, 0, 0.04, 0.04, 2.0, 6, GREY);
  faces(b, (f) => {
    poly(b, rect(-0.95, 1.65, 0.95, 2.45), BLACK, 0.03, f); poly(b, rect(-0.9, 1.7, 0.9, 2.4), WHITE, 0.045, f);
    poly(b, rect(-0.55, 1.82, 0.55, 2.0), BLACK, 0.06, f);                                           // nom (barre : pas de texte sans texture)
    poly(b, rect(-0.3, 2.08, 0.3, 2.22), BLACK, 0.06, f); poly(b, [[-0.36, 2.22], [0, 2.34], [0.36, 2.22]], RED, 0.06, f);   // petite maison
  });
});
const arrowSign = () => template((b) => {
  cyl(b, -0.8, 0, 0, 0.04, 0.04, 1.9, 6, GREY); cyl(b, 0.8, 0, 0, 0.04, 0.04, 1.9, 6, GREY);
  faces(b, (f) => {
    poly(b, rect(-1.2, 1.5, 1.2, 2.3), WHITE, 0.03, f); poly(b, rect(-1.14, 1.56, 1.14, 2.24), BLUE, 0.045, f);
    poly(b, rect(-0.7, 1.86, 0.35, 1.96), WHITE, 0.06, f); poly(b, [[0.2, 1.7], [0.85, 1.91], [0.2, 2.12]], WHITE, 0.06, f);
  });
});

let T = null;
/** Les gabarits de panneaux (pour les tests et pour un autre décor). */
export const signTemplates = () => tpl();
const tpl = () => T || (T = { s30: speedSign(30), s50: speedSign(50), s70: speedSign(70), s90: speedSign(90), curve: curveSign(), stop: stopSign(), village: villageSign(), arrow: arrowSign() });
const SPACING = 230;

/** Pose les panneaux de la cellule (env : cellule en cours ; y0 : hauteur du sol sous le panneau). */
export function roadsideSigns(env) {
  const { b, x0, z0, cell } = env, M = tpl();
  const put = (name, x, z, yaw) => {
    if (x < x0 || x >= x0 + cell || z < z0 || z >= z0 + cell) return;
    const y = heightAt(x, z);
    if (y < SEA + 0.6 || settlementNear(x, z)) return;
    b.add(M[name], x - x0, y - 0.05, z - z0, yaw);
  };
  const along = (vertical, idx) => {
    const lo = vertical ? z0 : x0;
    for (let k = Math.floor((lo - 40) / SPACING); k <= Math.ceil((lo + cell + 40) / SPACING); k++) {
      const h = hash2(idx, k, 777 + (vertical ? 0 : 1));
      if (h > 0.55) continue;
      const t = (k + 0.2 + 0.6 * hash2(idx, k, 778)) * SPACING;
      const side = (h < 0.2 || hash2(idx, k, 779) > 0.5) ? 1 : -1;
      let x, z, tx, tz;
      if (vertical) { x = roadX(idx, t); z = t; const dx = roadX(idx, t + 1) - roadX(idx, t - 1); const l = Math.hypot(dx, 2); tx = dx / l; tz = 2 / l; }
      else { z = roadZ(idx, t); x = t; const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1); const l = Math.hypot(2, dz); tx = 2 / l; tz = dz / l; }
      const off = HWY_HALF + 3.4, px = x + (-tz) * off * side, pz = z + tx * off * side;
      const n = nearestRoad(px, pz);
      if (n.d < HWY_HALF + 1.5 || n.d > HWY_HALF + 8) continue;                  // pas sur la chaussée, pas au milieu des champs, pas à un carrefour
      const yaw = Math.atan2(-tx, -tz) + Math.PI / 2 * 0;                            // la plaque regarde le long de la route : visible des deux sens
      const ahead = settlementNear(x + tx * 140, z + tz * 140), behind = settlementNear(x - tx * 140, z - tz * 140);
      let name;
      if ((ahead || behind) && !(ahead && behind)) name = 'village';
      else name = h < 0.12 ? 'curve' : h < 0.2 ? 'stop' : h < 0.3 ? 's50' : h < 0.4 ? 's90' : h < 0.47 ? 's70' : h < 0.51 ? 's30' : 'arrow';
      put(name, px, pz, yaw);
    }
  };
  for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + cell + 60) / S); i++) if (isHwy(i)) along(true, i);
  for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + cell + 60) / S); j++) if (isHwy(j)) along(false, j);
}
