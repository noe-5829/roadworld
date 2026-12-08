// Briques de géométrie des créatures : formes simples colorées, « cuites » en UN seul BufferGeometry.
// Une pièce est une simple donnée ({ k, w, h, d, c, x, y, z, rx, ry, rz }) : la même description donne
// deux rendus selon le style.
//   'lowpoly' : formes facettées (sphères à 7×5 segments, cylindres à 5-6 faces), normales plates.
//   'voxel'   : tout est converti en blocs alignés sur une grille (`unit`), sans rotation, comme Arcade.
// Aucune dépendance : THREE est passé en paramètre. Les couleurs d'écran (0xRRGGBB) sont converties
// en linéaire (règle des couleurs du noyau : le rendu sort en sRGB).

const TAU = Math.PI * 2;

// --- descriptions de pièces (données pures) ---
/** Boîte centrée en (x,y,z). w=X, h=Y, d=Z (tailles complètes, en mètres). */
export const B = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: 'box', w, h, d, c, x, y, z, rx, ry, rz });
/** Ellipsoïde (tailles complètes). */
export const S = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: 'sph', w, h, d, c, x, y, z, rx, ry, rz });
/** Cône : base en bas, pointe vers +Y (avant rotation). */
export const C = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: 'cone', w, h, d, c, x, y, z, rx, ry, rz });
/** Cylindre vertical. */
export const Y = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => ({ k: 'cyl', w, h, d, c, x, y, z, rx, ry, rz });
/** Tube qui suit une ligne brisée de points [[x,y,z],…], rayon r0 → r1 (pattes, cornes, queues…). `lo` = lowpoly seulement. */
export const T = (pts, r0, r1, c, lo) => ({ k: 'tube', pts, r0, r1: r1 === undefined ? r0 : r1, c, lo: !!lo });

/** Symétrie gauche/droite d'une liste de pièces (x → −x, rotations miroir). */
export function mirrorX(parts) {
  return parts.map((p) => (p.k === 'tube'
    ? { ...p, pts: p.pts.map((q) => [-q[0], q[1], q[2]]) }
    : { ...p, x: -p.x, ry: -(p.ry || 0), rz: -(p.rz || 0) }));
}
/** Décale une liste de pièces (utile pour réutiliser un motif). */
export function shift(parts, dx, dy, dz) {
  return parts.map((p) => (p.k === 'tube'
    ? { ...p, pts: p.pts.map((q) => [q[0] + dx, q[1] + dy, q[2] + dz]) }
    : { ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz }));
}
/** Éclaircit (k>1) ou assombrit (k<1) une couleur d'écran. */
export function tint(hex, k) {
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255);
}

/**
 * Fusionne des pièces en un seul BufferGeometry non indexé (position, normale, couleur).
 * @param {object} THREE  Three.js r128
 * @param {Array} parts   pièces (B, S, C, Y, T)
 * @param {'lowpoly'|'voxel'} style
 * @param {number} unit   taille d'un bloc voxel (m)
 */
export function bakeParts(THREE, parts, style, unit) {
  const voxel = style === 'voxel';
  const u = unit || 0.1;
  const P = [], K = [];
  const tc = new THREE.Color(), eu = new THREE.Euler(), mm = new THREE.Matrix4(), q = new THREE.Quaternion();
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

  const paint = (hex, n) => { tc.set(hex).convertSRGBToLinear(); for (let i = 0; i < n; i++) K.push(tc.r, tc.g, tc.b); };
  const pushGeo = (g, hex) => {
    const geo = g.index ? g.toNonIndexed() : g, a = geo.attributes.position.array;
    for (let i = 0; i < a.length; i++) P.push(a[i]);
    paint(hex, a.length / 3);
    if (geo !== g) geo.dispose();
    g.dispose();
  };

  // ---------- voxel ----------
  const snapS = (v) => Math.max(u, Math.round(v / u) * u);
  const snapC = (c, s) => Math.round((c - s / 2) / u) * u + s / 2;   // arête alignée sur la grille
  const seen = new Set();
  function vbox(cx, cy, cz, w, h, d, hex) {
    const sw = snapS(w), sh = snapS(h), sd = snapS(d), x = snapC(cx, sw), y = snapC(cy, sh), z = snapC(cz, sd);
    const key = x.toFixed(3) + '|' + y.toFixed(3) + '|' + z.toFixed(3) + '|' + sw.toFixed(3) + '|' + sh.toFixed(3) + '|' + sd.toFixed(3) + '|' + hex;
    if (seen.has(key)) return; seen.add(key);
    const x0 = x - sw / 2, x1 = x + sw / 2, y0 = y - sh / 2, y1 = y + sh / 2, z0 = z - sd / 2, z1 = z + sd / 2;
    const F = [                                        // 6 faces, sens antihoraire vu de l'extérieur
      [x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], [x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0],
      [x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0], [x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1],
      [x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], [x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0],
    ];
    for (const f of F) for (const i of [0, 1, 2, 0, 2, 3]) P.push(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]);
    paint(hex, 36);
  }
  // étendue d'une boîte tournée (boîte alignée englobante) ; sous 0,15 rad on ne tourne pas
  function extent(p) {
    const rx = p.rx || 0, ry = p.ry || 0, rz = p.rz || 0;
    if (Math.abs(rx) < 0.15 && Math.abs(ry) < 0.15 && Math.abs(rz) < 0.15) return [p.w, p.h, p.d];
    const e = mm.makeRotationFromEuler(eu.set(rx, ry, rz)).elements;
    const ax = Math.abs;
    return [ax(e[0]) * p.w + ax(e[4]) * p.h + ax(e[8]) * p.d, ax(e[1]) * p.w + ax(e[5]) * p.h + ax(e[9]) * p.d, ax(e[2]) * p.w + ax(e[6]) * p.h + ax(e[10]) * p.d];
  }
  function vcone(p) {       // pile de 3 blocs qui rétrécissent vers la pointe, sur l'axe dominant
    const e = mm.makeRotationFromEuler(eu.set(p.rx || 0, p.ry || 0, p.rz || 0)).elements;
    vA.set(e[4], e[5], e[6]);                                        // direction de la pointe
    const ax = Math.abs(vA.x) > Math.abs(vA.y) && Math.abs(vA.x) > Math.abs(vA.z) ? 0 : Math.abs(vA.z) > Math.abs(vA.y) ? 2 : 1;
    const sg = ax === 0 ? Math.sign(vA.x) : ax === 1 ? Math.sign(vA.y) : Math.sign(vA.z);
    const L = p.h, base = Math.max(p.w, p.d);
    for (let i = 0; i < 3; i++) {
      const s = base * (1 - i / 3), along = (-L / 2 + (i + 0.5) * L / 3) * sg;
      const cx = p.x + (ax === 0 ? along : 0), cy = p.y + (ax === 1 ? along : 0), cz = p.z + (ax === 2 ? along : 0);
      vbox(cx, cy, cz, ax === 0 ? L / 3 : s, ax === 1 ? L / 3 : s, ax === 2 ? L / 3 : s, p.c);
    }
  }
  // ---------- tubes ----------
  function polyInfo(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    return cum;
  }
  function vtube(p) {
    const cum = polyInfo(p.pts), total = cum[cum.length - 1];
    if (total < 1e-6) return;
    const steps = Math.max(1, Math.ceil(total / (u * 0.75)));
    let seg = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, d = t * total;
      while (seg < p.pts.length - 2 && cum[seg + 1] < d) seg++;
      const a = p.pts[seg], b = p.pts[seg + 1], f = (d - cum[seg]) / Math.max(1e-6, cum[seg + 1] - cum[seg]);
      const r = p.r0 + (p.r1 - p.r0) * t, s = Math.max(u, r * 2);
      vbox(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, s, s, s, p.c);
    }
  }
  function ltube(p) {
    const cum = polyInfo(p.pts), total = cum[cum.length - 1] || 1;
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i], b = p.pts[i + 1];
      vA.set(a[0], a[1], a[2]); vB.set(b[0], b[1], b[2]);
      const len = vA.distanceTo(vB); if (len < 1e-5) continue;
      const ra = p.r0 + (p.r1 - p.r0) * (cum[i] / total), rb = p.r0 + (p.r1 - p.r0) * (cum[i + 1] / total);
      const g = new THREE.CylinderGeometry(Math.max(0.004, rb), Math.max(0.004, ra), len, 5, 1);
      q.setFromUnitVectors(UP, vB.clone().sub(vA).normalize());
      g.applyMatrix4(mm.makeRotationFromQuaternion(q));
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      pushGeo(g, p.c);
    }
  }
  // ---------- formes lowpoly ----------
  function lshape(p) {
    let g;
    if (p.k === 'box') g = new THREE.BoxGeometry(p.w, p.h, p.d);
    else if (p.k === 'sph') { g = new THREE.SphereGeometry(0.5, 7, 5); g.scale(p.w, p.h, p.d); }
    else if (p.k === 'cone') { g = new THREE.ConeGeometry(0.5, 1, 6, 1); g.scale(p.w, p.h, p.d); }
    else { g = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1); g.scale(p.w, p.h, p.d); }
    if (p.rx || p.ry || p.rz) g.applyMatrix4(mm.makeRotationFromEuler(eu.set(p.rx || 0, p.ry || 0, p.rz || 0)));
    g.translate(p.x, p.y, p.z);
    pushGeo(g, p.c);
  }

  for (const p of parts) {
    if (voxel && p.lo) continue;                              // détail fin réservé au style lowpoly (moustaches…)
    if (p.k === 'tube') { voxel ? vtube(p) : ltube(p); continue; }
    if (!voxel) { lshape(p); continue; }
    if (p.k === 'cone') { vcone(p); continue; }
    const e = extent(p), k = p.k === 'sph' ? 0.86 : 1;     // une sphère « pèse » moins qu'un bloc : on la rétrécit un peu
    vbox(p.x, p.y, p.z, e[0] * k, e[1] * k, e[2] * k, p.c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(K), 3));
  geo.computeVertexNormals();                               // non indexé → normales plates (aspect facetté)
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  geo.userData.shared = true;                               // géométrie partagée entre toutes les instances
  return geo;
}

/**
 * Fusionne des géométries déjà cuites (avec leur matrice) en une seule : sert au niveau de détail lointain
 * (tout le modèle en pose de repos = 1 maillage, 1 appel de rendu par foule). items : [{ geo, m: Matrix4 }].
 */
export function mergeBaked(THREE, items) {
  const P = [], N = [], K = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const it of items) {
    const pos = it.geo.attributes.position.array, nor = it.geo.attributes.normal.array, col = it.geo.attributes.color.array;
    nm.getNormalMatrix(it.m);
    for (let i = 0; i < pos.length; i += 3) {
      v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(it.m); P.push(v.x, v.y, v.z);
      v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      K.push(col[i], col[i + 1], col[i + 2]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(K), 3));
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}

export { TAU };
