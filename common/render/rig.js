// Fusion de pièces rigides animées : N meshes qui bougent en bloc (pattes, tête, queue d'un animal, roues d'une voiture…) → UN SkinnedMesh par matériau.
// Chaque pièce d'origine reste dans la scène, masquée, et sert d'« os » : l'animation par code (position, rotation, échelle) continue de la piloter,
// rien à changer dans le code d'animation. Coût : 1 appel de rendu (et 1 dans la passe d'ombres) au lieu de N ; mêmes triangles ; habillage sur le GPU.
// Convient quand : les pièces sont rigides (pas de déformation), ne changent pas de matériau, ne sont ni retirées ni cachées une à une
// (les dégâts de véhicule détachent des pièces : ne pas l'utiliser là). `restore()` remet les pièces d'origine.
//
//   const batch = batchRigidMeshes(THREE, creature.group);        // après construction, avant le premier rendu
//   batch.stats  // { meshes: 7, skinned: 1 }
//   batch.restore();                                              // ou batch.dispose() pour libérer
//
// Notes de mise en œuvre (Three r128) : le matériau doit avoir `skinning: true` : on en crée UNE variante par matériau d'origine (partagée par tous les lots).
// La sphère englobante est agrandie (membres qui dépassent de la pose de repos). Les géométries fusionnées sont partagées entre instances qui ont la
// même clé de cache (`cacheKey`, par défaut : géométries et poses de repos identiques).

const skinnedMats = new WeakMap();        // matériau d'origine → variante skinning
const geoCache = new WeakMap();           // THREE → Map(clé → { geometry, order })

function skinnedVariant(mat) {
  let s = skinnedMats.get(mat);
  if (!s) { s = mat.clone(); s.skinning = true; s.userData = Object.assign({}, mat.userData, { skinnedOf: mat.uuid }); skinnedMats.set(mat, s); }
  return s;
}

/** Fusionne les meshes rigides de `root` (même matériau) en SkinnedMesh. Renvoie { skinned[], stats, restore(), dispose() }. */
export function batchRigidMeshes(THREE, root, opts = {}) {
  root.updateMatrixWorld(true);
  const minParts = opts.minParts || 2;
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.visible || Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position) return;
    if (opts.filter && !opts.filter(o)) return;
    let l = byMat.get(o.material); if (!l) byMat.set(o.material, l = []); l.push(o);
  });
  const handle = { skinned: [], hidden: [], stats: { meshes: 0, skinned: 0 }, restore, dispose };
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const cacheMap = (() => { let m = geoCache.get(THREE); if (!m) geoCache.set(THREE, m = new Map()); return m; })();

  for (const [mat, meshes] of byMat) {
    if (meshes.length < minParts) continue;
    // transformation de chaque pièce vers le repère de `root`, à l'état de repos actuel
    const mats = meshes.map((m) => new THREE.Matrix4().multiplyMatrices(rootInv, m.matrixWorld));
    const key = opts.cacheKey ? opts.cacheKey + '|' + mat.uuid : meshes.map((m, i) => m.geometry.uuid + ':' + mats[i].elements.map((x) => Math.round(x * 1e4)).join(',')).join('|') + '|' + mat.uuid;
    let entry = cacheMap.get(key);
    if (!entry) {
      let total = 0, hasColor = true;
      for (const m of meshes) { total += m.geometry.attributes.position.count; hasColor = hasColor && !!m.geometry.attributes.color; }
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = hasColor ? new Float32Array(total * 3) : null;
      const idx = new Uint16Array(total * 4), wgt = new Float32Array(total * 4);
      const index = []; let o = 0, anyIndex = false;
      const v = new THREE.Vector3(), nm = new THREE.Matrix3();
      meshes.forEach((m, bi) => {
        const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; nm.getNormalMatrix(mats[bi]);
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(mats[bi]); pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z;
          if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[(o + i) * 3] = v.x; nor[(o + i) * 3 + 1] = v.y; nor[(o + i) * 3 + 2] = v.z; }
          if (col) { col[(o + i) * 3] = C.getX(i); col[(o + i) * 3 + 1] = C.getY(i); col[(o + i) * 3 + 2] = C.getZ(i); }
          idx[(o + i) * 4] = bi; wgt[(o + i) * 4] = 1;
        }
        if (g.index) { anyIndex = true; for (let i = 0; i < g.index.count; i++) index.push(g.index.getX(i) + o); }
        else for (let i = 0; i < P.count; i++) index.push(o + i);
        o += P.count;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
      geo.setIndex(total > 65535 ? new THREE.BufferAttribute(new Uint32Array(index), 1) : new THREE.BufferAttribute(new Uint16Array(index), 1));
      geo.computeBoundingSphere(); geo.boundingSphere.radius = geo.boundingSphere.radius * (opts.inflate || 1.6) + 0.2;   // les membres dépassent de la pose de repos
      geo.userData.shared = true;                                                       // partagée : ne pas la libérer avec un seul propriétaire
      entry = { geometry: geo }; cacheMap.set(key, entry);
    }
    const skel = new THREE.Skeleton(meshes);                                             // os = pièces d'origine (matrixWorld à jour par la hiérarchie)
    const sm = new THREE.SkinnedMesh(entry.geometry, skinnedVariant(mat));
    sm.name = (opts.name || 'rigid-batch'); sm.frustumCulled = opts.frustumCulled !== false;
    sm.castShadow = meshes.some((m) => m.castShadow); sm.receiveShadow = meshes.some((m) => m.receiveShadow); sm.renderOrder = meshes[0].renderOrder;
    root.add(sm); sm.updateMatrixWorld(true);
    sm.bind(skel, sm.matrixWorld);                                                       // pose de repos = pose actuelle
    for (const m of meshes) { m.visible = false; handle.hidden.push(m); }
    handle.skinned.push(sm); handle.stats.meshes += meshes.length; handle.stats.skinned++;
    handle._skeletons = (handle._skeletons || []).concat(skel);
  }
  function restore() { for (const s of handle.skinned) s.parent && s.parent.remove(s); for (const m of handle.hidden) m.visible = true; handle.skinned.length = 0; handle.hidden.length = 0; if (handle._skeletons) handle._skeletons.forEach((k) => k.dispose()); handle._skeletons = []; }
  function dispose() { restore(); }
  return handle;
}
