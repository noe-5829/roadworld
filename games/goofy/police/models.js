// Véhicules de police : modèles du catalogue commun (common/vehicles), fusionnés une seule fois par type.
// Coût d'une voiture de police proche : carrosserie, roues instanciées, gyrophares, un halo, plus l'inscription à moins de 40 m = 5.
// Au-delà de LOD_FAR mètres : deux boîtes (24 triangles, 1 appel).
import { createVehicle, preloadVehicles } from '../../../common/vehicles/index.js';
import { host } from '../engine/shared.js';
import { scene, useEnv } from '../render/render-1.js';
import { TYPES } from './units.js';

const LOD_FAR = 55, SHADOW_NEAR = 45, WHEEL_NEAR = 30, DECAL_NEAR = 30;
const bodyMat = useEnv(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.28 }), 0.6);
const farMat = new THREE.MeshLambertMaterial({ vertexColors: true });

const haloTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.16, 'rgba(255,255,255,0.72)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
const haloMat = c => new THREE.SpriteMaterial({ map: haloTex, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 });
export const haloRed = haloMat(new THREE.Color(1, 0.012, 0.006));
export const haloBlue = haloMat(new THREE.Color(0.02, 0.1, 1));
const barBase = new THREE.BoxGeometry(1.22, 0.08, 0.36);
const barBaseMat = new THREE.MeshLambertMaterial({ color: 0x0c0d0f });
// les deux gyrophares tiennent dans un seul maillage partagé ; on alterne ses couleurs (un appel par voiture au lieu de deux)
const barMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const barGeo = (() => {
  const pos = [], half = [];
  for (const x of [-0.3, 0.3]) { const g = new THREE.BoxGeometry(0.52, 0.13, 0.3).toNonIndexed(); g.translate(x, 0, 0); pos.push(...g.attributes.position.array); half.push(g.attributes.position.count); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  out.userData.half = half[0];
  return out;
})();
export function flashBar(ph) {
  const C = barGeo.attributes.color, n = barGeo.userData.half;
  for (let i = 0; i < C.count; i++) {
    if (i < n) C.setXYZ(i, ph ? 1 : 0.1, ph ? 0.03 : 0.004, ph ? 0.02 : 0.004);
    else C.setXYZ(i, ph ? 0.01 : 0.03, ph ? 0.03 : 0.16, ph ? 0.12 : 1);
  }
  C.needsUpdate = true;
}
flashBar(1);

const decalMat = (() => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  const draw = () => {
    g.fillStyle = '#17306e'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#e8edf2'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5);
    g.fillStyle = '#ffffff'; g.font = '40px "RW Pixel", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', 128, 34);
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.load) document.fonts.load('40px "RW Pixel"').then(draw);
  return new THREE.MeshBasicMaterial({ map: tex });
})();

// ---------- fusion d'une liste de maillages en une géométrie à couleurs de sommets ----------
function fuse(list) {
  const pos = [], nor = [], col = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { geo, mat, matrix } of list) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
    const mc = mat && mat.color ? mat.color : { r: 1, g: 1, b: 1 }, useC = C && (!mat || mat.vertexColors !== false);
    nm.getNormalMatrix(matrix);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(matrix); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push((useC ? C.getX(i) : 1) * mc.r, (useC ? C.getY(i) : 1) * mc.g, (useC ? C.getZ(i) : 1) * mc.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
const I = () => new THREE.Matrix4();

// version lointaine : une caisse et un habitacle, à la couleur moyenne de la carrosserie
function farGeo(body) {
  const b = body.boundingBox, C = body.attributes.color, c = new THREE.Color(0, 0, 0);
  for (let i = 0; i < C.count; i++) { c.r += C.getX(i); c.g += C.getY(i); c.b += C.getZ(i); }
  c.multiplyScalar(1 / C.count);
  const w = b.max.x - b.min.x, h = b.max.y - b.min.y, l = b.max.z - b.min.z, list = [];
  const box = (bw, bh, bl, y, z) => {
    const m = I(); m.setPosition(0, y, z);
    list.push({ geo: new THREE.BoxGeometry(bw, bh, bl), mat: { color: c, vertexColors: false }, matrix: m });
  };
  box(w * 0.94, h * 0.5, l * 0.96, b.min.y + h * 0.35, (b.min.z + b.max.z) / 2);
  box(w * 0.82, h * 0.32, l * 0.5, b.min.y + h * 0.76, (b.min.z + b.max.z) / 2 + l * 0.08);
  return fuse(list);
}

const cache = new Map();
function bake(type) {
  let e = cache.get(type); if (e) return e;
  const T = TYPES[type];
  const v = createVehicle(host.ctx, { model: T.model, color: T.color, detail: 'low', physics: 'goofy' });
  const group = v.group; group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); group.updateMatrixWorld(true);
  const wheelInfo = v.wheelsInfo || [], wheelPivots = new Set(wheelInfo.map(w => w.pivot));
  // sans normales : boîte d'ombre du catalogue (shadow-proxy), elle ne se dessine pas et ne se fusionne pas
  const direct = group.children.filter(o => o.isMesh && o.geometry.attributes.normal);
  const part = o => ({ geo: o.geometry, mat: o.material, matrix: o.matrix.clone() });
  // tout est fondu dans la carrosserie (feux et socle de la rampe compris) : un seul appel de rendu
  const parts = direct.filter(o => o.visible).map(part);
  if (T.bar) {
    const at = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); at.union(p.geo.boundingBox.clone().applyMatrix4(p.matrix)); }
    const m = I(); m.setPosition(0, at.max.y + 0.02, 0.2);
    parts.push({ geo: barBase, mat: barBaseMat, matrix: m });
  }
  const body = fuse(parts);
  const pieces = [];
  for (const p of (v.spec.pieces || [])) {
    const pivot = group.children.find(o => !o.isMesh && !wheelPivots.has(o) && o.position.distanceTo(new THREE.Vector3(...p.pivot)) < 1e-4 && o.children.some(k => k.isMesh));
    if (!pivot) continue;
    const mesh = pivot.children.find(k => k.isMesh);
    pieces.push({ name: p.name, spin: p.spin, pos: p.pivot, geo: fuse([{ geo: mesh.geometry, mat: mesh.material, matrix: I() }]) });
  }
  let wheels = null;
  if (wheelInfo.length) {
    const first = wheelInfo[0].mesh, geo = fuse([{ geo: first.geometry, mat: first.material, matrix: I() }]);
    geo.boundingSphere.center.set(0, 0.5, 0); geo.boundingSphere.radius = 6;   // les instances couvrent tout le véhicule
    wheels = { geo, at: wheelInfo.map(w => ({ x: w.pivot.position.x, y: w.pivot.position.y, z: w.pivot.position.z, turn: Math.sign(w.pivot.position.x) !== Math.sign(wheelInfo[0].pivot.position.x) })) };
  }
  const bb = body.boundingBox, len = bb.max.z - bb.min.z, width = bb.max.x - bb.min.x;
  const circles = T.air ? [] : len > 6 ? [{ z: -len / 4, r: width / 2 + 1 }, { z: len / 4, r: width / 2 + 1 }] : [{ z: 0, r: 2.1 }];
  let decal = null;
  if (T.decal) {
    const van = len > 5 || bb.max.y > 2.2;
    decal = fuseUv([-1, 1].map(s => {
      const g = new THREE.PlaneGeometry(1.3, 0.32); g.rotateY(s * Math.PI / 2);
      g.translate(s * (width / 2 * (van ? 1.01 : 0.97) + 0.012), van ? 1.1 : 0.7, van ? 0.2 : 0.3);
      return g.toNonIndexed();
    }));
  }
  v.dispose();
  // carrosserie + roues en un maillage : au-delà de WHEEL_NEAR, on ne voit plus les roues tourner (un appel de moins)
  let rolled = null;
  if (wheels) rolled = fuse([{ geo: body, mat: null, matrix: I() }].concat(wheels.at.map(a => {
    const m = I(); if (a.turn) m.makeRotationY(Math.PI); m.setPosition(a.x, a.y, a.z); return { geo: wheels.geo, mat: null, matrix: m };
  })));
  e = { body, rolled, pieces, wheels, circles, decal, far: farGeo(body), top: bb.max.y - (T.bar ? 0.06 : 0), width, length: len };
  cache.set(type, e);
  return e;
}
function fuseUv(geos) {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) out.setAttribute(name, new THREE.Float32BufferAttribute(geos.flatMap(g => Array.from(g.attributes[name].array)), size));
  return out;
}

const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
function placeWheels(m) {
  const w = m.bake.wheels;
  w.at.forEach((a, i) => {
    q.setFromAxisAngle(X, m.roll);
    if (a.turn) q.multiply(qy.setFromAxisAngle(Y, Math.PI));
    m.wheels.setMatrixAt(i, m4.compose(p3.set(a.x, a.y, a.z), q, one));
  });
  m.wheels.instanceMatrix.needsUpdate = true;
}

export function makeCar(type) {
  const T = TYPES[type], B = bake(type);
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const near = new THREE.Group(); g.add(near);
  const body = new THREE.Mesh(B.body, bodyMat); near.add(body);
  const m = { g, near, body, bake: B, circles: B.circles, halo: [], pieces: [], wheels: null, roll: 0 };
  if (B.wheels) { m.wheels = new THREE.InstancedMesh(B.wheels.geo, bodyMat, B.wheels.at.length); near.add(m.wheels); placeWheels(m); }
  for (const p of B.pieces) {
    const pivot = new THREE.Group(); pivot.position.set(...p.pos); pivot.add(new THREE.Mesh(p.geo, bodyMat)); near.add(pivot);
    m.pieces.push({ name: p.name, spin: p.spin, pivot });
  }
  if (B.decal) near.add(m.decal = new THREE.Mesh(B.decal, decalMat));
  if (T.bar) {
    const by = B.top + 0.02, bz = 0.2;
    const bar = new THREE.Mesh(barGeo, barMat); bar.position.set(0, by + 0.09, bz); near.add(bar);
    const hr = new THREE.Sprite(haloRed), hb = new THREE.Sprite(haloBlue);
    hr.position.set(-0.3, by + 0.2, bz); hb.position.set(0.3, by + 0.2, bz); hr.visible = hb.visible = false;
    g.add(hr, hb); m.halo = [hr, hb];
  }
  m.far = new THREE.Mesh(B.far, farMat); m.far.visible = false; g.add(m.far);
  scene.add(g);
  return m;
}

/** Niveau de détail, ombre et roues selon la distance au joueur. */
export function carLod(m, dist, speed, dt) {
  const far = dist > LOD_FAR && !m.bake.pieces.length;
  m.near.visible = !far; m.far.visible = far;
  m.body.castShadow = dist < SHADOW_NEAR;
  m.g.visible = dist < 640;
  if (m.decal) m.decal.visible = dist < DECAL_NEAR;   // illisible plus loin
  if (m.wheels) {
    const close = dist < WHEEL_NEAR;
    m.wheels.visible = close;
    m.body.geometry = close ? m.bake.body : m.bake.rolled;
    if (close && speed > 0.2) { m.roll -= speed * dt / 0.4; placeWheels(m); }
  }
}

/** Charge les .glb utilisés, puis prépare la voiture de patrouille (et ses shaders) hors poursuite. */
export function prepareModels() {
  preloadVehicles(host.ctx, ['police_patrol', 'suv']).then(() => { cache.delete('patrol'); cache.delete('bri'); }).catch(() => {});
}
