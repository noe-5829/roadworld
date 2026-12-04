// Outils de géométrie des véhicules : « pièces » (tableaux plats position/normale + couleur + étiquette + couche).
// Repère véhicule : avant = −Z, haut = +Y, droite = +X, origine au sol au centre du véhicule.
// Une pièce = { pos:Float32Array, nor:Float32Array, hex, tag, layer }, layer ∈ 'paint' | 'fixed' | 'lamp'.

function fromGeo(g, hex, tag, layer) {
  if (g.index) g = g.toNonIndexed();
  return { pos: Float32Array.from(g.attributes.position.array), nor: Float32Array.from(g.attributes.normal.array), hex, tag: tag || '', layer: layer || 'fixed' };
}

/** Boîte centrée en c=[x,y,z], taille s=[w,h,d], rotations optionnelles (rad, ordre X puis Y puis Z). */
export function boxPart(THREE, c, s, hex, tag, layer, rot) {
  const g = new THREE.BoxGeometry(s[0], s[1], s[2]);
  if (rot) { if (rot[0]) g.rotateX(rot[0]); if (rot[1]) g.rotateY(rot[1]); if (rot[2]) g.rotateZ(rot[2]); }
  g.translate(c[0], c[1], c[2]);
  return fromGeo(g, hex, tag, layer);
}

/** Cylindre d'axe X (roues, phares ronds…) : centre c, rayon r, longueur len, n facettes. */
export function cylPart(THREE, c, r, len, n, hex, tag, layer) {
  const g = new THREE.CylinderGeometry(r, r, len, n); g.rotateZ(Math.PI / 2); g.translate(c[0], c[1], c[2]);
  return fromGeo(g, hex, tag, layer);
}

/** Silhouette de profil (liste de [z, y], polygone fermé automatiquement) extrudée sur la largeur, arêtes biseautées. */
export function profilePart(THREE, pts, width, bevel, hex, tag, layer, smoothDeg) {
  const sh = new THREE.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
  const dep = Math.max(0.02, width - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0 ? 3 : 0, curveSegments: 1 });
  g.translate(0, 0, -dep / 2); g.rotateY(-Math.PI / 2);
  const p = fromGeo(g, hex, tag, layer); g.dispose();
  if (smoothDeg) smooth(p, smoothDeg);
  return p;
}

/** Lisse les normales : on moyenne les facettes voisines tant que l'angle reste doux (les arêtes vives restent vives). */
export function smooth(part, deg) {
  const pos = part.pos, nor = part.nor, n = pos.length / 3, cosT = Math.cos(deg * Math.PI / 180), groups = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos[i * 3] * 300) + ',' + Math.round(pos[i * 3 + 1] * 300) + ',' + Math.round(pos[i * 3 + 2] * 300);
    let a = groups.get(k); if (!a) groups.set(k, (a = [])); a.push(i);
  }
  const out = new Float32Array(nor.length);
  for (const idx of groups.values()) for (const i of idx) {
    let x = 0, y = 0, z = 0;
    for (const j of idx) if (nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2] > cosT) { x += nor[j * 3]; y += nor[j * 3 + 1]; z += nor[j * 3 + 2]; }
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  part.nor = out;
}

/** Subdivise les triangles dont une arête dépasse maxLen (coupe par le milieu de la plus longue) : sert à la déformation. */
export function refine(part, maxLen) {
  const L2 = maxLen * maxLen, outP = [], outN = [], stack = [];
  const P = part.pos, N = part.nor;
  for (let t = P.length / 9 - 1; t >= 0; t--) stack.push([Array.from(P.subarray(t * 9, t * 9 + 9)), Array.from(N.subarray(t * 9, t * 9 + 9)), 0]);
  while (stack.length) {
    const [p, nn, d] = stack.pop();
    const e = [0, 1, 2].map((i) => { const j = (i + 1) % 3; return (p[i * 3] - p[j * 3]) ** 2 + (p[i * 3 + 1] - p[j * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[j * 3 + 2]) ** 2; });
    let w = 0; if (e[1] > e[w]) w = 1; if (e[2] > e[w]) w = 2;
    if (e[w] <= L2 || d > 10) { outP.push(...p); outN.push(...nn); continue; }
    const a = w, b = (w + 1) % 3, c = (w + 2) % 3;
    const m = [0, 1, 2].map((k) => (p[a * 3 + k] + p[b * 3 + k]) / 2);
    let mn = [0, 1, 2].map((k) => nn[a * 3 + k] + nn[b * 3 + k]); const l = Math.hypot(mn[0], mn[1], mn[2]) || 1; mn = mn.map((v) => v / l);
    const V = (i) => p.slice(i * 3, i * 3 + 3), Nn = (i) => nn.slice(i * 3, i * 3 + 3);
    stack.push([[...V(a), ...m, ...V(c)], [...Nn(a), ...mn, ...Nn(c)], d + 1]);      // l'ordre (a, m, c) puis (m, b, c) garde le sens des faces
    stack.push([[...m, ...V(b), ...V(c)], [...mn, ...Nn(b), ...Nn(c)], d + 1]);
  }
  part.pos = Float32Array.from(outP); part.nor = Float32Array.from(outN);
  return part;
}

/** Hauteur du dessus d'un profil (liste de [z, y] triée par z croissant) à l'abscisse z. */
export function topAt(pts, z) {
  if (z <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = (z - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; }
  return pts[pts.length - 1][1];
}
/** [ymin, ymax] d'un polygone convexe de profil sur la verticale z (ou null). */
export function columnRange(poly, z) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[0] - z) * (b[0] - z) > 0 || a[0] === b[0]) continue;
    const y = a[1] + (b[1] - a[1]) * ((z - a[0]) / (b[0] - a[0]));
    if (y < lo) lo = y; if (y > hi) hi = y;
  }
  return lo === Infinity ? null : [lo, hi];
}

/** Assemble des pièces d'une même couche en tableaux continus ; `regions` : étiquette → [{start,count}] en sommets. */
export function assemble(parts, THREE) {
  let n = 0; for (const p of parts) n += p.pos.length / 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), regions = new Map();
  const c = new THREE.Color(); let o = 0;
  for (const p of parts) {
    const cnt = p.pos.length / 3;
    pos.set(p.pos, o * 3); nor.set(p.nor, o * 3);
    c.set(p.hex).convertSRGBToLinear();
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    if (p.tag) { let r = regions.get(p.tag); if (!r) regions.set(p.tag, (r = [])); r.push({ start: o, count: cnt }); }
    o += cnt;
  }
  return { pos, nor, col, regions, count: n };
}
