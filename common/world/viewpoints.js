// Belvédères : au bord d'une grande route ou d'une petite, une aire de gravier à plat, tournée vers ce qui mérite d'être vu (un creux, un lac),
// avec garde-corps, bancs, longue-vue, table et lampe. Positions tirées de la carte seule (au plus un par carré de 640 m) ;
// terrain.js aplatit et colore l'aire, cell.js pose le mobilier. assets : aucun (tout en code).
import { hash2, ss } from './noise.js';
import { naturalHeight } from './shape.js';
import { BW } from './relief.js';
import { roadX, roadZ, roadHeight, nearestRoad, settlementNear, roadFeatures, halfWidth, S } from './roads.js';
import { template, box, cyl, lin, shade } from './builder.js';

const G = 640, EDGE = 64;                          // le centre reste à 64 m des bords du carré : un point ne dépend que de SON carré
const U = 14, W0 = -9, W1 = 7.5, FALL = 18;        // aire plate (demi-longueur le long de la route, de w0 à w1 en travers) et raccord
const squares = new Map();

/** Le belvédère du carré (gi, gj), ou null. */
function square(gi, gj) {
  const key = gi + ',' + gj;
  let v = squares.get(key);
  if (v !== undefined) return v;
  const keep = BW.slice();                         // naturalHeight écrit les poids de biome : on les rend tels quels à l'appelant
  v = hash2(gi, gj, 911) < 0.7 ? best(gi, gj) : null;
  BW.set(keep);
  squares.set(key, v);
  if (squares.size > 500) squares.delete(squares.keys().next().value);
  return v;
}

function best(gi, gj) {
  const x0 = gi * G, z0 = gj * G;
  let out = null, top = 13;                        // note minimale : sinon pas de vue, pas de belvédère
  const tryAt = (vertical, idx, t) => {
    const along = (s) => (vertical ? [roadX(idx, s), s] : [s, roadZ(idx, s)]);
    if (Math.abs(t - Math.round(t / S) * S) < 80) return;                                            // pas près d'un carrefour
    const [x, z] = along(t), a = along(t - 2), c = along(t + 2), l = Math.hypot(c[0] - a[0], c[1] - a[1]), tx = (c[0] - a[0]) / l, tz = (c[1] - a[1]) / l;
    const y = roadHeight(x, z), hw = halfWidth(idx);
    for (const side of [1, -1]) {
      const nx = -tz * side, nz = tx * side, cx = x + nx * (hw + 7.5), cz = z + nz * (hw + 7.5);
      if (cx < x0 + EDGE || cx > x0 + G - EDGE || cz < z0 + EDGE || cz > z0 + G - EDGE) continue;
      const at = (d) => naturalHeight(x + nx * d, z + nz * d);
      const here = at(hw + 8);
      if (here < 0.8 || Math.abs(here - y) > 7 || at(26) > y + 1.5 || at(45) > y + 1) continue;          // rien ne bouche la vue
      let sum = 0, water = 0;
      for (const d of [70, 110, 160]) sum += at(d);
      for (const d of [60, 100, 140, 190, 240]) if (at(d) < -0.3) water++;
      const score = y - sum / 3 + water * 4 + y * 0.1;
      if (score <= top) continue;
      if ([-90, -45, 0, 45, 90].some((d) => settlementNear(cx + tx * d, cz + tz * d))) continue;
      if ([-12, 0, 12].some((u) => nearestRoad(cx + tx * u, cz + tz * u).d < hw + 5)) continue;         // pas sur une autre route
      const f = roadFeatures(Math.floor(x / 128), Math.floor(z / 128), 128);
      if ([...f.ramps, ...f.pads].some((r) => Math.hypot(r.x - x, r.z - z) < 45)) continue;
      top = score; out = { x: cx, z: cz, tx, tz, nx, nz, vertical, idx, hw, score };
    }
  };
  for (const vertical of [true, false]) {
    const lo = vertical ? x0 : z0, run = vertical ? z0 : x0;
    for (let idx = Math.floor((lo - 60) / S); idx <= Math.ceil((lo + G + 60) / S); idx++)
      for (let t = run + EDGE; t <= run + G - EDGE; t += 24) tryAt(vertical, idx, t);
  }
  return out;
}

/** Belvédère du carré qui contient (x, z), ou null. */
export const viewpointAt = (x, z) => square(Math.floor(x / G), Math.floor(z / G));
/** Vrai s'il y a un belvédère à moins de r mètres (r ≤ 64). */
export function viewpointNear(x, z, r) {
  for (const a of [-r, r]) for (const c of [-r, r]) { const v = viewpointAt(x + a, z + c); if (v && Math.hypot(v.x - x, v.z - z) < r) return true; }
  return false;
}

/** Écrit dans la forme locale du belvédère v le point (x, z) : u le long de la route, w en s'éloignant d'elle. */
const local = (v, x, z) => [(x - v.x) * v.tx + (z - v.z) * v.tz, (x - v.x) * v.nx + (z - v.z) * v.nz];

/** Poids 0..1 de l'aplatissement en (x, z) : 1 sur l'aire, puis raccord doux au relief sur FALL mètres. */
export function flatten(v, x, z) {
  const [u, w] = local(v, x, z);
  const du = Math.max(0, Math.abs(u) - U), dw = Math.max(0, W0 - w, w - W1), d = Math.hypot(du, dw);
  return d >= FALL ? 0 : 1 - ss(0, FALL, d);
}
/** Part de gravier (0..1) en (x, z) : de la chaussée au garde-corps. */
export function gravel(x, z) {
  const v = viewpointAt(x, z);
  if (!v) return 0;
  const [u, w] = local(v, x, z);
  return w < -8 || w > 8 ? 0 : (1 - ss(10, 16, Math.abs(u))) * (1 - ss(6, 8, w)) * ss(-8, -6.5, w);
}

// ----- mobilier -----------------------------------------------------------------------------------------------------
const WOOD = lin(0x8b6a45), DARK = lin(0x3c3f46), PALE = lin(0xd9d6cc), BROWN = lin(0x6b4a2b), GREEN = lin(0x3f6b4a), BRASS = lin(0xb99a55);
const BENCH = template((b) => {                 // assis face à +z (la vue)
  box(b, 0, 0.42, 0, 1.9, 0.1, 0.55, WOOD); box(b, 0, 0.66, -0.3, 1.9, 0.42, 0.09, shade(WOOD, 1.1));
  for (const x of [-0.8, 0.8]) { box(b, x, 0, 0, 0.12, 0.42, 0.45, DARK); box(b, x, 0.42, -0.3, 0.1, 0.5, 0.07, DARK); }
});
const TABLE = template((b) => {
  box(b, 0, 0.74, 0, 1.8, 0.09, 0.95, WOOD);
  for (const z of [-0.8, 0.8]) box(b, 0, 0.42, z, 1.8, 0.08, 0.32, shade(WOOD, 1.1));
  for (const x of [-0.65, 0.65]) { box(b, x, 0, 0, 0.12, 0.74, 0.5, DARK); box(b, x, 0.34, 0, 0.1, 0.09, 1.8, DARK); }
});
const SCOPE = template((b) => {                 // longue-vue sur pied
  cyl(b, 0, 0, 0, 0.3, 0.22, 0.12, 8, DARK); cyl(b, 0, 0.12, 0, 0.08, 0.08, 1.05, 6, DARK);
  box(b, 0, 1.17, 0.05, 0.34, 0.3, 0.55, BRASS); box(b, 0, 1.23, 0.38, 0.16, 0.16, 0.14, DARK);
});
const SIGN = template((b) => {                  // panneau brun « point de vue » : une montagne et un soleil, lisible des deux côtés
  for (const x of [-0.8, 0.8]) box(b, x, 0, 0, 0.1, 2.5, 0.1, DARK);
  box(b, 0, 1.45, 0, 2, 1.15, 0.08, BROWN);
  for (const z of [0.05, -0.05]) {
    for (let k = 0; k < 4; k++) { box(b, -0.3, 1.6 + k * 0.17, z, 1.0 - k * 0.27, 0.17, 0.02, PALE); box(b, 0.42, 1.6 + k * 0.12, z, 0.72 - k * 0.2, 0.12, 0.02, PALE); }
    box(b, 0.55, 2.22, z, 0.24, 0.24, 0.02, lin(0xf2c318));
  }
});
const BIN = template((b) => { cyl(b, 0, 0, 0, 0.28, 0.33, 0.85, 8, GREEN); cyl(b, 0, 0.85, 0, 0.36, 0.3, 0.1, 8, DARK); });
const LAMP = template((b) => { cyl(b, 0, 0, 0, 0.14, 0.09, 3.2, 6, DARK); box(b, 0, 3.55, 0, 0.55, 0.12, 0.55, DARK); box(b, 0, 3.2, 0, 0.3, 0.35, 0.3, lin(0xcfd8dc)); });
const GLOW = template((b) => box(b, 0, 3.19, 0, 0.34, 0.36, 0.34, [1.6, 1.15, 0.22]));      // bleu < 0,25 : allumé la nuit seulement

/** Pose le mobilier du belvédère dont le centre tombe dans la cellule, et dégage ses abords. floor(lx, lz) = sol dessiné. */
export function makeViewpoints(env, floor) {
  const { b, x0, z0, cell } = env;
  const v = viewpointAt(x0 + cell / 2, z0 + cell / 2), found = new Set(v ? [v] : []);
  for (const a of [-20, cell + 20]) for (const c of [-20, cell + 20]) { const o = viewpointAt(x0 + a, z0 + c); if (o) found.add(o); }
  for (const p of found) {
    if (Math.hypot(p.x - x0 - cell / 2, p.z - z0 - cell / 2) > cell) continue;
    if (env.excl) env.excl.push(p.x, p.z, 17, p.x + p.nx * 14, p.z + p.nz * 14, 11);          // ni arbres devant la vue ni bottes sur l'aire
    if (p.x < x0 || p.x >= x0 + cell || p.z < z0 || p.z >= z0 + cell) continue;
    const yaw = Math.atan2(p.nx, p.nz);                                    // +z local = vers la vue
    const at = (u, w) => { const x = p.x + p.tx * u + p.nx * w, z = p.z + p.tz * u + p.nz * w; return [x - x0, floor(x - x0, z - z0), z - z0]; };
    const put = (tpl, u, w, turn = 0, r = 0, top = 1.2) => {
      const [x, y, z] = at(u, w);
      b.add(tpl, x, y, z, yaw + turn);
      if (r && env.circles) env.circles.push(x + x0, z + z0, r, y + top);
      return [x, y, z];
    };
    // garde-corps : poteaux et deux lisses, côté vue et aux deux bouts
    const run = (u0, w0, u1, w1) => {
      const n = Math.max(1, Math.round(Math.hypot(u1 - u0, w1 - w0) / 2.2));
      let last = null;
      for (let i = 0; i <= n; i++) {
        const q = at(u0 + ((u1 - u0) * i) / n, w0 + ((w1 - w0) * i) / n);
        box(b, q[0], q[1] - 0.1, q[2], 0.16, 1.16, 0.16, WOOD, yaw);
        if (last) for (const h of [0.55, 0.96]) rail(b, last, q, h);
        last = q;
      }
      if (env.circles) for (let i = 0, m = Math.ceil(Math.hypot(u1 - u0, w1 - w0) / 1.1); i <= m; i++) {
        const q = at(u0 + ((u1 - u0) * i) / m, w0 + ((w1 - w0) * i) / m);
        env.circles.push(q[0] + x0, q[2] + z0, 0.3, q[1] + 1.05);
      }
    };
    run(-11.5, 6, 11.5, 6); run(-11.5, 6, -11.5, 1.5); run(11.5, 6, 11.5, 1.5);
    put(BENCH, -6.5, 4.4, 0, 0.8, 1); put(BENCH, 3.2, 4.4, 0, 0.8, 1); put(SCOPE, -1.6, 5.1, 0, 0.35, 1.5);
    put(TABLE, 8.2, 2.4, 0.25, 1, 0.9); put(BIN, -9.6, 4.6, 0, 0.4, 0.95); put(SIGN, -10.6, -2.6, 0.5, 0.9, 2.5);
    const [lx, ly, lz] = put(LAMP, 10.6, 4.9, 0, 0.25, 3.6);
    if (env.win) env.win.add(GLOW, lx, ly, lz, yaw);
  }
}
// une lisse de bois d'un poteau à l'autre, à la hauteur h (elle suit la pente)
function rail(b, a, c, h) {
  const dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * 0.05, sz = (dx / l) * 0.05;
  const P = (q, s, y) => [q[0] + sx * s, q[1] + h + y, q[2] + sz * s];
  const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + h, (a[2] + c[2]) / 2];
  const col = shade(WOOD, 1.15);
  b.quadOut(P(a, 1, 0.07), P(c, 1, 0.07), P(c, -1, 0.07), P(a, -1, 0.07), shade(col, 1.15), mid);
  for (const s of [1, -1]) b.quadOut(P(a, s, -0.07), P(c, s, -0.07), P(c, s, 0.07), P(a, s, 0.07), col, mid);
}
