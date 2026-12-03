// Nuages du style « plat » (Arcade) : quelques cubes blancs groupés, UN seul InstancedMesh (1 appel de rendu).
// Ils suivent la caméra en x/z (ciel jamais rattrapé) et dérivent doucement ; mise à jour des matrices ~10 fois/s.
export function createFlatClouds(ctx, { clouds = 7, radius = 420, height = 150 } = {}) {
  const THREE = ctx.THREE;
  const parts = [];                                           // [dx, dy, dz, sx, sy, sz] relatifs au centre du nuage
  const centers = [];
  for (let i = 0; i < clouds; i++) {
    const cx = (Math.random() * 2 - 1) * radius, cz = (Math.random() * 2 - 1) * radius, cy = height + Math.random() * 60;
    centers.push({ x: cx, y: cy, z: cz, first: parts.length });
    const n = 2 + (Math.random() * 3 | 0);
    for (let k = 0; k < n; k++) parts.push([(k - n / 2) * 22 + Math.random() * 8, Math.random() * 6, Math.random() * 14 - 7, 28 + Math.random() * 22, 12 + Math.random() * 8, 22 + Math.random() * 14]);
  }
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, parts.length);
  mesh.frustumCulled = false; mesh.name = 'sky-flat-clouds';
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let acc = 0, wind = 0;
  function write() {
    for (let i = 0; i < centers.length; i++) {
      const c = centers[i];
      const wx = ((c.x + wind + radius) % (2 * radius) + 2 * radius) % (2 * radius) - radius;       // boucle sans à-coup
      const end = i + 1 < centers.length ? centers[i + 1].first : parts.length;
      for (let k = c.first; k < end; k++) {
        const t = parts[k];
        p.set(wx + t[0], c.y + t[1], c.z + t[2]); s.set(t[3], t[4], t[5]);
        m.compose(p, q, s); mesh.setMatrixAt(k, m);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  write();
  return {
    mesh, material: mat,
    update(dt, speed = 3) { wind += dt * speed; acc += dt; if (acc > 0.1) { acc = 0; write(); } },
    follow(x, z) { mesh.position.x = x; mesh.position.z = z; },
    /** Couverture 0..1 → nombre de nuages visibles (les autres ne sont pas dessinés). */
    setCover(c) { const n = Math.max(0, Math.min(centers.length, Math.round(c * centers.length))); mesh.count = n < centers.length ? centers[n].first : parts.length; },
    dispose() { mesh.geometry.dispose(); mat.dispose(); },
  };
}
