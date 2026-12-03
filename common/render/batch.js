// Outils d'économie de dessin : instances (même modèle répété) et fusion de géométries statiques.

// ---------------------------------------------------------------------------------------------------------------------
// createInstanceBatch : un InstancedMesh avec couleur par instance et envoi au GPU par lots.
//   const b = createInstanceBatch(geo, mat, 500);
//   const i = b.add(x, y, z, { yaw, scale, color });  …  b.set(i, x, y, z, { yaw }) ;  b.remove(i) ;  b.commit();  // commit 1 fois/lot
// `remove` échange avec la dernière instance (les indices ne sont pas stables : garder l'indice renvoyé par add() jusqu'au remove).
// frustumCulled = false : un InstancedMesh r128 n'a que la sphère du modèle de base ; groupez par cellule du streamer pour le culling.
export function createInstanceBatch(geometry, material, max, opts = {}) {
  const THREE = window.THREE;
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.frustumCulled = false;
  mesh.castShadow = !!opts.castShadow; mesh.receiveShadow = !!opts.receiveShadow;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const useColor = opts.colors !== false;
  if (useColor) {                                     // créé d'avance (blanc) pour que le matériau compile avec USE_INSTANCING_COLOR
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));     // ⚠ AVANT mesh.count = 0 : r128 dimensionne le tampon sur `count`
    mesh.instanceColor.array.fill(1);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  mesh.count = 0;                                     // aucune instance dessinée tant qu'on n'en ajoute pas
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), c = new THREE.Color();
  let lo = Infinity, hi = -1, colorDirty = false;

  function write(i, x, y, z, o) {
    e.set(o && o.pitch || 0, o && o.yaw || 0, o && o.roll || 0, 'YXZ');
    q.setFromEuler(e);
    const sc = o && o.scale !== undefined ? o.scale : 1;
    if (o && o.scaleXYZ) s.set(o.scaleXYZ[0], o.scaleXYZ[1], o.scaleXYZ[2]); else s.set(sc, sc, sc);
    m.compose(p.set(x, y, z), q, s);
    mesh.setMatrixAt(i, m);
    if (o && o.color !== undefined && useColor) { mesh.setColorAt(i, c.set(o.color)); colorDirty = true; }
    if (i < lo) lo = i; if (i > hi) hi = i;
  }
  const batch = {
    mesh,
    get count() { return mesh.count; },
    get full() { return mesh.count >= max; },
    add(x, y, z, o) { if (mesh.count >= max) return -1; const i = mesh.count++; write(i, x, y, z, o); return i; },
    set(i, x, y, z, o) { write(i, x, y, z, o); },
    setColor(i, color) { if (useColor) { mesh.setColorAt(i, c.set(color)); colorDirty = true; } },
    /** Retire l'instance i (la dernière prend sa place). Renvoie l'indice de l'instance déplacée (ancien dernier) ou -1. */
    remove(i) {
      const last = mesh.count - 1;
      if (i < 0 || i > last) return -1;
      if (i !== last) {
        mesh.getMatrixAt(last, m); mesh.setMatrixAt(i, m);
        if (useColor) { mesh.getColorAt(last, c); mesh.setColorAt(i, c); colorDirty = true; }
        if (i < lo) lo = i; if (i > hi) hi = i;
      }
      mesh.count--;
      return i !== last ? last : -1;
    },
    clear() { mesh.count = 0; lo = Infinity; hi = -1; },
    /** Envoie au GPU uniquement la plage modifiée. À appeler une fois après un lot de modifications. */
    commit() {
      if (hi >= 0) {
        const a = mesh.instanceMatrix;
        a.updateRange.offset = lo * 16; a.updateRange.count = (hi - lo + 1) * 16; a.needsUpdate = true;
        if (colorDirty) {
          const ca = mesh.instanceColor;
          ca.updateRange.offset = lo * 3; ca.updateRange.count = (hi - lo + 1) * 3; ca.needsUpdate = true;
        }
      }
      lo = Infinity; hi = -1; colorDirty = false;
    },
    dispose() { mesh.dispose(); },
  };
  return batch;
}

// ---------------------------------------------------------------------------------------------------------------------
// mergeStatic : fusionne des meshes statiques en un mesh par matériau (1 appel de rendu au lieu de N).
//   const zone = mergeStatic(meshes, { relativeTo: cellGroup });   // → Object3D prêt à ajouter à la cellule
// Les meshes sources sont retirés de leur parent (et leurs géométries libérées si dispose:true — pas si elles sont partagées).
// Attributs gérés : position, normal, uv, color (rempli en blanc si absent d'une source qui a vertexColors).
export function mergeStatic(meshes, opts = {}) {
  const THREE = window.THREE;
  const groups = new Map();
  const inv = new THREE.Matrix4();
  if (opts.relativeTo) { opts.relativeTo.updateWorldMatrix(true, false); inv.copy(opts.relativeTo.matrixWorld).invert(); }
  const mat4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();

  for (const mesh of meshes) {
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.geometry) continue;
    mesh.updateWorldMatrix(true, false);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const g = mesh.geometry;
    const ranges = mats.length === 1 || !g.groups.length ? [{ start: 0, count: g.index ? g.index.count : g.attributes.position.count, mi: 0 }]
      : g.groups.map((gr) => ({ start: gr.start, count: gr.count, mi: gr.materialIndex }));
    for (const r of ranges) {
      const mat = mats[r.mi] || mats[0];
      let gp = groups.get(mat);
      if (!gp) { gp = { mat, parts: [], vertices: 0, indices: 0 }; groups.set(mat, gp); }
      gp.parts.push({ mesh, r });
    }
  }

  const out = new THREE.Group();
  out.name = opts.name || 'merged';
  for (const gp of groups.values()) {
    // 1) compte les sommets (géométries dé-indexées : plus simple et sans risque ; coût mémoire acceptable en statique)
    let total = 0;
    for (const { mesh, r } of gp.parts) total += r.count;
    const hasUv = gp.parts.every(({ mesh }) => mesh.geometry.attributes.uv);
    const wantColor = !!gp.mat.vertexColors;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
    const uv = hasUv ? new Float32Array(total * 2) : null, col = wantColor ? new Float32Array(total * 3).fill(1) : null;
    let o = 0;
    for (const { mesh, r } of gp.parts) {
      const g = mesh.geometry, idx = g.index, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, CO = g.attributes.color;
      mat4.copy(mesh.matrixWorld); if (opts.relativeTo) mat4.premultiply(inv);
      nm.getNormalMatrix(mat4);
      for (let k = 0; k < r.count; k++) {
        const vi = idx ? idx.getX(r.start + k) : r.start + k;
        v.fromBufferAttribute(P, vi).applyMatrix4(mat4); pos[o * 3] = v.x; pos[o * 3 + 1] = v.y; pos[o * 3 + 2] = v.z;
        if (N) { v.fromBufferAttribute(N, vi).applyNormalMatrix(nm).normalize(); nor[o * 3] = v.x; nor[o * 3 + 1] = v.y; nor[o * 3 + 2] = v.z; }
        if (uv) { uv[o * 2] = UV.getX(vi); uv[o * 2 + 1] = UV.getY(vi); }
        if (col && CO) { col[o * 3] = CO.getX(vi); col[o * 3 + 1] = CO.getY(vi); col[o * 3 + 2] = CO.getZ(vi); }
        o++;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, gp.mat);
    const first = gp.parts[0].mesh;
    mesh.castShadow = opts.castShadow ?? first.castShadow; mesh.receiveShadow = opts.receiveShadow ?? first.receiveShadow;
    out.add(mesh);
  }
  const seen = new Set();
  for (const mesh of meshes) {
    if (seen.has(mesh)) continue; seen.add(mesh);
    if (mesh.parent) mesh.parent.remove(mesh);
    if (opts.dispose && mesh.geometry && !(mesh.geometry.userData && mesh.geometry.userData.shared)) mesh.geometry.dispose();
  }
  return out.children.length === 1 && !opts.keepGroup ? out.children[0] : out;
}
