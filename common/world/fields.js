// La campagne : touffes de blé et de maïs (dessinées près du joueur par crops.js), et, cuits dans les cellules, des bottes de foin sur les champs
// moissonnés, des clôtures en bois le long d'une partie des bords de champs, et des fermes isolées (grange, silo, bottes) à côté des cultures.
import { template, box, cyl, lin, shade } from './builder.js';
import { heightAt, isField, isHarvested, fieldNoise, fieldGround, FIELD } from './terrain.js';
import { biomeAt, SEA } from './shape.js';
import { nearestRoad, settlementNear } from './roads.js';
import { noise2, hash2 } from './noise.js';
import { placeModel } from './models/tree-lod.js';
import { makePen, penFits } from './village-life.js';
import { footing } from './houses.js';

const EAR = lin(0xd8b24a), STRAW = lin(0xb89746), BALE = lin(0xe6c76c), BALE_END = lin(0xcaa850);
const LEAF = lin(0x4f8a2e), STALK = lin(0x6f8f34), COB = lin(0xe2bd3c), WOOD = lin(0x8a6a46), RAIL = lin(0x9c7c55);

// triangle visible des deux côtés, éclairé comme le sol (normale vers le haut) : une tige mince ne doit pas devenir noire vue de dos
function leaf(b, p, q, r, c) {
  b.tris(...p, ...q, ...r, 0, 1, 0, 0, 1, 0, 0, 1, 0, c, c, c);
  b.tris(...p, ...r, ...q, 0, 1, 0, 0, 1, 0, 0, 1, 0, c, c, c);
}
// épi : deux pyramides tête-bêche à 4 faces
function ear(b, x, y, z, r, h, c) {
  const s = [[x + r, y, z], [x, y, z - r], [x - r, y, z], [x, y, z + r]];
  for (let i = 0; i < 4; i++) {
    const p = s[i], q = s[(i + 1) % 4];
    const top = i & 1 ? c : shade(c, 0.88), low = shade(c, 0.8), up = [0, 1, 0, 0, 1, 0, 0, 1, 0];      // normale vers le haut : l'épi reste doré
    b.tris(...p, ...q, x, y + h * 0.6, z, ...up, top, top, top);
    b.tris(...q, ...p, x, y - h * 0.4, z, ...up, low, low, low);
  }
}

/** Touffe de blé : 16 épis d'environ 0,75 m et 6 brins larges à leur pied, dans un rond de 1,1 m de rayon (172 triangles). */
export const wheatTuft = () => template((b) => {
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996, r = 1.1 * Math.sqrt((i + 0.5) / 16), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.52 + 0.24 * hash2(i, 1, 61);
    const tx = x + (hash2(i, 2, 61) - 0.5) * 0.24, tz = z + (hash2(i, 3, 61) - 0.5) * 0.24;
    leaf(b, [x - 0.06, 0, z], [x + 0.06, 0, z], [tx, h, tz], STRAW);
    ear(b, tx, h, tz, 0.07, 0.34, EAR);
  }
  for (let i = 0; i < 6; i++) {                                     // les brins bouchent le vide entre les tiges
    const a = i * 1.0472 + 0.5, r = 0.35 + 0.4 * (i & 1), x = Math.cos(a) * r, z = Math.sin(a) * r, dx = -Math.sin(a) * 0.4, dz = Math.cos(a) * 0.4;
    leaf(b, [x - dx, 0, z - dz], [x + dx, 0, z + dz], [x * 1.25, 0.5 + 0.12 * hash2(i, 4, 61), z * 1.25], shade(STRAW, 1.08));
  }
});

/** Pied de maïs ×4 : tige, 4 feuilles retombantes, un épi et une panicule, environ 1,7 m (environ 120 triangles). */
export const cornTuft = () => template((b) => {
  [[-0.6, -0.5], [0.55, -0.6], [-0.45, 0.6], [0.65, 0.45]].forEach(([x, z], k) => {
    const h = 1.45 + 0.35 * hash2(k, 1, 62), w = 0.05;
    leaf(b, [x - w, 0, z], [x + w, 0, z], [x, h, z], STALK);
    leaf(b, [x, 0, z - w], [x, 0, z + w], [x, h, z], STALK);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.9 + k * 1.3, c = Math.cos(a), s = Math.sin(a), y = 0.35 + i * 0.28, mx = x + c * 0.3, mz = z + s * 0.3;
      leaf(b, [x, y - 0.08, z], [mx - s * 0.1, y + 0.22, mz + c * 0.1], [x, y + 0.14, z], LEAF);
      leaf(b, [x, y - 0.08, z], [x + c * 0.68, y - 0.02, z + s * 0.68], [mx - s * 0.1, y + 0.22, mz + c * 0.1], shade(LEAF, 1.12));
    }
    ear(b, x + 0.09, h * 0.55, z, 0.07, 0.34, COB);
    for (const dx of [-0.14, 0.14]) leaf(b, [x, h - 0.05, z], [x + dx, h + 0.2, z], [x + dx * 0.3, h + 0.04, z], EAR);
  });
});

// ----- bottes de foin ----------------------------------------------------------------------------------------------
const bale = template((b) => {                                     // rouleau couché le long de x, centre à 0,72 m
  const N = 10, R = 0.75, L = 0.65, Y = 0.72, at = (i, x) => [x, Y + Math.sin((i / N) * 6.2832) * R, Math.cos((i / N) * 6.2832) * R];
  for (let i = 0; i < N; i++) {
    b.quad(at(i, -L), at(i, L), at(i + 1, L), at(i + 1, -L), i & 1 ? BALE : shade(BALE, 0.9));
    b.tri(L, Y, 0, ...at(i + 1, L), ...at(i, L), i & 1 ? BALE_END : shade(BALE_END, 0.88));
    b.tri(-L, Y, 0, ...at(i, -L), ...at(i + 1, -L), i & 1 ? BALE_END : shade(BALE_END, 0.88));
  }
});

const free = (env, x, z, r) => { const e = env.excl; for (let i = 0; i < e.length; i += 3) if (Math.hypot(x - e[i], z - e[i + 1]) < e[i + 2] + r) return false; return true; };

function bales(env, ground) {
  const { b, x0, z0, cell } = env, G = 13;
  for (let i = Math.floor(x0 / G); i * G < x0 + cell; i++) for (let j = Math.floor(z0 / G); j * G < z0 + cell; j++) {
    if (hash2(i, j, 5101) > 0.3) continue;
    const x = (i + 0.15 + 0.7 * hash2(i, j, 5102)) * G, z = (j + 0.15 + 0.7 * hash2(i, j, 5103)) * G;
    if (x < x0 || x >= x0 + cell || z < z0 || z >= z0 + cell) continue;
    const h = heightAt(x, z);
    if (!isField(x, z, h) || !isHarvested(x, z) || !free(env, x, z, 1)) continue;
    const y = ground(x - x0, z - z0), yaw = hash2(i, j, 5104) * 3.1416;
    b.add(bale, x - x0, y - 0.06, z - z0, yaw);
    env.circles.push(x, z, 0.85, y + 1.45); env.excl.push(x, z, 1.5);
  }
}

// ----- clôtures : le long du contour des champs (carrés de 6,4 m, là où le bruit des champs passe le seuil), par tronçons ----------------------
function fences(env, ground) {
  const { b, x0, z0, cell } = env, n = 20, G = cell / n;
  const v = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(fieldNoise(x0 + i * G, z0 + j * G) - FIELD);
  const post = (x, y, z) => box(b, x, y - 0.1, z, 0.14, 1.15, 0.14, WOOD);
  const rail = (p, q, dy) => {
    const a = [p[0], p[1] + dy, p[2]], c = [q[0], q[1] + dy, q[2]], d = [q[0], q[1] + dy + 0.11, q[2]], e = [p[0], p[1] + dy + 0.11, p[2]];
    b.quad(a, c, d, e, RAIL); b.quad(c, a, e, d, shade(RAIL, 0.85));
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = [v[j * (n + 1) + i], v[j * (n + 1) + i + 1], v[(j + 1) * (n + 1) + i + 1], v[(j + 1) * (n + 1) + i]];
    const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], cross = [];
    for (let k = 0; k < 4; k++) {
      const a = c[k], d = c[(k + 1) % 4];
      if ((a > 0) === (d > 0)) continue;
      const t = a / (a - d), p = corner[k], q = corner[(k + 1) % 4];
      cross.push([x0 + (p[0] + (q[0] - p[0]) * t) * G, z0 + (p[1] + (q[1] - p[1]) * t) * G]);
    }
    for (let s = 0; s + 1 < cross.length; s += 2) {
      const [ax, az] = cross[s], [cx, cz] = cross[s + 1], mx = (ax + cx) / 2, mz = (az + cz) / 2, len = Math.hypot(cx - ax, cz - az);
      if (len < 1.2 || noise2(mx / 45, mz / 45, 14) < 0.52) continue;          // environ la moitié du tour : toujours un passage
      const h = heightAt(mx, mz);
      if (!fieldGround(mx, mz, h) || nearestRoad(mx, mz).d < 18 || !free(env, mx, mz, len / 2)) continue;
      const at = (x, z) => [x - x0, ground(x - x0, z - z0), z - z0], p = at(ax, az), m = at(mx, mz), q = at(cx, cz);
      for (const u of [p, m]) post(...u);
      for (const dy of [0.45, 0.82]) { rail(p, m, dy); rail(m, q, dy); }
      // collisions : un rond tous les 1,2 m (les bords des champs ne sont pas alignés sur les axes)
      const steps = Math.ceil(len / 1.2);
      for (let k = 0; k <= steps; k++) env.circles.push(ax + (cx - ax) * k / steps, az + (cz - az) * k / steps, 0.3, m[1] + 1.1);
      env.excl.push(mx, mz, len / 2);
    }
  }
}

// ----- fermes isolées ----------------------------------------------------------------------------------------------
const farmDraw = (cx, cz) => hash2(cx, cz, 5201) < 0.35;
/** La cellule peut-elle porter une ferme isolée ? (pour la refaire quand les modèles arrivent) */
export const mayHaveFarm = farmDraw;

export function makeFarm(env, ground) {
  const { x0, z0, cell, M } = env, cx = Math.round(x0 / cell), cz = Math.round(z0 / cell);
  if (!farmDraw(cx, cz) || !M || !M.ready || !M.has('lib_f_barn') || !M.has('lib_f_silo')) return;
  for (let k = 0; k < 8; k++) {                                     // huit essais dans la cellule
    const px = x0 + 26 + hash2(cx, cz, 5202 + k) * (cell - 52), pz = z0 + 26 + hash2(cx, cz, 5242 + k) * (cell - 52), y = heightAt(px, pz);
    if (y < SEA + 3 || y > 60 || biomeAt(px, pz, y) !== 'plains' || isField(px, pz, y)) continue;
    if (nearestRoad(px, pz).d < 30 || settlementNear(px, pz) || settlementNear(px + 60, pz) || settlementNear(px - 60, pz) || settlementNear(px, pz + 60) || settlementNear(px, pz - 60)) continue;
    if (![[30, 0], [-30, 0], [0, 30], [0, -30], [55, 0], [-55, 0], [0, 55], [0, -55]].some(([dx, dz]) => fieldNoise(px + dx, pz + dz) > FIELD)) continue;          // à côté d'un champ
    if ([[12, 0], [-12, 0], [0, 12], [0, -12], [9, 9], [-9, -9]].some(([dx, dz]) => Math.abs(heightAt(px + dx, pz + dz) - y) > 2.0) || !free(env, px, pz, 14)) continue;
    const barn = M.get('lib_f_barn'), silo = M.get('lib_f_silo'), q = Math.floor(hash2(cx, cz, 5230) * 4), yaw = q * Math.PI / 2;
    const cs = Math.round(Math.cos(yaw)), sn = Math.round(Math.sin(yaw));
    const at = (lx, lz) => [px + lx * cs + lz * sn, pz - lx * sn + lz * cs];          // repère de la ferme → monde
    const put = (t, lx, lz) => {
      const [x, z] = at(lx, lz), swap = q & 1, g = footing(env, x, z, (swap ? t.d : t.w) / 2, (swap ? t.w : t.d) / 2);
      placeModel(env, t, x - x0, g, z - z0, yaw);
      env.boxes.push(x, z, (swap ? t.d : t.w) / 2, (swap ? t.w : t.d) / 2, g + t.h);
    };
    put(barn, 0, 0);
    put(silo, barn.w / 2 + silo.w / 2 + 1.5, -1);
    for (const [lx, lz, up] of [[-barn.w / 2 - 2.2, 1, 0], [-barn.w / 2 - 2.2, 2.7, 0], [-barn.w / 2 - 2.2, 1.85, 1.3]]) {
      const [x, z] = at(lx, lz), g = ground(x - x0, z - z0);
      env.b.add(bale, x - x0, g - 0.06 + up, z - z0, yaw);
      if (!up) env.circles.push(x, z, 0.85, g + 2.7);
    }
    env.excl.push(px, pz, 18);
    if (!env.far) {                                                 // enclos devant ou derrière la grange
      for (const lz of [barn.d / 2 + 9, -barn.d / 2 - 9]) {
        const [x, z] = at(0, lz);
        if (!isField(x, z, heightAt(x, z)) && penFits(x, z, 1.2)) { makePen(env, ground, x, z, cx * 31 + cz); break; }
      }
    }
    return;
  }
}

/** Bottes et clôtures d'une cellule proche. ground(lx, lz) : hauteur du sol DESSINÉ (coordonnées locales). */
export function makeFields(env, ground) {
  bales(env, ground);
  fences(env, ground);
}
