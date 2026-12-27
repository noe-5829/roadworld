// Terrains libres de la ville (le long des deux grandes routes, qui serpentent entre les îlots) : sol pavé qui suit la courbe,
// raccord des rues à l'avenue, parkings, jardins, placettes à fontaine, kiosques, arbres et lampadaires d'alignement.
// Tout est construit en code dans la géométrie de la cellule ; chaque élément n'est posé que par la cellule qui contient son centre,
// et le tirage ne dépend que de sa position : la ville est la même quelle que soit la cellule chargée en premier.
import { box, blob, template } from '../builder.js';
import { roadX, roadZ, nearestRoad, S } from '../roads.js';
import { hash2 } from '../noise.js';
import { quarterOf } from '../models/tree-lod.js';

const G = (c) => [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];
const SIDE = G([0.45, 0.45, 0.43]), ASPH = G([0.15, 0.16, 0.17]), PARKING = G([0.22, 0.23, 0.25]), GRASS = G([0.26, 0.5, 0.2]), PALE = G([0.62, 0.59, 0.53]);
const WHITE = G([0.85, 0.85, 0.82]), STONE = G([0.66, 0.65, 0.62]), WATER = G([0.25, 0.55, 0.75]), WOOD = G([0.45, 0.3, 0.18]), POLE = G([0.2, 0.22, 0.25]), LAMP = G([1, 0.85, 0.5]);
const PAINT = [[0.85, 0.2, 0.18], [0.2, 0.4, 0.75], [0.9, 0.9, 0.88], [0.25, 0.27, 0.3], [0.95, 0.72, 0.15], [0.3, 0.6, 0.4], [0.6, 0.62, 0.66]].map(G);
const ROOF = [[0.82, 0.25, 0.22], [0.2, 0.5, 0.62], [0.9, 0.7, 0.2]].map(G);
const FLOWER = [[0.9, 0.3, 0.35], [0.95, 0.8, 0.25], [0.75, 0.5, 0.9]].map(G);
const HC = 5.6;                                   // le pavé s'arrête au bord de la chaussée
const CLEAR = 12.5;                               // distance mini d'un aménagement à l'axe d'une grande route

let TREE = null, TREE_LOW = null, CAR = null, CAR_LOW = null;                   // entiers près de la caméra, simplifiés au-delà
function templates() {
  if (TREE) return;
  TREE = template((b) => {                                                         // arbre d'alignement léger (≈ 50 triangles)
    box(b, 0, 0, 0, 0.32, 2.4, 0.32, WOOD);
    blob(b, 0, 3.4, 0, 1.5, 1.35, 1.5, G([0.27, 0.52, 0.22]), 3, 0.2);
    blob(b, 0.4, 4.5, -0.2, 1.0, 0.95, 1.0, G([0.33, 0.6, 0.26]), 7, 0.2);
  });
  CAR = template((b) => {                                                          // voiture à l'arrêt (40 triangles), peinte par la teinte
    const body = [0.8, 0.8, 0.8], dark = [0.012, 0.012, 0.014], glass = [0.03, 0.045, 0.07];
    box(b, 0, 0.05, 1.3, 1.95, 0.6, 0.7, dark); box(b, 0, 0.05, -1.3, 1.95, 0.6, 0.7, dark);
    box(b, 0, 0.38, 0, 1.85, 0.62, 4.1, body);
    box(b, 0, 1.0, -0.2, 1.7, 0.55, 2.1, glass, 0, body);
  });
  TREE_LOW = template((b) => blob(b, 0.1, 3.8, 0, 1.7, 1.9, 1.7, G([0.29, 0.55, 0.23]), 3, 0.1));
  CAR_LOW = template((b) => box(b, 0, 0.15, 0, 1.85, 1.25, 4.1, [0.6, 0.6, 0.6]));
}

/** Partie du polygone [[x, z]…] où f ≥ 0 (f linéarisée sur chaque côté). */
function clip(poly, f) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k], q = poly[(k + 1) % poly.length], a = f(p[0], p[1]), c = f(q[0], q[1]);
    if (a >= 0) out.push(p);
    if ((a >= 0) !== (c >= 0)) { const t = a / (a - c); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

export function openSpace(env, s) {
  templates();
  const { b, win, x0, z0, cell } = env;
  let y = s.h;                                                                     // relevé le temps d'aménager un lot posé sur une dalle
  const i = Math.round(s.x / S), j = Math.round(s.z / S);                          // les deux grandes routes de la ville
  const inC = (x, z) => x >= x0 && x < x0 + cell && z >= z0 && z < z0 + cell;
  // par quart de cellule, comme les arbres : `fine` n'est dessiné que de près, `low` le remplace au loin (voir index.js, treeDistance)
  const fine = (x, z) => (env.vf ? env.vf[quarterOf(x - x0, z - z0, cell)] : env.b);
  const low = (x, z) => env.vl && env.vl[quarterOf(x - x0, z - z0, cell)];
  const both = (near, far, x, h, z, yaw, sc, tint) => {
    fine(x, z).add(near, x - x0, h, z - z0, yaw, sc, sc, tint);
    const l = low(x, z); if (l) l.add(far, x - x0, h, z - z0, yaw, sc, sc, tint);
  };
  const poly = (pts, off, col, to = b) => {
    const yy = y + off;
    for (let k = 1; k + 1 < pts.length; k++) {
      const a = pts[0], c = pts[k], d = pts[k + 1];
      to.triOut([a[0] - x0, yy, a[1] - z0], [c[0] - x0, yy, c[1] - z0], [d[0] - x0, yy, d[1] - z0], col, [a[0] - x0, yy - 5, a[1] - z0]);
    }
  };
  const rect = (cx, cz, w, d) => [[cx - w / 2, cz - d / 2], [cx - w / 2, cz + d / 2], [cx + w / 2, cz + d / 2], [cx + w / 2, cz - d / 2]];
  const quad = (cx, cz, w, d, off, col, to) => poly(rect(cx, cz, w, d), off, col, to);
  // rectangle privé des chaussées : un morceau de chaque côté de chaque route
  const offRoad = (pts, half, off, col) => {
    for (const a of [1, -1]) {
      const p = clip(pts, (x, z) => a * (x - roadX(i, z)) - half);
      if (p.length < 3) continue;
      for (const c of [1, -1]) { const q = clip(p, (x, z) => c * (z - roadZ(j, x)) - half); if (q.length > 2) poly(q, off, col); }
    }
  };
  const pave = (ax, az, w, d) => {
    if (w > 16.5 || d > 16.5) {                                                    // en carreaux de 16 m au plus
      const nx = Math.ceil(w / 16), nz = Math.ceil(d / 16);
      for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) pave(ax + (a + 0.5) * w / nx - w / nx / 2, az + (c + 0.5) * d / nz - d / nz / 2, w / nx, d / nz);
      return;
    }
    const cx = ax + w / 2, cz = az + d / 2;
    if (!inC(cx, cz)) return;
    if (nearestRoad(cx, cz).d > Math.hypot(w, d) / 2 + HC + 1) quad(cx, cz, w, d, 0.1, SIDE);
    else for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) offRoad(rect(ax + (a + 0.5) * w / 2, az + (c + 0.5) * d / 2, w / 2, d / 2), HC, 0.1, SIDE);   // tronçons courts : le bord suit la courbe
  };
  const tree = (x, z, sc) => { both(TREE, TREE_LOW, x, y + 0.1, z, hash2(Math.round(x), Math.round(z), 3) * 6.28, sc); env.circles.push(x, z, 0.3 * sc, y + 5 * sc); };
  const block = (x, z, w, h, d, col, off = 0.1, top = null, to = b) => box(to, x - x0, y + off, z - z0, w, h, d, col, 0, top);
  const small = (x, z, w, h, d, col, off = 0.1) => block(x, z, w, h, d, col, off, null, fine(x, z));    // petit mobilier : de près seulement

  // ----- les aménagements (w×d autour de (x, z), h() = tirage stable de l'emplacement) ----------------------------------
  const parking = (x, z, w, d, h, turn) => {
    quad(x, z, w, d, 0.12, PARKING);
    const len = turn ? d : w, depth = turn ? w : d, n = Math.floor((len - 0.6) / 2.6);
    const at = (u, v) => (turn ? [x + v, z + u] : [x + u, z + v]);
    for (const side of [-1, 1]) {
      for (let k = 0; k <= n; k++) { const [px, pz] = at(-n * 1.3 + k * 2.6, side * (depth / 2 - 2.5)); quad(px, pz, turn ? 4.4 : 0.14, turn ? 0.14 : 4.4, 0.135, WHITE, fine(px, pz)); }
      for (let k = 0; k < n; k++) {
        if (h(20 + k + (side > 0 ? 8 : 0)) > 0.4) continue;
        const [px, pz] = at(-n * 1.3 + (k + 0.5) * 2.6, side * (depth / 2 - 2.5)), yaw = (turn ? Math.PI / 2 : 0) + (h(40 + k) < 0.5 ? Math.PI : 0);
        both(CAR, CAR_LOW, px, y + 0.1, pz, yaw, 1, PAINT[Math.floor(h(60 + k + side) * PAINT.length) % PAINT.length]);
        env.boxes.push(px, pz, turn ? 2.1 : 0.95, turn ? 0.95 : 2.1, y + 1.7);
      }
    }
  };
  const garden = (x, z, w, d, h) => {
    quad(x, z, w, d, 0.13, GRASS);
    for (const k of [-1, 1]) { small(x, z + k * (d / 2 - 0.15), w, 0.22, 0.3, STONE); small(x + k * (w / 2 - 0.15), z, 0.3, 0.22, d - 0.6, STONE); }
    const n = 2 + Math.floor(h(5) * 3);
    for (let k = 0; k < n; k++) tree(x + (k % 2 ? 1 : -1) * w * (0.14 + 0.18 * h(6 + k)), z + (k < 2 ? 1 : -1) * d * (0.14 + 0.18 * h(11 + k)), 0.85 + h(16 + k) * 0.5);
    quad(x + (h(2) - 0.5) * 2, z + (h(3) - 0.5) * 2, 2.2, 2.2, 0.15, FLOWER[Math.floor(h(4) * 3) % 3], fine(x, z));
  };
  const bench = (x, z, turn, back) => {
    small(x, z, turn ? 0.6 : 2, 0.45, turn ? 2 : 0.6, WOOD);
    small(x + (turn ? back * 0.28 : 0), z + (turn ? 0 : back * 0.28), turn ? 0.12 : 2, 0.95, turn ? 2 : 0.12, WOOD);
    env.circles.push(x, z, 0.8, y + 1.1);
  };
  const plaza = (x, z, w, d, h) => {
    quad(x, z, w, d, 0.12, PALE); quad(x, z, w * 0.6, d * 0.6, 0.13, SIDE);
    block(x, z, 4, 0.6, 4, STONE, 0.1, WATER);                                     // bassin
    block(x, z, 0.5, 1.8, 0.5, STONE); block(x, z, 1.5, 0.22, 1.5, STONE, 1.6, WATER);
    env.boxes.push(x, z, 2, 2, y + 0.8);
    bench(x, z - d / 2 + 1.2, false, -1); bench(x, z + d / 2 - 1.2, false, 1);
    for (const k of [-1, 1]) if (h(7 + k) < 0.75) tree(x + k * (w / 2 - 1.6), z, 0.9);
  };
  const kiosk = (x, z, w, d, h) => {
    quad(x, z, w, d, 0.12, PALE);
    const roof = ROOF[Math.floor(h(8) * 3) % 3];
    block(x - 2, z - 2.5, 4, 2.8, 3, WHITE); block(x - 2, z - 2.5, 4.8, 0.3, 3.8, roof, 2.9);
    env.boxes.push(x - 2, z - 2.5, 2, 1.5, y + 3.2);
    const lx = x - 2 - x0, lz = z - 1 - z0 + 0.06;                                 // vitrine éclairée la nuit
    win.quadOut([lx - 1.5, y + 1.1, lz], [lx + 1.5, y + 1.1, lz], [lx + 1.5, y + 2.4, lz], [lx - 1.5, y + 2.4, lz], [1.6, 1.35, 0.9], [lx, y + 1.1, lz - 3]);
    for (const [dx, dz] of [[3, -1], [-2.5, 3], [2, 3.2]]) {                        // tables à parasol
      small(x + dx, z + dz, 0.9, 0.75, 0.9, STONE); small(x + dx, z + dz, 0.1, 2.3, 0.1, POLE);
      blob(b, x + dx - x0, y + 2.45, z + dz - z0, 1.35, 0.4, 1.35, roof, 1, 0.06);
      env.circles.push(x + dx, z + dz, 0.7, y + 1);
    }
  };
  /** Un aménagement dans le rectangle w×d, rogné au besoin du côté des grandes routes. */
  const slot = (cx, cz, w, d, lift = 0) => {
    let ax = cx - w / 2, bx = cx + w / 2, az = cz - d / 2, bz = cz + d / 2;
    for (const t of [az, cz, bz]) { const r = roadX(i, t); if (cx > r) ax = Math.max(ax, r + CLEAR); else bx = Math.min(bx, r - CLEAR); }
    for (const t of [ax, cx, bx]) { const r = roadZ(j, t); if (cz > r) az = Math.max(az, r + CLEAR); else bz = Math.min(bz, r - CLEAR); }
    w = bx - ax; d = bz - az;
    if (w < 6 || d < 6) return;
    cx = (ax + bx) / 2; cz = (az + bz) / 2;
    if (!inC(cx, cz)) return;
    for (const a of [-0.5, 0, 0.5]) for (const c of [-0.5, 0, 0.5]) if (nearestRoad(cx + a * w, cz + c * d).d < CLEAR - 1) return;
    const h = (k) => hash2(Math.round(cx), Math.round(cz), s.seed + k), kind = h(1), narrow = Math.min(w, d) < 9.8;
    y = s.h + lift;
    if (kind < 0.42 && Math.max(w, d) >= 9.8) parking(cx, cz, w, d, h, narrow ? w > d : h(9) < 0.5);
    else if (narrow || (kind >= 0.42 && kind < 0.74)) garden(cx, cz, w, d, h);
    else if (kind < 0.88) plaza(cx, cz, w, d, h);
    else kiosk(cx, cz, w, d, h);
    y = s.h;
  };

  return {
    slot,
    /** Rectangle sans dalle (une grande route le traverse) : pavé puis aménagements, sauf sur les immeubles déjà posés (built : centres, demi-côté 14). */
    region(ax, az, bx, bz, built) {
      const w = bx - ax, d = bz - az, nx = Math.round(w / 16), nz = Math.round(d / 16), sw = w / nx, sd = d / nz;
      pave(ax, az, w, d);
      for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) {
        const cx = ax + (a + 0.5) * sw, cz = az + (c + 0.5) * sd;
        if (built.some(([ux, uz]) => Math.abs(cx - ux) < 14 + sw / 2 - 1 && Math.abs(cz - uz) < 14 + sd / 2 - 1)) continue;
        slot(cx, cz, sw - 2.2, sd - 2.2);
      }
    },
    /** Les rues est-ouest (z = s.z + v) rejoignent l'avenue : elles s'arrêtaient à 28 m de son axe. */
    connectors(vs) {
      for (const v of vs) for (let k = 0; k < 14; k++) {
        const cx = s.x - 28 + (k + 0.5) * 4, cz = s.z + v;
        if (!inC(cx, cz)) continue;
        for (const a of [1, -1]) { const p = clip(rect(cx, cz, 4, 16), (x, z) => a * (x - roadX(i, z)) - 5.2); if (p.length > 2) poly(p, 0.12, ASPH); }
      }
    },
    /** Arbres et lampadaires le long des deux grandes routes, hors carrefours et débouchés de rues. */
    verges(us, vs) {
      for (const vertical of [true, false]) for (let k = -29; k <= 29; k++) for (const side of [-1, 1]) {
        const t = k * 12 + 6;
        const x = vertical ? roadX(i, s.z + t) + side * 10 : s.x + t, z = vertical ? s.z + t : roadZ(j, s.x + t) + side * 10;
        if (!inC(x, z)) continue;
        const rel = vertical ? z - s.z : x - s.x;
        if ((vertical ? vs : us).some((q) => Math.abs(rel - q) < 11)) continue;    // débouché de rue
        if (Math.abs(vertical ? z - roadZ(j, x) : x - roadX(i, z)) < 18) continue; // carrefour des deux grandes routes
        if (((k % 3) + 3) % 3 === 0) {
          block(x, z, 0.18, 5.4, 0.18, POLE); block(x, z, vertical ? 0.9 : 0.35, 0.22, vertical ? 0.35 : 0.9, LAMP, 5.5);
          env.circles.push(x, z, 0.3, y + 5.6); env.lamps.push(x, y + 0.1, z);
        } else tree(x, z, 0.8);
      }
    },
  };
}
