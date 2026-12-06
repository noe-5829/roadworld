// Pool d'instances : UN InstancedMesh par modèle pour toute la scène (au lieu d'un par cellule) → peu d'appels de rendu, quel que soit le nombre de cellules.
// Une cellule alloue des emplacements à son chargement et les rend à son déchargement. Si un modèle est plein, l'objet est simplement omis.
export function createPool(ctx) {
  const THREE = ctx.THREE, meshes = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const dirty = new Set();
  const group = new THREE.Group(); group.name = 'arcade-pool'; ctx.scene.add(group);
  return {
    group,
    /** Déclare un modèle (clé, géométrie, matériau, capacité). */
    register(key, geo, mat, cap = 260) {
      if (meshes.has(key)) return;
      const im = new THREE.InstancedMesh(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im);
      meshes.set(key, { im, cap, free: [], top: 0 });
    },
    has: (key) => meshes.has(key),
    /** Place une instance ; renvoie son emplacement (ou -1 si plein). */
    add(key, x, y, z, yaw, sx, sy = sx, sz = sx) {
      const m = meshes.get(key); if (!m) return -1;
      const i = m.free.length ? m.free.pop() : m.top < m.cap ? m.top++ : -1; if (i < 0) return -1;
      e.set(0, yaw, 0); q.setFromEuler(e); m.im.setMatrixAt(i, m4.compose(p3.set(x, y, z), q, s3.set(sx, sy, sz)));
      m.im.count = m.top; dirty.add(m); return i;
    },
    /** Masque / libère un emplacement. */
    remove(key, i) { const m = meshes.get(key); if (!m || i < 0) return; m.im.setMatrixAt(i, zero); m.free.push(i); dirty.add(m); },
    flush() { for (const m of dirty) m.im.instanceMatrix.needsUpdate = true; dirty.clear(); },
    stats() { let n = 0, t = 0; for (const m of meshes.values()) { n += m.top - m.free.length; t++; } return { instances: n, models: t }; },
    dispose() { ctx.scene.remove(group); },
  };
}
