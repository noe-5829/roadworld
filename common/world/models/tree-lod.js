// Versions très légères des arbres et buissons, pour les cellules éloignées de la caméra (50 à 60 triangles au lieu de 500 à 2 700).
// Fabriquées à la volée à partir du modèle lui-même (bibliothèque ou code) : on le tranche à plusieurs hauteurs pour garder sa silhouette
// et ses couleurs, puis on reconstruit un tronc à 3 pans et un houppier à 6 pans.
import { template } from '../builder.js';

/** Espèces remplacées au loin. Les autres (rochers, souches, cactus, arbres morts) restent telles quelles : rares ou déjà légères. */
export const LOD_KINDS = new Set(['oak', 'birch', 'pine', 'snowpine', 'jungle', 'acacia', 'palm', 'willow', 'bush', 'bushS']);
const SLICES = 24;

// section du modèle à la hauteur Y : centre, rayon (90e centile) et couleur moyenne
function slice(t, Y) {
  const P = t.pos, C = t.col, pts = [];
  let sx = 0, sz = 0, len = 0, r = 0, g = 0, b = 0;
  for (let i = 0; i < t.n; i += 3) {
    const q = [];
    for (let e = 0; e < 3; e++) {
      const a = (i + e) * 3, c = (i + (e + 1) % 3) * 3, ya = P[a + 1], yc = P[c + 1];
      if ((ya - Y) * (yc - Y) < 0) { const k = (Y - ya) / (yc - ya); q.push(P[a] + (P[c] - P[a]) * k, P[a + 2] + (P[c + 2] - P[a + 2]) * k); }
    }
    if (q.length !== 4) continue;
    const l = Math.hypot(q[2] - q[0], q[3] - q[1]) + 1e-6;
    sx += (q[0] + q[2]) / 2 * l; sz += (q[1] + q[3]) / 2 * l; len += l;
    for (let v = 0; v < 3; v++) { const o = (i + v) * 3; r += C[o] * l / 3; g += C[o + 1] * l / 3; b += C[o + 2] * l / 3; }
    pts.push(q[0], q[1], q[2], q[3]);
  }
  if (!len) return null;
  const x = sx / len, z = sz / len, d = [];
  for (let i = 0; i < pts.length; i += 2) d.push(Math.hypot(pts[i] - x, pts[i + 1] - z));
  d.sort((u, v) => u - v);
  return { y: Y, x, z, r: d[Math.floor((d.length - 1) * 0.9)], c: [r / len, g / len, b / len] };
}

function lathe(b, rings, sides, bottom, top) {
  const at = (q, i) => { const a = i / sides * 6.2832; return [q.x + Math.cos(a) * q.r, q.y, q.z + Math.sin(a) * q.r]; };
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  for (let i = 0; i < sides; i++) {
    const first = rings[0], last = rings[rings.length - 1];
    b.triOut([first.x, bottom, first.z], at(first, i), at(first, i + 1), first.c, [first.x, first.y + 0.1, first.z]);
    for (let k = 0; k + 1 < rings.length; k++) {
      const p = rings[k], q = rings[k + 1], inside = [(p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2];
      b.quadOut(at(p, i), at(p, i + 1), at(q, i + 1), at(q, i), mid(p.c, q.c), inside);
    }
    b.triOut(at(last, i), at(last, i + 1), [last.x, top, last.z], last.c, [last.x, last.y - 0.1, last.z]);
  }
}

function make(t, bush, far) {
  let top = 0;
  for (let i = 1; i < t.n * 3; i += 3) if (t.pos[i] > top) top = t.pos[i];
  const s = [];
  for (let k = 0; k < SLICES; k++) { const q = slice(t, top * (k + 0.5) / SLICES); if (q) s.push(q); }
  if (s.length < 3) return t;
  const rmax = Math.max(...s.map((q) => q.r));
  // début du houppier : première tranche nettement plus large que le pied
  let start = 0;
  if (!bush) {
    const foot = s[0].r;
    start = s.findIndex((q) => q.r > Math.max(foot * 1.8, rmax * 0.3));
    if (start < 0) start = 0;
  }
  const crown = s.slice(start), n = Math.min(bush || far ? 2 : 4, crown.length), rings = [];
  for (let k = 0; k < n; k++) {                                  // un anneau par tronçon du houppier : rayon entre la moyenne et le maximum (silhouette arrondie)
    const part = crown.slice(Math.floor(k * crown.length / n), Math.floor((k + 1) * crown.length / n));
    const av = (f) => part.reduce((a, q) => a + f(q), 0) / part.length;
    const r = (av((q) => q.r) + Math.max(...part.map((q) => q.r))) / 2;
    rings.push({ x: av((q) => q.x), y: av((q) => q.y), z: av((q) => q.z), r: r * 0.9, c: [av((q) => q.c[0]), av((q) => q.c[1]), av((q) => q.c[2])] });
  }
  return template((b) => {
    if (start > 0) {
      const f = s[0], h = s[start].y, r = Math.max(0.08, f.r * 0.8);
      for (let i = 0; i < 3; i++) {
        const a0 = i / 3 * 6.2832, a1 = (i + 1) / 3 * 6.2832, p = (a, y) => [f.x + Math.cos(a) * r, y, f.z + Math.sin(a) * r];
        b.quadOut(p(a0, 0), p(a1, 0), p(a1, h), p(a0, h), f.c, [f.x, h / 2, f.z]);
      }
    }
    const step = top / SLICES;
    lathe(b, rings, bush || far ? 5 : 6, Math.max(0, crown[0].y - step / 2), top);
  });
}

const cache = new WeakMap(), farCache = new WeakMap(), houseCache = new WeakMap();
/** Gabarit léger du modèle `t` (calculé une fois). Rend `t` si le modèle est déjà assez simple. `far` : encore plus léger (≈ 26 triangles), pour la vue lointaine. */
export function treeLod(t, kind, far = false) {
  const c = far ? farCache : cache;
  let l = c.get(t);
  if (!l) {
    const bush = kind === 'bush' || kind === 'bushS';
    l = t.n / 3 <= (bush || far ? 24 : 70) ? t : make(t, bush, far);
    c.set(t, l);
  }
  return l;
}

/** Silhouette d'un bâtiment (murs + toit à deux pans, 14 triangles) aux dimensions et couleurs moyennes du modèle. */
export function houseLod(t) {
  let l = houseCache.get(t);
  if (l) return l;
  const P = t.pos, C = t.col;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0;
  for (let i = 0; i < t.n * 3; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); h = Math.max(h, P[i + 1]); }
  const sum = [[0, 0, 0, 0], [0, 0, 0, 0]];                                // couleurs pondérées par la surface : murs, toit
  for (let i = 0; i < t.n; i += 3) {
    const a = i * 3, b = a + 3, c = a + 6, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), s = sum[(P[a + 1] + P[b + 1] + P[c + 1]) / 3 > h * 0.55 ? 1 : 0];
    for (let k = 0; k < 3; k++) s[k] += area * (C[a + k] + C[b + k] + C[c + k]) / 3;
    s[3] += area;
  }
  const [wall, roof] = sum.map((s) => [s[0] / (s[3] || 1), s[1] / (s[3] || 1), s[2] / (s[3] || 1)]);
  const ix = (x1 - x0) * 0.08, iz = (z1 - z0) * 0.08, ax = x0 + ix, bx = x1 - ix, az = z0 + iz, bz = z1 - iz, e = h * 0.55, mx = (ax + bx) / 2, mz = (az + bz) / 2, top = h * 0.92;
  l = template((m) => {
    const inside = [mx, e * 0.5, mz], along = bx - ax >= bz - az;          // faîtage dans la plus grande longueur
    const q = (a, b, c, d, col) => m.quadOut(a, b, c, d, col, inside);
    q([ax, 0, az], [bx, 0, az], [bx, e, az], [ax, e, az], wall); q([ax, 0, bz], [bx, 0, bz], [bx, e, bz], [ax, e, bz], wall);
    q([ax, 0, az], [ax, 0, bz], [ax, e, bz], [ax, e, az], wall); q([bx, 0, az], [bx, 0, bz], [bx, e, bz], [bx, e, az], wall);
    const r1 = along ? [ax, top, mz] : [mx, top, az], r2 = along ? [bx, top, mz] : [mx, top, bz];
    if (along) { q([ax, e, az], [bx, e, az], r2, r1, roof); q([ax, e, bz], [bx, e, bz], r2, r1, roof); m.triOut([ax, e, az], [ax, e, bz], r1, wall, inside); m.triOut([bx, e, az], [bx, e, bz], r2, wall, inside); }
    else { q([ax, e, az], [ax, e, bz], r2, r1, roof); q([bx, e, az], [bx, e, bz], r2, r1, roof); m.triOut([ax, e, az], [bx, e, az], r1, wall, inside); m.triOut([ax, e, bz], [bx, e, bz], r2, wall, inside); }
  });
  houseCache.set(t, l);
  return l;
}

const NOTHING = template(() => {});
/** Modèles vus de loin, pour dessiner un village en silhouette avec le même code que de près (mêmes tirages au hasard, mêmes emplacements). */
export function farModels(models) {
  return {
    ready: models.ready,
    has: (n) => models.has(n),
    get(n) {
      const t = models.get(n);
      if (!t) return null;
      let l;
      if (/^lib_(oak|birch)_|^(gardenTree|oak|tree)$/.test(n)) l = treeLod(t, 'oak', true);
      else if (/house|inn|smith|mill|barn|stable|sawmill|gazebo/i.test(n)) l = houseLod(t);
      else l = NOTHING;                                                    // puits, tonneaux, lampadaires : invisibles de loin
      return { ...l, w: t.w, h: t.h, d: t.d };
    },
  };
}
