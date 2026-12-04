// Porté de legacy/src/js/21-models.js (v17). Voir games/goofy/AGENT.md.
import { B_BADLANDS, B_DESERT, B_JUNGLE, B_SAVANNA, B_SWAMP, B_TAIGA, B_TUNDRA, clamp, h2 } from './00-core.js';
// ================= modèles (arbres, rochers, fleurs) =================
export const _o = new THREE.Object3D();
function M4(x, y, z, rx, ry, rz, sx, sy, sz) {
  _o.position.set(x, y, z); _o.rotation.set(rx || 0, ry || 0, rz || 0);
  _o.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
  _o.updateMatrix();
  return _o.matrix.clone();
}
const TR = (x, y, z) => M4(x, y, z);

function perturb(geo, amp, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed * 1.7);
    p.setXYZ(i, x * f, y * f, z * f);
  }
  return geo;
}
function buildMerged(parts, minY, H) {
  const pos = [], col = [];
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    g.applyMatrix4(part.m);
    const a = g.attributes.position;
    for (let t = 0; t < a.count; t += 3) {
      const cx = (a.getX(t) + a.getX(t + 1) + a.getX(t + 2)) / 3;
      const cy = (a.getY(t) + a.getY(t + 1) + a.getY(t + 2)) / 3;
      const cz = (a.getZ(t) + a.getZ(t + 1) + a.getZ(t + 2)) / 3;
      const rf = 0.88 + 0.24 * h2(Math.floor(cx * 40), Math.floor(cz * 40) + Math.floor(cy * 40) * 7);
      for (let v = 0; v < 3; v++) {
        const x = a.getX(t + v), y = a.getY(t + v), z = a.getZ(t + v);
        pos.push(x, y, z);
        const k = (0.62 + 0.55 * clamp((y - minY) / H, 0, 1)) * rf;
        col.push(part.c[0] * k, part.c[1] * k, part.c[2] * k);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
const BROWN = [0.3, 0.2, 0.12];
const LEAF = [0.14, 0.4, 0.18];
const LEAF2 = [0.22, 0.5, 0.2];

export const GEO = {};
GEO.pine = buildMerged([
  { geo: new THREE.CylinderGeometry(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN },
  { geo: new THREE.ConeGeometry(3.0, 4.2, 8), m: TR(0, 3.5, 0), c: LEAF },
  { geo: new THREE.ConeGeometry(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: LEAF },
  { geo: new THREE.ConeGeometry(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: LEAF },
  { geo: new THREE.ConeGeometry(0.85, 2.6, 8), m: TR(0, 9.0, 0), c: LEAF }
], 0, 10.3);
GEO.snowpine = buildMerged([
  { geo: new THREE.CylinderGeometry(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN },
  { geo: new THREE.ConeGeometry(3.0, 4.2, 8), m: TR(0, 3.5, 0), c: [0.5, 0.66, 0.58] },
  { geo: new THREE.ConeGeometry(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: [0.78, 0.86, 0.84] },
  { geo: new THREE.ConeGeometry(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: [0.86, 0.92, 0.92] },
  { geo: new THREE.ConeGeometry(0.85, 2.6, 8), m: TR(0, 9.0, 0), c: [0.95, 0.98, 1.0] }
], 0, 10.3);
GEO.oak = buildMerged([
  { geo: new THREE.CylinderGeometry(0.35, 0.55, 3.6, 7), m: TR(0, 1.8, 0), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(2.9, 1), 0.16, 1.0), m: TR(0, 5.9, 0), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.3, 1), 0.16, 2.3), m: TR(1.7, 5.0, 0.9), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.4, 1), 0.16, 3.7), m: TR(-1.6, 5.3, -1.0), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.0, 1), 0.16, 4.9), m: TR(0.3, 7.6, 0.3), c: LEAF2 }
], 0, 9.7);
GEO.birch = buildMerged([
  { geo: new THREE.CylinderGeometry(0.2, 0.3, 5.2, 6), m: TR(0, 2.6, 0), c: [0.88, 0.87, 0.8] },
  { geo: perturb(new THREE.IcosahedronGeometry(2.1, 1), 0.14, 6.1), m: TR(0, 6.2, 0), c: [0.3, 0.46, 0.14] },
  { geo: perturb(new THREE.IcosahedronGeometry(1.7, 1), 0.14, 7.2), m: TR(1.2, 5.4, 0.6), c: [0.3, 0.46, 0.14] },
  { geo: perturb(new THREE.IcosahedronGeometry(1.7, 1), 0.14, 8.3), m: TR(-1.1, 5.6, -0.7), c: [0.3, 0.46, 0.14] },
  { geo: perturb(new THREE.IcosahedronGeometry(1.5, 1), 0.14, 9.4), m: TR(0.1, 7.5, 0.1), c: [0.3, 0.46, 0.14] }
], 0, 8.6);
GEO.cactus = buildMerged([
  { geo: new THREE.CylinderGeometry(0.45, 0.5, 4.2, 8), m: TR(0, 2.1, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.46, 1), m: TR(0, 4.2, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.28, 0.3, 1.3, 7), m: M4(0.85, 2.4, 0, 0, 0, Math.PI / 2), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.26, 0.28, 1.4, 7), m: TR(1.5, 3.1, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.27, 1), m: TR(1.5, 3.8, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.26, 0.28, 1.2, 7), m: M4(-0.75, 1.7, 0, 0, 0, Math.PI / 2), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.24, 0.26, 1.2, 7), m: TR(-1.35, 2.3, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.25, 1), m: TR(-1.35, 2.9, 0), c: [0.2, 0.5, 0.25] }
], 0, 4.7);
{
  const parts = [
    { geo: new THREE.CylinderGeometry(0.28, 0.34, 2.9, 6), m: M4(0, 1.4, 0, 0, 0, 0.05), c: BROWN },
    { geo: new THREE.CylinderGeometry(0.24, 0.28, 2.7, 6), m: M4(0.25, 4.1, 0, 0, 0, 0.1), c: BROWN },
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 2.4, 6), m: M4(0.7, 6.6, 0, 0, 0, 0.18), c: BROWN }
  ];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.ConeGeometry(0.55, 4.4, 4); g.translate(0, 2.2, 0);
    parts.push({ geo: g, m: M4(1.1, 7.9, 0, 0, (i / 7) * Math.PI * 2, -(Math.PI / 2 + 0.45), 1, 1, 0.3), c: [0.2, 0.55, 0.18] });
  }
  GEO.palm = buildMerged(parts, 0, 9);
}
GEO.jungle = buildMerged([
  { geo: new THREE.CylinderGeometry(0.5, 0.85, 11, 7), m: TR(0, 5.5, 0), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(4.4, 1), 0.12, 2.0), m: M4(0, 11.6, 0, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] },
  { geo: perturb(new THREE.IcosahedronGeometry(3.4, 1), 0.12, 3.0), m: M4(3.4, 10.2, 1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] },
  { geo: perturb(new THREE.IcosahedronGeometry(3.2, 1), 0.12, 4.0), m: M4(-3.1, 10.6, -1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }
], 0, 14);
GEO.acacia = buildMerged([
  { geo: new THREE.CylinderGeometry(0.25, 0.4, 5.5, 6), m: M4(0, 2.7, 0, 0, 0, 0.1), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(3.8, 1), 0.12, 5.0), m: M4(0.5, 5.9, 0, 0, 0, 0, 1.4, 0.28, 1.4), c: [0.42, 0.5, 0.18] },
  { geo: perturb(new THREE.IcosahedronGeometry(2.4, 1), 0.12, 6.0), m: M4(-1.5, 5.3, 0.8, 0, 0, 0, 1, 0.3, 1), c: [0.42, 0.5, 0.18] }
], 0, 7);
GEO.rock = buildMerged([
  { geo: perturb(new THREE.IcosahedronGeometry(1, 0), 0.35, 5.5), m: TR(0, 0.4, 0), c: [0.48, 0.47, 0.46] }
], -0.6, 2);
GEO.flower = buildMerged([
  { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.5, 4), m: TR(0, 0.25, 0), c: [0.25, 0.6, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.2, 0), m: TR(0, 0.55, 0), c: [1, 1, 1] },
  { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.4, 4), m: TR(0.3, 0.2, 0.15), c: [0.25, 0.6, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.17, 0), m: TR(0.3, 0.45, 0.15), c: [1, 1, 1] },
  { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.35, 4), m: TR(-0.25, 0.17, -0.2), c: [0.25, 0.6, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.16, 0), m: TR(-0.25, 0.4, -0.2), c: [1, 1, 1] }
], 0, 0.8);

{
  const parts = [
    { geo: new THREE.CylinderGeometry(0.4, 0.65, 4.2, 7), m: M4(0, 2.1, 0, 0, 0, 0.06), c: [0.28, 0.2, 0.14] },
    { geo: perturb(new THREE.IcosahedronGeometry(3.7, 1), 0.12, 5.0), m: M4(0.2, 5.4, 0, 0, 0, 0, 1.2, 0.55, 1.2), c: [0.2, 0.36, 0.15] }
  ];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.08, 3.0, 4), m: TR(Math.cos(a) * 3.3, 3.5, Math.sin(a) * 3.3), c: [0.22, 0.4, 0.16] });
  }
  GEO.willow = buildMerged(parts, 0, 8);
}
{
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.ConeGeometry(0.06, 0.75, 3); g.translate(0, 0.37, 0);
    parts.push({ geo: g, m: M4(Math.cos(i * 1.05) * 0.1, 0, Math.sin(i * 1.05) * 0.1, Math.sin(i * 2.3) * 0.35, i, Math.cos(i * 1.7) * 0.35), c: [0.32, 0.62, 0.2] });
  }
  GEO.grass = buildMerged(parts, 0, 0.8);
}

GEO.bush = GEO.oak;                  // les buissons réutilisent le chêne, en petit

const leafMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const dummy = new THREE.Object3D();
const tintC = new THREE.Color();

export function leafTint(b, rng, kind) {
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
  if (kind === 'birch') { const v = rng(); return v < 0.1 ? [1.55, 1.35, 0.5] : [s * 1.2, s * 1.4, s * 1.0]; }   // vert clair, quelques feuillages jaunes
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
export const FLOWER_COLORS = [[1.5, 0.2, 0.2], [1.6, 1.4, 0.2], [1.3, 1.3, 1.3], [1.6, 0.8, 0.2]];

export function makeInstances(geo, list) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(geo, leafMat, list.length);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  list.forEach((t, n) => {
    dummy.position.set(t.lx, t.h + (t.dy === undefined ? -0.15 : t.dy), t.lz);
    dummy.rotation.set(0, t.ry, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    tintC.setRGB(t.tc[0], t.tc[1], t.tc[2]);
    if (mesh.setColorAt) mesh.setColorAt(n, tintC);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

