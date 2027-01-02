// Lot d'allègement (agent 14) : la végétation de tous les tronçons visibles est dessinée en un lot par type, au lieu d'un appel
// par type ET par tronçon. Deux lots par type : proche (géométrie complète, ombres) et lointain (géométrie simplifiée, sans ombre).
// Les maillages instanciés des tronçons restent en mémoire et servent seulement de source ; ils ne sont plus dessinés.
// cullChunks (world-2.js) appelle GS.syncBatches à chaque image, une fois la visibilité des tronçons décidée.
import { GS } from '../engine/shared.js';
import { camera, scene } from './render-1.js';
import { shrinkNearCamera } from '../../../common/render/index.js';

const NEAR = 100;                   // au-delà : géométrie simplifiée
const NEAR_OF = { pine: 75, snowpine: 75, bush: 30, oak: 60, birch: 60, willow: 60, acacia: 60, palm: 65, jungle: 75, cactus: 60 };   // les feuillages lourds plus tôt
const SMALL = 70;                   // herbe et fleurs : invisibles au-delà, on ne les dessine pas
const MOVE = 14;                    // on recompose les lots quand le joueur a bougé d'autant
const NO_SHADOW = { grass: 1, flower: 1, bush: 1, rock: 1 };
// part des instances dessinées selon l'éloignement du tronçon (réglage du lot perf de l'agent 9)
const keep = (k, dd) => k === 'bush' ? (dd >= 2 ? 0.35 : dd === 1 ? 0.65 : 1) : (dd >= 4 ? 0.28 : dd === 3 ? 0.42 : dd === 2 ? 0.62 : 1);

// les cônes et cylindres de three.js contiennent des triangles plats (aire nulle) : on les retire, l'image est identique
const lean = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Triangle();
function solid(geo) {
  let out = lean.get(geo);
  if (out) return out;
  const src = geo.index ? geo.toNonIndexed() : geo, P = src.attributes.position, keepI = [];
  for (let i = 0; i < P.count; i += 3) {
    T.set(A.fromBufferAttribute(P, i), B.fromBufferAttribute(P, i + 1), C.fromBufferAttribute(P, i + 2));
    if (T.getArea() > 1e-6) keepI.push(i, i + 1, i + 2);
  }
  out = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(src.attributes)) {
    const n = at.itemSize, a = new at.array.constructor(keepI.length * n);
    keepI.forEach((v, k) => { for (let j = 0; j < n; j++) a[k * n + j] = at.array[v * n + j]; });
    out.setAttribute(name, new THREE.BufferAttribute(a, n, at.normalized));
  }
  out.computeBoundingSphere();
  lean.set(geo, out);
  return out;
}

// ---------- terrain lointain : tous les tronçons en maillage allégé sont réunis en un seul (un appel au lieu d'une vingtaine) ----------
// sommets utiles d'un tronçon, sans ceux que le maillage allégé n'emploie pas
function compact(geo) {
  const idx = geo.userData.lodIdx[1].array, map = new Map(), used = [], out = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i++) {
    let n = map.get(idx[i]);
    if (n === undefined) { n = used.length; used.push(idx[i]); map.set(idx[i], n); }
    out[i] = n;
  }
  const take = name => { const a = geo.attributes[name].array, r = new Float32Array(used.length * 3); used.forEach((v, k) => { r[k * 3] = a[v * 3]; r[k * 3 + 1] = a[v * 3 + 1]; r[k * 3 + 2] = a[v * 3 + 2]; }); return r; };
  return { idx: out, n: used.length, position: take('position'), normal: take('normal'), color: take('color') };
}
function terrainLot(chunks, CH) {
  let mesh = null, sig = '', ax = 0, az = 0;
  const list = [];
  function build(mat) {
    let nv = 0, ni = 0;
    for (const c of list) { const k = c.compact || (c.compact = compact(c.geo)); nv += k.n; ni += k.idx.length; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    ax = list[0].cx * CH; az = list[0].cz * CH;
    let v = 0, i = 0;
    for (const c of list) {
      const k = c.compact, dx = c.cx * CH - ax, dz = c.cz * CH - az;
      pos.set(k.position, v * 3); nor.set(k.normal, v * 3); col.set(k.color, v * 3);
      for (let j = 0; j < k.n; j++) { pos[(v + j) * 3] += dx; pos[(v + j) * 3 + 2] += dz; }
      for (let j = 0; j < k.idx.length; j++) idx[i + j] = k.idx[j] + v;
      v += k.n; i += k.idx.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (!mesh) { mesh = new THREE.Mesh(g, mat); mesh.name = 'lot-terrain'; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); }
    else { mesh.geometry.dispose(); mesh.geometry = g; }
  }
  const view = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere();
  return (ox, oz) => {
    list.length = 0;
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let s = '', mat = null;
    for (const c of chunks.values()) {
      const t = c.terrain || (c.terrain = c.group.children.find(m => m.geometry === c.geo));
      if (!t) continue;
      const far = c.group.visible && c.geo.userData.lod === 1;
      t.visible = !far;
      if (!far) continue;
      // le moteur écartait chaque terrain hors champ : réunis, c'est à nous de le faire (sinon on dessine aussi derrière soi)
      if (!c.geo.boundingSphere) c.geo.computeBoundingSphere();
      ball.copy(c.geo.boundingSphere).translate(t.parent.position);
      if (!view.intersectsSphere(ball)) continue;
      list.push(c); s += t.id + ','; mat = t.material;
    }
    if (s !== sig) { sig = s; if (list.length) build(mat); }
    if (mesh) { mesh.visible = list.length > 0; mesh.position.set(ax - ox, 0, az - oz); }
  };
}

export function initBatches({ chunks, GEO, FAR, CH }) {
  const terrain = terrainLot(chunks, CH);
  const lots = new Map();           // clé « type:proche|loin » → { mesh, n, cap }
  const list = [];
  let lastSig = NaN, ax = 1e9, az = 1e9;

  function lot(kind, far, mat, need) {
    const key = kind + (far ? ':l' : ':p');
    let L = lots.get(key);
    if (L && L.cap >= need) return L;
    const cap = Math.max(64, Math.ceil(need * 1.5));
    if (L) { scene.remove(L.mesh); L.mesh.dispose(); }
    const mesh = new THREE.InstancedMesh(solid(far ? FAR[kind] : GEO[kind]), far || NO_SHADOW[kind] ? mat : shrinkNearCamera(mat, { pres: 3, loin: 11, couloir: { demi: 2.6, fond: 10 } }), cap);   // arbre contre la caméra ou entre elle et la voiture : aminci
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = !far && !NO_SHADOW[kind];
    mesh.name = 'lot-' + key;
    scene.add(mesh);
    L = { mesh, cap, n: 0, kind, far };
    lots.set(key, L);
    return L;
  }

  function fill() {
    const P = GS.P, need = new Map();
    for (const [m, c] of list) { const k = m.userData.kind, e = need.get(k) || [0, m.material]; e[0] += m.count; need.set(k, e); }
    for (const L of lots.values()) L.n = 0;
    for (const [kind, [total, mat]] of need) { lot(kind, false, mat, total); if (FAR[kind]) lot(kind, true, mat, total); }
    for (const [m, c, dd] of list) {
      const kind = m.userData.kind, src = m.instanceMatrix.array, tint = m.instanceColor && m.instanceColor.array;
      const n = dd >= 1 ? Math.ceil(m.count * keep(kind, dd)) : m.count;
      const ox = c.cx * CH, oz = c.cz * CH, near = lots.get(kind + ':p'), far = lots.get(kind + ':l'), lim = (NEAR_OF[kind] || NEAR) ** 2;
      for (let i = 0; i < n; i++) {
        const s = i * 16, x = ox + src[s + 12], z = oz + src[s + 14];
        if (!far && (kind === 'grass' || kind === 'flower') && (x - P.x) * (x - P.x) + (z - P.z) * (z - P.z) > SMALL * SMALL) continue;
        const L = far && (x - P.x) * (x - P.x) + (z - P.z) * (z - P.z) > lim ? far : near;
        const a = L.mesh.instanceMatrix.array, o = L.n * 16;
        for (let j = 0; j < 16; j++) a[o + j] = src[s + j];
        a[o + 12] = x - ax; a[o + 14] = z - az;
        const col = L.mesh.instanceColor.array, t = L.n * 3;
        col[t] = tint ? tint[i * 3] : 1; col[t + 1] = tint ? tint[i * 3 + 1] : 1; col[t + 2] = tint ? tint[i * 3 + 2] : 1;
        L.n++;
      }
    }
    for (const L of lots.values()) {
      L.mesh.count = L.n; L.mesh.visible = L.n > 0;
      L.mesh.instanceMatrix.needsUpdate = true; L.mesh.instanceColor.needsUpdate = true;
    }
  }

  GS.syncBatches = (ox, oz, pcx, pcz) => {
    terrain(ox, oz);
    list.length = 0;
    let sig = 0;
    for (const c of chunks.values()) {
      const dd = Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz));
      for (const m of c.meshes) {
        if (!m.isInstancedMesh || !GEO[m.userData.kind]) continue;
        if (c.group.visible && m.visible) { list.push([m, c, dd]); sig = (Math.imul(sig, 31) + m.id * 8 + Math.min(dd, 7)) | 0; }
        m.visible = false;
      }
    }
    if (sig !== lastSig || Math.hypot(GS.P.x - ax, GS.P.z - az) > MOVE) {
      lastSig = sig; ax = GS.P.x; az = GS.P.z;
      fill();
    }
    for (const L of lots.values()) L.mesh.position.set(ax - ox, 0, az - oz);
  };
}
