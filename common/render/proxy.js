// Remplaçant lointain : un objet articulé de N meshes et P matériaux (une voiture : 9 meshes, 5 matériaux, + 7 appels d'ombre) devient, au-delà d'une
// distance, UN seul mesh statique (couleurs de matériau cuites en couleurs de sommet, aucune ombre) : 1 appel de rendu au lieu de 9 + 7.
// À courte distance, rien ne change. Les pièces d'origine ne sont que masquées : elles continuent d'être animées, le retour en proche est immédiat.
//
//   const far = createFarProxy(THREE, vehicle.group, { distance: 70 });
//   // à chaque image (peu coûteux : un calcul de distance) :
//   far.update(camera);
//   far.dispose();   // libère le proxy et remet les pièces visibles
//
// Limites : le proxy garde la pose du moment où il est fabriqué (roues, portières) ; `refresh()` le refabrique (après un changement de peinture, de dégâts).
// Les verres transparents et les feux sont cuits en couleur pleine. Ne pas utiliser si un autre code montre/masque lui-même les pièces pendant que l'objet est loin.

const shared = new WeakMap();           // THREE → matériau commun des proxys

function proxyMaterial(THREE) {
  let m = shared.get(THREE);
  if (!m) { m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.name = 'far-proxy'; shared.set(THREE, m); }
  return m;
}

function bake(THREE, root, opts) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert(), parts = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
    if (o.name === 'far-proxy' || (opts.filter && !opts.filter(o))) return;
    parts.push(o);
  });
  if (!parts.length) return null;
  let total = 0, tri = 0;
  for (const m of parts) { total += m.geometry.attributes.position.count; tri += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), index = total > 65535 ? new Uint32Array(tri) : new Uint16Array(tri);
  const v = new THREE.Vector3(), mm = new THREE.Matrix4(), nm = new THREE.Matrix3(), c = new THREE.Color();
  let o = 0, ti = 0;
  for (const m of parts) {
    mm.multiplyMatrices(rootInv, m.matrixWorld); nm.getNormalMatrix(mm);
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, mat = Array.isArray(m.material) ? m.material[0] : m.material;
    c.set(mat && mat.color ? mat.color : 0xffffff); if (mat && mat.emissive) { c.r = Math.min(1, c.r + mat.emissive.r); c.g = Math.min(1, c.g + mat.emissive.g); c.b = Math.min(1, c.b + mat.emissive.b); }
    const tint = mat && mat.vertexColors && C;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mm); pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z;
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[(o + i) * 3] = v.x; nor[(o + i) * 3 + 1] = v.y; nor[(o + i) * 3 + 2] = v.z; }
      col[(o + i) * 3] = c.r * (tint ? C.getX(i) : 1); col[(o + i) * 3 + 1] = c.g * (tint ? C.getY(i) : 1); col[(o + i) * 3 + 2] = c.b * (tint ? C.getZ(i) : 1);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) index[ti++] = g.index.getX(i) + o; else for (let i = 0; i < P.count; i++) index[ti++] = o + i;
    o += P.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.computeBoundingSphere();
  return { parts, geo };
}

/**
 * @param {object} THREE
 * @param {Object3D} root  objet articulé (ses meshes visibles à cet instant sont fusionnés dans le repère de `root`)
 * @param {object} [o]
 * @param {number} [o.distance=60]   distance caméra → objet à partir de laquelle on affiche le proxy (m)
 * @param {number} [o.hysteresis=0.1]  marge (10 %) pour éviter le clignotement au seuil
 * @param {boolean} [o.shadow=false]  le proxy projette-t-il une ombre ? (non : c'est l'économie principale)
 * @param {(mesh)=>boolean} [o.filter]  pièces à inclure
 */
export function createFarProxy(THREE, root, o = {}) {
  const dist = o.distance || 60, hyst = o.hysteresis != null ? o.hysteresis : 0.1, tmp = new THREE.Vector3();
  let baked = bake(THREE, root, o), mesh = null, far = false, hidden = [];
  if (!baked) return { update() {}, refresh() {}, dispose() {}, get far() { return false; }, mesh: null };
  const make = () => { mesh = new THREE.Mesh(baked.geo, proxyMaterial(THREE)); mesh.name = 'far-proxy'; mesh.castShadow = !!o.shadow; mesh.receiveShadow = false; mesh.visible = false; root.add(mesh); };
  make();
  function set(on) {
    if (on === far) return; far = on;
    if (on) { hidden = baked.parts.filter((p) => p.visible); for (const p of hidden) p.visible = false; mesh.visible = true; }
    else { for (const p of hidden) p.visible = true; hidden = []; mesh.visible = false; }
  }
  return {
    get mesh() { return mesh; }, get far() { return far; },
    /** À appeler à chaque image : montre le proxy au-delà de `distance`, les vraies pièces en deçà. */
    update(camera) {
      tmp.setFromMatrixPosition(root.matrixWorld); const d = tmp.distanceTo(camera.position);
      if (!far && d > dist * (1 + hyst)) set(true); else if (far && d < dist * (1 - hyst)) set(false);
    },
    /** Refabrique le proxy (après un changement de peinture ou de dégâts). */
    refresh() { const was = far; set(false); if (mesh) { root.remove(mesh); mesh.geometry.dispose(); } baked = bake(THREE, root, o); if (baked) { make(); if (was) set(true); } },
    dispose() { set(false); if (mesh) { root.remove(mesh); mesh.geometry.dispose(); mesh = null; } },
  };
}
