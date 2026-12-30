// Constructeur de maillages « low-poly » : on empile des triangles (couleur par sommet, ombrage plat) puis on fabrique
// UNE géométrie par cellule → un seul appel de rendu pour le relief, la végétation, les routes et les bâtiments.

/** Hex d'écran (0xRRGGBB) → [r,g,b] linéaires (couleurs de sommets : voir common/core/color.js). */
export function lin(hex) {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// Réserve de tableaux de travail : chaque cellule en remplissait plusieurs mégaoctets puis les jetait (pauses du ramasse-miettes en roulant).
// Contenu quelconque à la reprise : un constructeur ne lit jamais au-delà de ce qu'il a écrit (n sommets).
const pool = new Map(), KEEP = 8;                  // taille → tableaux libres (KEEP au plus par taille)
const take = (len) => { const l = pool.get(len); return (l && l.pop()) || new Float32Array(len); };
const give = (a) => { let l = pool.get(a.length); if (!l) pool.set(a.length, l = []); if (l.length < KEEP) l.push(a); };

export class MeshBuilder {
  constructor(cap = 2048) { this.n = 0; this.pos = take(cap * 3); this.nor = take(cap * 3); this.col = take(cap * 3); }
  grow(extra) {
    if ((this.n + extra) * 3 <= this.pos.length) return;
    let len = this.pos.length * 2; while (len < (this.n + extra) * 3) len *= 2;      // tailles ×2 seulement : elles se réutilisent
    for (const k of ['pos', 'nor', 'col']) { const a = take(len); a.set(this[k].subarray(0, this.n * 3)); give(this[k]); this[k] = a; }
  }
  /** Rend les tableaux à la réserve. À appeler une fois les géométries fabriquées (build copie) : le constructeur ne sert plus ensuite. */
  release() { if (!this.pos) return; give(this.pos); give(this.nor); give(this.col); this.pos = this.nor = this.col = null; }
  /** Triangle (sens trigonométrique vu de face) à normale plate. c = [r,g,b]. */
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, c) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.tris(ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, nx, ny, nz, nx, ny, nz, c, c, c);
  }
  /** Triangle à normales fournies et couleurs par sommet (relief lisse). */
  tris(ax, ay, az, bx, by, bz, cx, cy, cz, n1x, n1y, n1z, n2x, n2y, n2z, n3x, n3y, n3z, c1, c2, c3) {
    this.grow(3);
    const p = this.pos, n = this.nor, c = this.col; let i = this.n * 3;
    p[i] = ax; p[i + 1] = ay; p[i + 2] = az; n[i] = n1x; n[i + 1] = n1y; n[i + 2] = n1z; c[i] = c1[0]; c[i + 1] = c1[1]; c[i + 2] = c1[2]; i += 3;
    p[i] = bx; p[i + 1] = by; p[i + 2] = bz; n[i] = n2x; n[i + 1] = n2y; n[i + 2] = n2z; c[i] = c2[0]; c[i + 1] = c2[1]; c[i + 2] = c2[2]; i += 3;
    p[i] = cx; p[i + 1] = cy; p[i + 2] = cz; n[i] = n3x; n[i + 1] = n3y; n[i + 2] = n3z; c[i] = c3[0]; c[i + 1] = c3[1]; c[i + 2] = c3[2];
    this.n += 3;
  }
  /** Quadrilatère a-b-c-d (sens trigonométrique vu de face). */
  quad(a, b, c, d, col) {
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col);
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], col);
  }
  /** Ajoute un modèle précalculé (voir template()) : position, rotation yaw, échelle, teinte multiplicative. */
  add(t, x, y, z, yaw = 0, sx = 1, sy = sx, tint = null) {
    this.grow(t.n);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const P = this.pos, N = this.nor, C = this.col, tp = t.pos, tn = t.nor, tc = t.col;
    const tr = tint ? tint[0] : 1, tg = tint ? tint[1] : 1, tb = tint ? tint[2] : 1;
    let o = this.n * 3;
    for (let i = 0, e = t.n * 3; i < e; i += 3, o += 3) {
      const px = tp[i] * sx, py = tp[i + 1] * sy, pz = tp[i + 2] * sx;
      P[o] = px * cs + pz * sn + x; P[o + 1] = py + y; P[o + 2] = -px * sn + pz * cs + z;
      N[o] = tn[i] * cs + tn[i + 2] * sn; N[o + 1] = tn[i + 1]; N[o + 2] = -tn[i] * sn + tn[i + 2] * cs;
      C[o] = tc[i] * tr; C[o + 1] = tc[i + 1] * tg; C[o + 2] = tc[i + 2] * tb;
    }
    this.n += t.n;
  }
  /** Ajoute à la suite tous les triangles d'un autre constructeur. */
  append(o) {
    this.grow(o.n);
    const at = this.n * 3, end = o.n * 3;
    this.pos.set(o.pos.subarray(0, end), at); this.nor.set(o.nor.subarray(0, end), at); this.col.set(o.col.subarray(0, end), at);
    this.n += o.n;
  }
  /** Comme tri() mais le sens est corrigé pour que la face regarde à l'opposé du point `inside` (formes fermées). */
  triOut(a, b, c, col, inside) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const out = nx * (a[0] - inside[0]) + ny * (a[1] - inside[1]) + nz * (a[2] - inside[2]) >= 0;
    if (out) this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], col); else this.tri(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], col);
  }
  quadOut(a, b, c, d, col, inside) { this.triOut(a, b, c, col, inside); this.triOut(a, c, d, col, inside); }
  get tris3() { return this.n / 3; }
  /** Géométrie Three : positions flottantes, normales en octets, couleurs en 16 bits (assez fin pour les tons sombres). */
  build(THREE) {
    const n = this.n, g = new THREE.BufferGeometry();
    const nor = new Int8Array(n * 3), col = new Uint16Array(n * 3);
    for (let i = 0; i < n * 3; i++) { nor[i] = Math.round(this.nor[i] * 127); const v = this.col[i]; col[i] = v <= 0 ? 0 : v >= 1 ? 65535 : (v * 65535) | 0; }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

/** Fabrique un modèle réutilisable : fn(builder) dessine autour de l'origine (pied du modèle en y = 0). */
export function template(fn) { const b = new MeshBuilder(256); fn(b); return { n: b.n, pos: b.pos.slice(0, b.n * 3), nor: b.nor.slice(0, b.n * 3), col: b.col.slice(0, b.n * 3) }; }

// ----- primitives ---------------------------------------------------------------------------------------------------
/** Boîte dont le pied est en (x, y, z) ; yaw en radians. */
export function box(b, x, y, z, w, h, d, c, yaw = 0, top = null) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2, hd = d / 2;
  const R = (lx, lz, ly) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
  const a = R(-hw, hd, 0), bb = R(hw, hd, 0), cc = R(hw, -hd, 0), dd = R(-hw, -hd, 0);
  const e = R(-hw, hd, h), f = R(hw, hd, h), g = R(hw, -hd, h), hh = R(-hw, -hd, h);
  b.quad(a, bb, f, e, shade(c, 0.9)); b.quad(bb, cc, g, f, shade(c, 0.78)); b.quad(cc, dd, hh, g, shade(c, 0.9)); b.quad(dd, a, e, hh, shade(c, 0.78));
  b.quad(e, f, g, hh, top || c);
}
/** Cylindre / cône (rTop = 0), n pans, sans fond. */
export function cyl(b, x, y, z, rb, rt, h, seg, c, yaw = 0, cTop = null) {
  for (let i = 0; i < seg; i++) {
    const a0 = yaw + (i / seg) * 6.2832, a1 = yaw + ((i + 1) / seg) * 6.2832;
    const x0 = Math.cos(a0), z0 = Math.sin(a0), x1 = Math.cos(a1), z1 = Math.sin(a1);
    const col = i & 1 ? c : shade(c, 0.9);
    const ax = x + x0 * rb, az = z + z0 * rb, bx = x + x1 * rb, bz = z + z1 * rb;
    const cx = x + x1 * rt, cz = z + z1 * rt, dx = x + x0 * rt, dz = z + z0 * rt;
    b.tri(ax, y, az, cx, y + h, cz, bx, y, bz, cTop && rt === 0 ? cTop : col);
    if (rt > 0) b.tri(ax, y, az, dx, y + h, dz, cx, y + h, cz, col);
  }
}
const T = (1 + Math.sqrt(5)) / 2;
const IV = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; });
const IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
/** Boule low-poly (icosaèdre, 20 faces) écrasable, avec un léger désordre pour un aspect naturel. `seed` varie la forme. */
export function blob(b, x, y, z, rx, ry, rz, c, seed = 0, jitter = 0.18) {
  const V = IV.map((v, i) => { const j = 1 + (((Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1 - 0.5) * 2 * jitter; return [x + v[0] * rx * j, y + v[1] * ry * j, z + v[2] * rz * j]; });
  IF.forEach((f, k) => { const up = (V[f[0]][1] + V[f[1]][1] + V[f[2]][1]) / 3 - y; const col = shade(c, 0.82 + 0.3 * Math.max(0, Math.min(1, up / (ry || 1) + 0.5)) + (k % 3) * 0.02); b.tri(V[f[0]][0], V[f[0]][1], V[f[0]][2], V[f[1]][0], V[f[1]][1], V[f[1]][2], V[f[2]][0], V[f[2]][1], V[f[2]][2], col); });
}
/** Toit à deux pentes sur un rectangle w×d dont le pied est en (x, y, z), faîtage selon l'axe x local. */
export function gable(b, x, y, z, w, d, h, c, yaw = 0, overhang = 0.4) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = w / 2 + overhang, hd = d / 2 + overhang;
  const R = (lx, lz, ly) => [x + lx * cs + lz * sn, y + ly, z - lx * sn + lz * cs];
  const a = R(-hw, hd, 0), bb = R(hw, hd, 0), cc = R(hw, -hd, 0), dd = R(-hw, -hd, 0), r1 = R(-hw, 0, h), r2 = R(hw, 0, h);
  b.quad(a, bb, r2, r1, shade(c, 1.05)); b.quad(cc, dd, r1, r2, shade(c, 0.8));
  b.tri(...bb, ...cc, ...r2, shade(c, 0.7)); b.tri(...dd, ...a, ...r1, shade(c, 0.7));
}

const WEDGE_Y = lin(0xe9b52e), WEDGE_D = lin(0x2a2a2c), WEDGE_S = lin(0x77777a);
/** Coin incliné : de u0 à u0+len le long de (fx, fz), largeur wid, hauteur h0→h1 au-dessus du sol y0. */
export function wedge(b, ox, oz, fx, fz, u0, len, wid, y0, h0, h1) {
  const rx = -fz, rz = fx, hw = wid / 2;
  const P = (u, v, h) => [ox + fx * u + rx * v, y0 + h, oz + fz * u + rz * v];
  const in_ = P(u0 + len / 2, 0, (h0 + h1) / 4 - 0.05);
  const seg = 4;
  for (let s = 0; s < seg; s++) {
    const ua = u0 + (len * s) / seg, ub = u0 + (len * (s + 1)) / seg, ha = h0 + ((h1 - h0) * s) / seg, hb = h0 + ((h1 - h0) * (s + 1)) / seg;
    b.quadOut(P(ua, -hw, ha + 0.02), P(ua, hw, ha + 0.02), P(ub, hw, hb + 0.02), P(ub, -hw, hb + 0.02), s & 1 ? WEDGE_D : WEDGE_Y, in_);
  }
  b.quadOut(P(u0, -hw, 0), P(u0 + len, -hw, 0), P(u0 + len, -hw, h1), P(u0, -hw, h0), WEDGE_S, in_);
  b.quadOut(P(u0, hw, 0), P(u0 + len, hw, 0), P(u0 + len, hw, h1), P(u0, hw, h0), WEDGE_S, in_);
  if (h1 > h0) b.quadOut(P(u0 + len, -hw, 0), P(u0 + len, hw, 0), P(u0 + len, hw, h1), P(u0 + len, -hw, h1), shade(WEDGE_S, 0.8), in_);
  else b.quadOut(P(u0, -hw, 0), P(u0, hw, 0), P(u0, hw, h0), P(u0, -hw, h0), shade(WEDGE_S, 0.8), in_);
}

