// Lot d'allègement (agent 14) : la végétation de tous les tronçons visibles est dessinée en un lot par type, au lieu d'un appel
// par type ET par tronçon. Deux lots par type : proche (géométrie complète, ombres) et lointain (géométrie simplifiée, sans ombre).
// Les maillages instanciés des tronçons restent en mémoire et servent seulement de source ; ils ne sont plus dessinés.
// cullChunks (world-2.js) appelle GS.syncBatches à chaque image, une fois la visibilité des tronçons décidée.
import { GS } from '../engine/shared.js';
import { scene } from './render-1.js';

const NEAR = 100;                   // au-delà : géométrie simplifiée
const NEAR_OF = { bush: 30, oak: 60, birch: 60, willow: 60, acacia: 60, palm: 65, jungle: 75, cactus: 60 };   // les feuillages lourds plus tôt
const SMALL = 90;                   // herbe et fleurs : invisibles au-delà, on ne les dessine pas
const MOVE = 14;                    // on recompose les lots quand le joueur a bougé d'autant
const NO_SHADOW = { grass: 1, flower: 1, bush: 1, rock: 1 };
// part des instances dessinées selon l'éloignement du tronçon (réglage du lot perf de l'agent 9)
const keep = (k, dd) => k === 'bush' ? (dd >= 2 ? 0.4 : dd === 1 ? 0.7 : 1) : (dd >= 4 ? 0.35 : dd === 3 ? 0.5 : dd === 2 ? 0.75 : 1);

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

export function initBatches({ chunks, GEO, FAR, CH }) {
  const lots = new Map();           // clé « type:proche|loin » → { mesh, n, cap }
  const list = [];
  let lastSig = NaN, ax = 1e9, az = 1e9;

  function lot(kind, far, mat, need) {
    const key = kind + (far ? ':l' : ':p');
    let L = lots.get(key);
    if (L && L.cap >= need) return L;
    const cap = Math.max(64, Math.ceil(need * 1.5));
    if (L) { scene.remove(L.mesh); L.mesh.dispose(); }
    const mesh = new THREE.InstancedMesh(solid(far ? FAR[kind] : GEO[kind]), mat, cap);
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
