// Végétation de GOOFY (arbres, rochers, herbes, fleurs : modèles et règles de placement portés de games/goofy/world/21-models.js et 22-chunks.js),
// fusionnée dans le maillage de la cellule. Même graine de cellule que Goofy → même répartition. Couleurs de Goofy (écrites sans gamma) converties en linéaire.
import { mulberry32, gh2, roulette, biomeWeights, clamp, B_TUNDRA, B_TAIGA, B_PLAINS, B_FOREST, B_JUNGLE, B_SAVANNA, B_DESERT, B_BADLANDS, B_SWAMP, B_BIRCH, LIFT } from '../relief.js';
import { nearestRoad, roadAllowed, settlementNear, settlementWeight } from '../roads.js';
import { SEA } from '../shape.js';
import { treeLod, LOD_KINDS, quarterOf } from '../models/tree-lod.js';

const G = 2.2, lg = (v) => Math.pow(v, G);

function perturb(geo, amp, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed * 1.7);
    p.setXYZ(i, x * f, y * f, z * f);
  }
  return geo;
}

/** Construit les 13 modèles de Goofy (une fois) sous forme de gabarits { n, pos, nor, col, r, h }. */
export function makeGoofyTemplates(THREE) {
  const o = new THREE.Object3D();
  const M4 = (x, y, z, rx, ry, rz, sx, sy, sz) => { o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz); o.updateMatrix(); return o.matrix.clone(); };
  const TR = (x, y, z) => M4(x, y, z);
  function merged(parts, minY, H, solidR) {
    const pos = [], col = [];
    for (const part of parts) {
      const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
      g.applyMatrix4(part.m);
      const a = g.attributes.position;
      for (let t = 0; t < a.count; t += 3) {
        const cx = (a.getX(t) + a.getX(t + 1) + a.getX(t + 2)) / 3, cy = (a.getY(t) + a.getY(t + 1) + a.getY(t + 2)) / 3, cz = (a.getZ(t) + a.getZ(t + 1) + a.getZ(t + 2)) / 3;
        const rf = 0.88 + 0.24 * gh2(Math.floor(cx * 40), Math.floor(cz * 40) + Math.floor(cy * 40) * 7);
        for (let v = 0; v < 3; v++) {
          const y = a.getY(t + v);
          pos.push(a.getX(t + v), y, a.getZ(t + v));
          const k = (0.62 + 0.55 * clamp((y - minY) / H, 0, 1)) * rf;
          col.push(lg(part.c[0] * k), lg(part.c[1] * k), lg(part.c[2] * k));
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return { n: pos.length / 3, pos: new Float32Array(pos), nor: new Float32Array(geo.attributes.normal.array), col: new Float32Array(col), r: solidR, h: H };
  }
  const BROWN = [0.3, 0.2, 0.12], LEAF = [0.14, 0.4, 0.18], LEAF2 = [0.22, 0.5, 0.2];
  const Cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s), Cone = (r, h, s) => new THREE.ConeGeometry(r, h, s), Ico = (r, d) => new THREE.IcosahedronGeometry(r, d);
  const T = {};
  T.pine = merged([{ geo: Cyl(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN }, { geo: Cone(3.0, 4.2, 8), m: TR(0, 3.5, 0), c: LEAF }, { geo: Cone(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: LEAF }, { geo: Cone(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: LEAF }, { geo: Cone(0.85, 2.6, 8), m: TR(0, 9.0, 0), c: LEAF }], 0, 10.3, 0.5);
  T.snowpine = merged([{ geo: Cyl(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN }, { geo: Cone(3.0, 4.2, 8), m: TR(0, 3.5, 0), c: [0.5, 0.66, 0.58] }, { geo: Cone(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: [0.78, 0.86, 0.84] }, { geo: Cone(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: [0.86, 0.92, 0.92] }, { geo: Cone(0.85, 2.6, 8), m: TR(0, 9.0, 0), c: [0.95, 0.98, 1.0] }], 0, 10.3, 0.5);
  T.oak = merged([{ geo: Cyl(0.35, 0.55, 3.6, 7), m: TR(0, 1.8, 0), c: BROWN }, { geo: perturb(Ico(2.9, 1), 0.16, 1.0), m: TR(0, 5.9, 0), c: LEAF2 }, { geo: perturb(Ico(2.3, 1), 0.16, 2.3), m: TR(1.7, 5.0, 0.9), c: LEAF2 }, { geo: perturb(Ico(2.4, 1), 0.16, 3.7), m: TR(-1.6, 5.3, -1.0), c: LEAF2 }, { geo: perturb(Ico(2.0, 1), 0.16, 4.9), m: TR(0.3, 7.6, 0.3), c: LEAF2 }], 0, 9.7, 0.6);
  const BL = [0.3, 0.46, 0.14];
  T.birch = merged([{ geo: Cyl(0.2, 0.3, 5.2, 6), m: TR(0, 2.6, 0), c: [0.88, 0.87, 0.8] }, { geo: perturb(Ico(2.1, 1), 0.14, 6.1), m: TR(0, 6.2, 0), c: BL }, { geo: perturb(Ico(1.7, 1), 0.14, 7.2), m: TR(1.2, 5.4, 0.6), c: BL }, { geo: perturb(Ico(1.7, 1), 0.14, 8.3), m: TR(-1.1, 5.6, -0.7), c: BL }, { geo: perturb(Ico(1.5, 1), 0.14, 9.4), m: TR(0.1, 7.5, 0.1), c: BL }], 0, 8.6, 0.4);
  const CA = [0.2, 0.5, 0.25];
  T.cactus = merged([{ geo: Cyl(0.45, 0.5, 4.2, 8), m: TR(0, 2.1, 0), c: CA }, { geo: Ico(0.46, 1), m: TR(0, 4.2, 0), c: CA }, { geo: Cyl(0.28, 0.3, 1.3, 7), m: M4(0.85, 2.4, 0, 0, 0, Math.PI / 2), c: CA }, { geo: Cyl(0.26, 0.28, 1.4, 7), m: TR(1.5, 3.1, 0), c: CA }, { geo: Ico(0.27, 1), m: TR(1.5, 3.8, 0), c: CA }, { geo: Cyl(0.26, 0.28, 1.2, 7), m: M4(-0.75, 1.7, 0, 0, 0, Math.PI / 2), c: CA }, { geo: Cyl(0.24, 0.26, 1.2, 7), m: TR(-1.35, 2.3, 0), c: CA }, { geo: Ico(0.25, 1), m: TR(-1.35, 2.9, 0), c: CA }], 0, 4.7, 0.65);
  { const parts = [{ geo: Cyl(0.28, 0.34, 2.9, 6), m: M4(0, 1.4, 0, 0, 0, 0.05), c: BROWN }, { geo: Cyl(0.24, 0.28, 2.7, 6), m: M4(0.25, 4.1, 0, 0, 0, 0.1), c: BROWN }, { geo: Cyl(0.2, 0.24, 2.4, 6), m: M4(0.7, 6.6, 0, 0, 0, 0.18), c: BROWN }];
    for (let i = 0; i < 7; i++) { const g = Cone(0.55, 4.4, 4); g.translate(0, 2.2, 0); parts.push({ geo: g, m: M4(1.1, 7.9, 0, 0, (i / 7) * Math.PI * 2, -(Math.PI / 2 + 0.45), 1, 1, 0.3), c: [0.2, 0.55, 0.18] }); }
    T.palm = merged(parts, 0, 9, 0.4); }
  T.jungle = merged([{ geo: Cyl(0.5, 0.85, 11, 7), m: TR(0, 5.5, 0), c: BROWN }, { geo: perturb(Ico(4.4, 1), 0.12, 2.0), m: M4(0, 11.6, 0, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }, { geo: perturb(Ico(3.4, 1), 0.12, 3.0), m: M4(3.4, 10.2, 1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }, { geo: perturb(Ico(3.2, 1), 0.12, 4.0), m: M4(-3.1, 10.6, -1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }], 0, 14, 0.8);
  T.acacia = merged([{ geo: Cyl(0.25, 0.4, 5.5, 6), m: M4(0, 2.7, 0, 0, 0, 0.1), c: BROWN }, { geo: perturb(Ico(3.8, 1), 0.12, 5.0), m: M4(0.5, 5.9, 0, 0, 0, 0, 1.4, 0.28, 1.4), c: [0.42, 0.5, 0.18] }, { geo: perturb(Ico(2.4, 1), 0.12, 6.0), m: M4(-1.5, 5.3, 0.8, 0, 0, 0, 1, 0.3, 1), c: [0.42, 0.5, 0.18] }], 0, 7, 0.5);
  T.rock = merged([{ geo: perturb(Ico(1, 0), 0.35, 5.5), m: TR(0, 0.4, 0), c: [0.48, 0.47, 0.46] }], -0.6, 2, 0);
  T.dead = T.cactus; T.stump = T.rock; T.log = T.rock; T.snowstump = T.rock; T.bushS = T.oak; T.rockS = T.rock; T.rockM = T.rock;     // espèces de la bibliothèque (models/nature.js) : en attendant les modèles, une version simple
  T.flower = merged([{ geo: Cyl(0.03, 0.04, 0.5, 4), m: TR(0, 0.25, 0), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.2, 0), m: TR(0, 0.55, 0), c: [1, 1, 1] }, { geo: Cyl(0.03, 0.04, 0.4, 4), m: TR(0.3, 0.2, 0.15), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.17, 0), m: TR(0.3, 0.45, 0.15), c: [1, 1, 1] }, { geo: Cyl(0.03, 0.04, 0.35, 4), m: TR(-0.25, 0.17, -0.2), c: [0.25, 0.6, 0.25] }, { geo: Ico(0.16, 0), m: TR(-0.25, 0.4, -0.2), c: [1, 1, 1] }], 0, 0.8, 0);
  { const parts = [{ geo: Cyl(0.4, 0.65, 4.2, 7), m: M4(0, 2.1, 0, 0, 0, 0.06), c: [0.28, 0.2, 0.14] }, { geo: perturb(Ico(3.7, 1), 0.12, 5.0), m: M4(0.2, 5.4, 0, 0, 0, 0, 1.2, 0.55, 1.2), c: [0.2, 0.36, 0.15] }];
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; parts.push({ geo: Cyl(0.05, 0.08, 3.0, 4), m: TR(Math.cos(a) * 3.3, 3.5, Math.sin(a) * 3.3), c: [0.22, 0.4, 0.16] }); }
    T.willow = merged(parts, 0, 8, 0.6); }
  { const parts = [];
    for (let i = 0; i < 6; i++) { const g = Cone(0.06, 0.75, 3); g.translate(0, 0.37, 0); parts.push({ geo: g, m: M4(Math.cos(i * 1.05) * 0.1, 0, Math.sin(i * 1.05) * 0.1, Math.sin(i * 2.3) * 0.35, i, Math.cos(i * 1.7) * 0.35), c: [0.32, 0.62, 0.2] }); }
    T.grass = merged(parts, 0, 0.8, 0); }
  T.bush = T.oak;                                                                // les buissons réutilisent le chêne, en petit
  return T;
}

// ----- règles de placement de Goofy -----
const DENS = [0.07, 0.55, 0.11, 0.75, 0.88, 0.13, 0.09, 0.03, 0.62, 0.85];          // désert et badlands : des cactus visibles (avant : environ un par cellule)
const GRASSD = [0.05, 0.2, 0.85, 0.55, 0.7, 0.7, 0.02, 0.04, 0.7, 0.85];
const BUSHD = [0.02, 0.25, 0.1, 0.35, 0.5, 0.1, 0.04, 0.02, 0.35, 0.3];
const FLOWD = [0.05, 0, 0.95, 0.3, 0.15, 0.1, 0, 0, 0.05, 0.6];
const ROCKD = [0.3, 0.06, 0.04, 0.05, 0.04, 0.08, 0.22, 0.6, 0.05, 0.03];          // désert et badlands : plus de roches (Libre : paysage moins vide)
const LOGD = [0.1, 0.3, 0.05, 0.35, 0.1, 0, 0, 0, 0.3, 0.3];                  // souches et troncs par biome
const FLOWER_COLORS = [[1.5, 0.2, 0.2], [1.6, 1.4, 0.2], [1.3, 1.3, 1.3], [1.6, 0.8, 0.2]];
function vegKind(b, r) {
  switch (b) {
    case B_TUNDRA: return 'snowpine';
    case B_TAIGA: return r < 0.85 ? 'snowpine' : 'pine';
    case B_PLAINS: return r < 0.7 ? 'oak' : 'birch';
    case B_FOREST: return r < 0.5 ? 'oak' : (r < 0.65 ? 'pine' : 'birch');
    case B_JUNGLE: return r < 0.55 ? 'jungle' : (r < 0.8 ? 'palm' : 'oak');
    case B_SAVANNA: return r < 0.85 ? 'acacia' : 'oak';
    case B_DESERT: return r < 0.6 ? 'cactus' : (r < 0.75 ? 'dead' : 'palm');
    case B_SWAMP: return r < 0.6 ? 'willow' : (r < 0.75 ? 'dead' : 'oak');
    case B_BADLANDS: return r < 0.5 ? 'dead' : 'cactus';
    case B_BIRCH: return r < 0.9 ? 'birch' : 'oak';
    default: return 'cactus';
  }
}
function leafTint(b, rng, kind) {                                              // teinte par arbre (multiplicateur de Goofy)
  const s = 0.85 + rng() * 0.35;
  if (kind === 'pine') return [s * (0.95 + rng() * 0.1), s, s * (0.95 + rng() * 0.15)];
  if (kind === 'snowpine') { const q = 0.95 + rng() * 0.1; return [q, q, q]; }
  if (kind === 'cactus') return [s * 0.95, s, s * 0.9];
  if (kind === 'palm') return [s, s * 1.05, s * 0.9];
  if (kind === 'jungle') return [s * 0.8, s * 1.15, s * 0.8];
  if (kind === 'acacia') return [s * 1.05, s, s * 0.8];
  if (kind === 'rock') {
    if (b === B_DESERT || b === B_BADLANDS) return [1.4 * s, 1.05 * s, 0.75 * s];
    if (b === B_TUNDRA || b === B_TAIGA) return [1.1 * s, 1.15 * s, 1.2 * s];
    return [s, s * 0.98, s * 0.95];
  }
  if (kind === 'willow') return [s * 0.8, s * 0.95, s * 0.7];
  if (kind === 'birch') { const v = rng(); return v < 0.12 ? [1.55, 1.35, 0.5] : v < 0.2 ? [1.7, 0.95, 0.4] : v < 0.26 ? [1.5, 0.6, 0.35] : [s * 1.2, s * 1.4, s * 1.0]; }   // ≈ 1 bouleau sur 4 en automne : jaune, orange, rouille
  if (kind === 'grass') {
    if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.9 * s, 1.5 * s, 0.7];
    if (b <= B_TAIGA) return [1.7, 1.7, 1.6];
    if (b === B_SWAMP) return [0.65 * s, 0.85 * s, 0.55 * s];
    return [s * 0.95, s * (1.0 + rng() * 0.25), s * 0.8];
  }
  if (b <= B_TAIGA) return [2.6 + rng() * 0.3, 1.9, 2.7];
  if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.7 * s, 1.25 * s, 0.65];
  if (b === B_JUNGLE) return [0.7 * s, 1.2 * s, 0.7 * s];
  const v = rng();
  if (v < 0.09) return [1.9, 0.85, 0.3];
  if (v < 0.2) return [1.35, 1.1, 0.55];
  if (v < 0.3) return [0.75, 0.95, 0.9];
  return [s, s * (1 + rng() * 0.1), s * 0.95];
}
const gtl = (t) => [lg(1 + (t[0] - 1) * 0.45), lg(1 + (t[1] - 1) * 0.45), lg(1 + (t[2] - 1) * 0.45)];   // modèles de la bibliothèque (déjà colorés) : teinte de biome atténuée
const gt = (t) => [lg(t[0]), lg(t[1]), lg(t[2])];                              // teinte brute → teinte en linéaire (même résultat que Goofy)

/**
 * Place la végétation de Goofy dans la cellule (cx, cz). Les essais sont réduits de 36 % (cellule de 128 m au lieu de 160 m).
 * density : 1 = comme Goofy ; plus bas = moins d'objets (palier de la machine, allègement). lod : 'full' | 'far' (arbres seulement, sans détails).
 */
export function scatterGoofy(env, h, density, G_T) {
  const { b, x0, z0, N, STEP } = env, CELL = env.cell;
  const rng = mulberry32((gh2(Math.floor(x0 / CELL), Math.floor(z0 / CELL)) * 4294967296 | 0) + 12345);
  const ex = env.excl, ok = (x, z) => { for (let e = 0; e < ex.length; e += 3) { const dx = x - ex[e], dz = z - ex[e + 1]; if (dx * dx + dz * dz < ex[e + 2] * ex[e + 2]) return false; } return true; };
  const hAt = (x, z) => {
    const fi = (x - x0) / STEP, fj = (z - z0) / STEP, i = clamp(Math.floor(fi), 0, N - 1), j = clamp(Math.floor(fj), 0, N - 1), u = fi - i, v = fj - j;
    const A = h(i, j), B = h(i + 1, j), C = h(i, j + 1), D = h(i + 1, j + 1);
    if (((i + j) & 1) === 0) return u >= v ? A + (B - A) * u + (D - B) * v : A + (C - A) * v + (D - C) * u;       // mêmes diagonales que le sol dessiné (cell.js)
    return u + v <= 1 ? A + (B - A) * u + (C - A) * v : D + (C - D) * (1 - u) + (B - D) * (1 - v);
  };
  // pose un objet bas et large (rocher, souche, tronc) sur son point d'appui le plus bas : rien ne dépasse dans le vide sur une pente.
  // w, l : demi-largeur et demi-longueur de l'emprise (l le long de l'axe z du modèle)
  const sit = (x, z, y, w, l, yaw, max) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    let low = y;
    for (const [a, c] of [[-w, -l], [w, -l], [-w, l], [w, l]]) low = Math.min(low, hAt(x + a * cs + c * sn, z - a * sn + c * cs));
    return Math.max(low, y - max);                                              // bord de falaise : on n'enterre pas l'objet en entier
  };
  const near = (x, z, margin) => { const r = nearestRoad(x, z); if (r.d < r.half + margin && roadAllowed(x, z) > 0.2) return true; const s = settlementNear(x, z); return !!(s && settlementWeight(x, z, s) > 0.02); };
  const put = (kind, x, z, y, sx, sy, sz, dy, tint, yaw) => {
    const tp = G_T[kind], m = tp.alt ? tp.alt[Math.floor(gh2(Math.floor(x * 3.1), Math.floor(z * 3.1)) * tp.alt.length)] : tp;     // modèles de la bibliothèque : 3 variantes, choisies par position
    const c = tint ? (m.lib ? gtl(tint) : gt(tint)) : null, lx = x - x0, lz = z - z0;
    if (env.far) { b.add(treeLod(m, kind, true), lx, (env.ground ? Math.min(y, env.ground(lx, lz)) : y) + dy, lz, yaw, sx, sy, c, sz); return; }        // vue lointaine : silhouettes
    // env.vf / env.vl : végétation détaillée / simplifiée, dessinées l'une ou l'autre selon la distance (voir cell.js)
    const small = kind === 'grass' || kind === 'flower';
    if (!env.vf || !(small || LOD_KINDS.has(kind))) { b.add(m, lx, y + dy, lz, yaw, sx, sy, c, sz); return; }
    const q = quarterOf(lx, lz, CELL);
    env.vf[q].add(m, lx, y + dy, lz, yaw, sx, sy, c, sz);
    if (!small) env.vl[q].add(treeLod(m, kind), lx, y + dy, lz, yaw, sx, sy, c, sz);       // herbes et fleurs : invisibles de loin, pas de version lointaine
  };
  // tirages propres à chaque arbre : un arbre écarté (route, maison) ne décale pas les suivants, la vue lointaine retrouve donc les mêmes arbres
  const own = (x, z) => mulberry32((gh2(Math.floor(x * 10), Math.floor(z * 10)) * 4294967296) | 0);
  let count = 0;
  for (let t = 0; t < 70 && count < 38; t++) {                                 // arbres
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), kr = rng(), s = 0.75 + rng() * 0.85, ry = rng() * 6.283;
    if (near(x, z, 6.5) || !ok(x, z)) continue;
    const y = hAt(x, z), hg = y - LIFT;
    if (hg < -9 || hg > 66) continue;
    if (Math.abs(hAt(x + 2, z) - y) / 2 > 0.7) continue;
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (keep > DENS[bi] * 1.25 * density) continue;
    const kind = hg > 38 && bi !== B_DESERT && bi !== B_BADLANDS ? (bi <= B_TAIGA ? 'snowpine' : 'pine') : vegKind(bi, kr);
    const r2 = own(x, z);
    const sc = kind === 'jungle' ? s * 1.15 : (kind === 'cactus' || kind === 'dead' ? 0.7 + r2() * 0.7 : s), syy = sc * (0.9 + r2() * 0.3);
    put(kind, x, z, y, sc, syy, sc, -0.15, kind === 'dead' ? null : leafTint(bi, r2, kind), ry);
    env.circles.push(x, z, (kind === 'jungle' ? 0.8 : 0.55) * sc + 0.1, y + G_T[kind].h * syy);
    count++;
  }
  for (let t = 0, ns = 0; t < 50 && ns < 8; t++) {                             // rivages : palmiers (climats chauds) ou roseaux (autres), juste au-dessus de l'eau
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), s = 0.9 + rng() * 0.6, ry = rng() * 6.283, v = rng();
    if (near(x, z, 6) || !ok(x, z)) continue;
    const y = hAt(x, z);
    if (y < 0.5 || y > 3.4 || Math.abs(hAt(x + 2, z) - y) / 2 > 0.5) continue;
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (bi <= B_TAIGA || keep > 0.4 * density) continue;
    if ((bi === B_JUNGLE || bi === B_SAVANNA || bi === B_DESERT) && v < 0.75) {
      const r2 = own(x, z);
      put('palm', x, z, y, s, s * (0.95 + r2() * 0.3), s, -0.15, leafTint(bi, r2, 'palm'), ry); env.circles.push(x, z, 0.45 * s, y + G_T.palm.h * s); ns++;
    } else if (!env.far) {
      const r2 = own(x, z);
      for (let q = 0; q < 3; q++) put('grass', x + (r2() - 0.5) * 2, z + (r2() - 0.5) * 2, y, 1.1, 2.2 + r2() * 1.2, 1.1, -0.05, leafTint(bi, r2, 'grass'), r2() * 6.283);
      ns++;
    }
  }
  if (env.far) return;
  let nb = 0;
  for (let t = 0; t < 32 && nb < 18; t++) {                                    // buissons
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), s = 0.28 + rng() * 0.3, ry = rng() * 6.283;
    if (near(x, z, 3.5) || !ok(x, z)) continue;
    const y = hAt(x, z), hg = y - LIFT;
    if (hg < -9 || hg > 60) continue;
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (keep > BUSHD[bi] * density) continue;
    put(bi <= B_TAIGA ? 'bushS' : 'bush', x, z, y, s * 1.5, s, s * 1.5, -0.1, bi <= B_TAIGA ? null : leafTint(bi, rng, 'oak'), ry); nb++;
  }
  let nf = 0;
  for (let t = 0; t < 51 && nf < 18; t++) {                                    // fleurs
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), s = 0.9 + rng() * 0.9, ry = rng() * 6.283, ci = Math.floor(rng() * FLOWER_COLORS.length);
    if (near(x, z, 1.5) || !ok(x, z)) continue;
    const y = hAt(x, z), hg = y - LIFT;
    if (hg < -8 || hg > 55) continue;
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (keep > FLOWD[bi] * density) continue;
    put('flower', x, z, y, s, s, s, -0.05, FLOWER_COLORS[ci], ry); nf++;
  }
  let ng = 0;
  for (let t = 0; t < 90 && ng < 58; t++) {                                    // herbes
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), s = 0.8 + rng() * 0.9, ry = rng() * 6.283;
    if (near(x, z, 1.5) || !ok(x, z)) continue;
    const y = hAt(x, z), hg = y - LIFT;
    if (hg < -8 || hg > 50) continue;
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (keep > GRASSD[bi] * density) continue;
    const reed = bi === B_SWAMP ? 2.3 : 1;                                     // marais : roseaux (herbes hautes)
    put('grass', x, z, y, s * (reed > 1 ? 1.1 : 1), s * (0.8 + rng() * 0.6) * reed, s * (reed > 1 ? 1.1 : 1), -0.05, leafTint(bi, rng, 'grass'), ry); ng++;
  }
  let nr = 0;
  for (let t = 0; t < 36 && nr < 14; t++) {                                    // rochers
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), s = 0.7 + rng() * 2.6, ry = rng() * 6.283, sy = 0.55 + rng() * 0.5, sz = 0.8 + rng() * 0.5;
    if (near(x, z, 3.5) || !ok(x, z)) continue;
    const y = hAt(x, z), hg = y - LIFT;
    if (hg < -9) continue;
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (keep > (hg > 35 ? 0.55 : ROCKD[bi]) * Math.max(density, 0.5)) continue;
    const tall = bi === B_BADLANDS ? 1.8 + rng() * 2.4 : 1;                    // badlands : pitons rocheux hauts
    const rk = bi <= B_TAIGA || hg > 38 ? 'rockS' : (bi === B_FOREST || bi === B_JUNGLE || bi === B_SWAMP || bi === B_BIRCH) && keep < 0.02 ? 'rockM' : 'rock';       // neige / mousse / roche nue
    const yr = sit(x, z, y, 0.85 * s, 0.9 * s * sz, ry, 0.6 * s);
    put(rk, x, z, yr, s, s * sy * tall, s * sz, -0.2 * s, leafTint(bi, rng, 'rock'), ry); nr++;
    if (s > 1.4) env.circles.push(x, z, 0.9 * s, yr + Math.max(0.6, 1.5 * sy * tall - 0.2) * s);
  }
  for (let t = 0, nl = 0; t < 30 && nl < 8; t++) {                             // souches et troncs couchés (forêts, taïga, marais)
    const x = x0 + rng() * CELL, z = z0 + rng() * CELL, keep = rng(), pick = rng(), s = 0.8 + rng() * 0.7, ry = rng() * 6.283, kd = rng();
    if (near(x, z, 3.5) || !ok(x, z)) continue;
    const y = hAt(x, z);
    biomeWeights(x, z);
    const bi = roulette(pick);
    if (keep > LOGD[bi] * density) continue;
    const kind = bi <= B_TAIGA ? 'snowstump' : (kd < 0.5 ? 'stump' : 'log');
    const yl = kind === 'log' ? sit(x, z, y, 0.4 * s, 1.5 * s, ry, 0.5 * s) : sit(x, z, y, 0.8 * s, 0.65 * s, ry, 0.4 * s);
    put(kind, x, z, yl, s, s, s, -0.08, null, ry); nl++;
    if (kind === 'stump') env.circles.push(x, z, 0.6 * s, yl + 0.7 * s);
  }
}
