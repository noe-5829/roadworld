// Versions très légères des arbres et buissons, pour les cellules éloignées de la caméra (50 à 60 triangles au lieu de 500 à 2 700).
// Fabriquées à la volée à partir du modèle lui-même (bibliothèque ou code) : on le tranche à plusieurs hauteurs pour garder sa silhouette
// et ses couleurs, puis on reconstruit un tronc à 3 pans et un houppier à 6 pans.
import { template, lin } from '../builder.js';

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

// ----- maisons et objets à mi-distance : les petites pièces deviennent de simples blocs -----------------------------
const SMALL = 0.8, TINY = 0.25, THIN = 0.12, midCache = new WeakMap();
/** Gabarit `t` vu de loin : chaque morceau (triangles reliés entre eux) de moins de 80 cm (pierre, carreau, poignée) ne garde que ses faces
 *  tournées vers l'extérieur, à sa couleur (2 à 6 triangles), ou disparaît sous 25 cm. Rend `t` si le gain est faible. */
export function midLod(t) {
  let l = midCache.get(t);
  if (l) return l;
  const P = t.pos, C = t.col, tri = t.n / 3, up = Array.from({ length: tri }, (_, i) => i), seen = new Map();
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < t.n; i++) {                                // deux triangles qui partagent un sommet (à 5 mm) sont du même morceau
    const k = Math.round(P[i * 3] * 200) + ',' + Math.round(P[i * 3 + 1] * 200) + ',' + Math.round(P[i * 3 + 2] * 200), f = (i / 3) | 0;
    if (seen.has(k)) up[find(f)] = find(seen.get(k)); else seen.set(k, f);
  }
  const parts = new Map();                                       // boîte, couleur moyenne (pondérée par la surface) et triangles de chaque morceau
  for (let f = 0; f < tri; f++) {
    const r = find(f), a = f * 9, b = a + 3, c = a + 6;
    let p = parts.get(r);
    if (!p) parts.set(r, p = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], col: [0, 0, 0], area: 0, tris: [] });
    for (let v = 0; v < 9; v++) { const k = v % 3; if (P[a + v] < p.lo[k]) p.lo[k] = P[a + v]; if (P[a + v] > p.hi[k]) p.hi[k] = P[a + v]; }
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    for (let k = 0; k < 3; k++) p.col[k] += area * (C[a + k] + C[b + k] + C[c + k]) / 3;
    p.area += area; p.tris.push(f);
  }
  let mx = 0, mz = 0, whole = 0;                                  // centre et taille du modèle : « vers l'extérieur » = à l'opposé du centre
  { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, h = 0; for (const p of parts.values()) { x0 = Math.min(x0, p.lo[0]); x1 = Math.max(x1, p.hi[0]); z0 = Math.min(z0, p.lo[2]); z1 = Math.max(z1, p.hi[2]); h = Math.max(h, p.hi[1]); } mx = (x0 + x1) / 2; mz = (z0 + z1) / 2; whole = Math.max(x1 - x0, z1 - z0, h); }
  const keep = [];
  const blocks = template((m) => {
    for (const { lo: [x0, y0, z0], hi: [x1, y1, z1], col, area, tris } of parts.values()) {
      const w = x1 - x0, h = y1 - y0, d = z1 - z0, size = Math.max(w, h, d);
      if (size >= SMALL) { keep.push(...tris); continue; }
      if (size < TINY) continue;
      const c = col.map((v) => v / (area || 1)), inside = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], solo = whole < 1.2;   // tonneau, caisse : visibles de partout
      const faces = [];
      if (Math.min(d, h) >= THIN) { if (solo || inside[0] >= mx) faces.push([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]); if (solo || inside[0] < mx) faces.push([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]); }
      if (Math.min(w, h) >= THIN) { if (solo || inside[2] >= mz) faces.push([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]); if (solo || inside[2] < mz) faces.push([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]); }
      if (Math.min(w, d) >= 0.3) faces.push([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]);
      if (!faces.length || faces.length * 2 >= tris.length) { keep.push(...tris); continue; }       // déjà aussi léger : inchangé
      for (const [p, q, r, u] of faces) m.quadOut(p, q, r, u, c, inside);
    }
  });
  const n = keep.length * 3 + blocks.n;
  if (n / 3 > tri * 0.9) l = t;
  else {
    const join = (src, more) => { const out = new src.constructor(n * 3); keep.forEach((f, j) => out.set(src.subarray(f * 9, f * 9 + 9), j * 9)); out.set(more, keep.length * 9); return out; };
    l = { n, pos: join(P, blocks.pos), nor: join(t.nor, blocks.nor), col: join(C, blocks.col) };
  }
  midCache.set(t, l);
  return l;
}

/** Quart d'une cellule (ordre tournant : les quarts qui se suivent se touchent). */
export const quarterOf = (lx, lz, cell) => (lz < cell / 2 ? (lx < cell / 2 ? 0 : 1) : (lx < cell / 2 ? 3 : 2));

/** Pose un modèle de la bibliothèque dans la cellule `env` (coordonnées locales). Près de la caméra : entier ; au loin : sans ses petites pièces
 *  (même découpage par quarts que les arbres). Dans la vue lointaine (pas de `env.vf`) : posé tel quel. */
export function placeModel(env, t, x, y, z, yaw = 0, sc = 1, tint = null, name = '') {
  if (env.vf && env.win) {                                        // vitres allumées (cellules proches seulement)
    const p = panes(t, Math.abs(Math.floor((env.x0 + x) * 7 + (env.z0 + z) * 13)), /house[34]$/.test(name));
    if (p) env.win.add(p, x, y, z, yaw, sc, sc);
  }
  const mid = env.vf && midLod(t);
  if (!mid || mid === t) { env.b.add(t, x, y, z, yaw, sc, sc, tint); return; }
  const q = quarterOf(x, z, env.cell);
  env.vf[q].add(t, x, y, z, yaw, sc, sc, tint);
  env.vl[q].add(mid, x, y, z, yaw, sc, sc, tint);
}

// ----- fenêtres allumées la nuit ------------------------------------------------------------------------------------
// Une copie des vitres (couleur 747474 dans la bibliothèque) part dans le maillage des fenêtres. Son bleu < 0,25 la marque « visible la nuit seulement »
// (index.js) : de jour, rien ne change. Les maisons de pierre sans vitre reçoivent jusqu'à deux petites fenêtres sur un pan de mur plat.
const GLASS = lin(0x747474)[0], WARM = [1, 0.8, 0.24], VARIANTS = 4, paneCache = new WeakMap();
const lit = (i, v) => { const h = Math.sin((i + 1) * 12.9898 + v * 78.233) * 43758.5453; return h - Math.floor(h) < 0.7; };

// premier mur touché en venant de l'extérieur, à la hauteur y et à l'abscisse u du côté `side` (0 : façade +z, 1 : +x, 2 : -x) ; rend sa distance au centre
function wallAt(t, side, u, y) {
  const P = t.pos, ax = side === 0 ? 0 : 2, dz = side === 0 ? 2 : 0, sg = side === 2 ? -1 : 1;
  let best = -1e9;
  for (let f = 0; f < t.n * 3; f += 9) {
    const u0 = P[f + ax], v0 = P[f + 1], u1 = P[f + 3 + ax], v1 = P[f + 4], u2 = P[f + 6 + ax], v2 = P[f + 7];
    const det = (v1 - v2) * (u0 - u2) + (u2 - u1) * (v0 - v2);
    if (Math.abs(det) < 1e-6) continue;
    const a = ((v1 - v2) * (u - u2) + (u2 - u1) * (y - v2)) / det, b = ((v2 - v0) * (u - u2) + (u0 - u2) * (y - v2)) / det, c = 1 - a - b;
    if (a < 0 || b < 0 || c < 0) continue;
    const d = sg * (a * P[f + dz] + b * P[f + 3 + dz] + c * P[f + 6 + dz]);
    if (d > best) best = d;
  }
  return best;
}
function wallWindows(t) {
  const found = [], W = 0.55, H = 0.7;
  for (const [side, k, y] of [[0, 0.27, 1.6], [0, -0.27, 1.6], [1, 0.2, 1.6], [2, -0.2, 1.6], [1, -0.2, 1.6], [2, 0.2, 1.6], [0, 0.18, 1.7], [0, -0.18, 1.7]]) {
    if (found.length >= 3 || found.some((w) => w.side === side)) continue;
    const u = k * (side === 0 ? t.w : t.d), d = [];
    for (const du of [-W / 2, 0, W / 2]) for (const dy of [-H / 2, 0, H / 2]) d.push(wallAt(t, side, u + du, y + dy));
    const lo = Math.min(...d), hi = Math.max(...d);
    if (lo < 0.5 || hi - lo > 0.2) continue;                       // pas un pan de mur plat (porte, poutre, angle)
    const e = hi + 0.03, sg = side === 2 ? -1 : 1, at = (du, dy) => (side === 0 ? [u + du, y + dy, e] : [sg * e, y + dy, u + du]);
    found.push({ side, quad: [at(-W / 2, -H / 2), at(W / 2, -H / 2), at(W / 2, H / 2), at(-W / 2, H / 2)], inside: [0, y, 0] });
  }
  return found;
}
/** Vitres allumées du modèle `t` (variante `v` : toutes les maisons n'allument pas les mêmes), ou null. `walls` : en ajouter s'il n'en a pas. */
export function panes(t, v, walls = false) {
  let all = paneCache.get(t);
  if (!all) {
    const P = t.pos, C = t.col, windows = [];                      // fenêtres : triangles de verre regroupés par proximité (les carreaux d'une même fenêtre)
    for (let f = 0; f < t.n * 3; f += 9) {
      let glass = true;
      for (let i = 0; i < 9 && glass; i++) glass = Math.abs(C[f + i] - GLASS) < 0.012;
      if (!glass) continue;
      const m = [0, 1, 2].map((k) => (P[f + k] + P[f + 3 + k] + P[f + 6 + k]) / 3);
      let w = windows.find((q) => Math.hypot(q.at[0] - m[0], q.at[1] - m[1], q.at[2] - m[2]) < 0.9);
      if (!w) windows.push(w = { at: m, tris: [] });
      w.tris.push(f);
    }
    const added = !windows.length && walls ? wallWindows(t) : [];
    all = Array.from({ length: VARIANTS }, (_, variant) => {
      const g = template((b) => {
        windows.forEach((w, i) => {
          if (!lit(i, variant)) return;
          for (const f of w.tris) {
            const q = [0, 3, 6].map((o) => [0, 1, 2].map((k) => P[f + o + k] + t.nor[f + o + k] * 0.02));   // 2 cm devant la vitre
            b.tri(...q[0], ...q[1], ...q[2], WARM);
          }
        });
        added.forEach((w, i) => {
          if (!lit(i, variant)) return;                             // quatre carreaux, pour qu'on lise une fenêtre et pas un carré
          const [a, bb, c, d] = w.quad, at = (u, v) => [0, 1, 2].map((k) => a[k] + (bb[k] - a[k]) * u + (d[k] - a[k]) * v);
          for (const [u, v] of [[0, 0], [0.55, 0], [0, 0.55], [0.55, 0.55]]) b.quadOut(at(u, v), at(u + 0.45, v), at(u + 0.45, v + 0.45), at(u, v + 0.45), WARM, w.inside);
        });
      });
      return g.n ? g : null;
    });
    paneCache.set(t, all);
  }
  return all[v % VARIANTS];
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
      else if (/^lib_f_|house|inn|smith|mill|barn|stable|sawmill|gazebo/i.test(n)) l = houseLod(t);      // lib_f_ : bâtiments de ferme
      else l = NOTHING;                                                    // puits, tonneaux, lampadaires : invisibles de loin
      return { ...l, w: t.w, h: t.h, d: t.d };
    },
  };
}
