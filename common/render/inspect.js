// Profileur d'appels de rendu : d'où viennent les « appels » de renderer.info ? Compte, par groupe d'objets, ce que Three dessinerait
// dans la passe principale ET dans la passe d'ombres, et repère ce qui pourrait être instancié ou fusionné.
// Outil de diagnostic (jamais appelé par les jeux) : inspectScene(THREE, scene, camera) → { calls, shadowCalls, tris, groups[], … }.
// Estimation (pas de lecture du GPU) : à comparer avec renderer.info.render.calls ; écart attendu < 5 %.

const _fr = {}, _sph = {};

function makeFrustum(THREE, projection, worldInverse) {
  if (!_fr.f) { _fr.f = new THREE.Frustum(); _fr.m = new THREE.Matrix4(); _sph.s = new THREE.Sphere(); }
  _fr.m.multiplyMatrices(projection, worldInverse);
  const f = new THREE.Frustum(); f.setFromProjectionMatrix(_fr.m); return f;
}

function triCount(g, count, group) {
  const n = group ? group.count : (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0));
  return Math.floor(n / 3) * count;
}

/**
 * @param {object} THREE
 * @param {Object3D} scene
 * @param {Camera} camera
 * @param {object} [o]
 * @param {number} [o.depth=1]   profondeur du regroupement : 1 = enfants directs de la scène, 2 = petits-enfants…
 * @param {DirectionalLight} [o.light]  lumière d'ombre (par défaut : la première DirectionalLight qui projette)
 */
export function inspectScene(THREE, scene, camera, o = {}) {
  scene.updateMatrixWorld(); camera.updateMatrixWorld();
  const frustum = makeFrustum(THREE, camera.projectionMatrix, camera.matrixWorldInverse);
  let light = o.light || null;
  if (!light) scene.traverse((x) => { if (!light && x.isDirectionalLight && x.castShadow) light = x; });
  const sfrustum = light && light.shadow && light.shadow.camera ? makeFrustum(THREE, light.shadow.camera.projectionMatrix, light.shadow.camera.matrixWorldInverse) : null;
  const depth = o.depth || 1, groups = new Map(), seen = new Map();
  const out = { calls: 0, shadowCalls: 0, tris: 0, shadowTris: 0, meshes: 0, instanced: 0, hiddenMeshes: 0, groups: [], instanceable: 0, geometries: 0, materials: 0 };
  const geos = new Set(), mats = new Set();

  const inside = (obj, fr) => {
    if (!obj.frustumCulled) return true;
    const g = obj.geometry; if (!g) return true;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingSphere) return true;
    _sph.s.copy(g.boundingSphere).applyMatrix4(obj.matrixWorld);
    return fr.intersectsSphere(_sph.s);
  };
  const keyOf = (path) => path.slice(0, depth).map((n) => n.name || n.type + (n.userData && n.userData.kind ? ':' + n.userData.kind : '')).join(' / ') || 'scène';

  const walk = (obj, path) => {
    if (!obj.visible) return;
    const here = obj === scene ? path : path.concat(obj);
    if (obj.isMesh || obj.isLine || obj.isPoints || obj.isSprite) {
      if (camera.layers.test(obj.layers) || (sfrustum && obj.castShadow)) {
        out.meshes++;
        const g = obj.geometry, m = obj.material, isArr = Array.isArray(m);
        let main = 0, mainTris = 0, shadow = 0, shadowTris = 0;
        const inst = obj.isInstancedMesh ? obj.count : 1;
        if (obj.isInstancedMesh) out.instanced++;
        if (camera.layers.test(obj.layers) && inside(obj, frustum) && (!obj.isInstancedMesh || obj.count > 0)) {
          if (isArr && g.groups.length) { for (const gr of g.groups) if (m[gr.materialIndex] && m[gr.materialIndex].visible !== false && gr.count > 0) { main++; mainTris += obj.isMesh ? triCount(g, inst, gr) : 0; } }
          else { main = 1; mainTris = obj.isMesh ? triCount(g, inst) : 0; }
        }
        if (sfrustum && obj.castShadow && obj.isMesh && (!obj.isInstancedMesh || obj.count > 0) && inside(obj, sfrustum)) {
          shadow = isArr && g.groups.length ? g.groups.filter((gr) => m[gr.materialIndex] && gr.count > 0).length : 1; shadowTris = triCount(g, inst) * shadow;
        }
        if (main || shadow) {
          const k = keyOf(here); let e = groups.get(k);
          if (!e) groups.set(k, e = { key: k, calls: 0, shadowCalls: 0, tris: 0, meshes: 0, instanceable: 0, geos: new Set(), mats: new Set() });
          e.calls += main; e.shadowCalls += shadow; e.tris += mainTris; e.meshes++; e.geos.add(g.uuid);
          (isArr ? m : [m]).forEach((x) => { if (x) { e.mats.add(x.uuid); mats.add(x.uuid); } }); geos.add(g.uuid);
          out.calls += main; out.shadowCalls += shadow; out.tris += mainTris; out.shadowTris += shadowTris;
          // même géométrie + même matériau, mesh ordinaire : instanciable (le premier reste, les suivants se gagnent)
          if (obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && !isArr) {
            const sk = g.uuid + '|' + m.uuid, n = (seen.get(sk) || 0) + 1; seen.set(sk, n);
            if (n > 1) { e.instanceable++; out.instanceable++; }
          }
        }
      } else out.hiddenMeshes++;
    }
    for (const c of obj.children) walk(c, here);
  };
  walk(scene, []);
  out.groups = [...groups.values()].map((e) => ({ key: e.key, calls: e.calls, shadowCalls: e.shadowCalls, tris: e.tris, meshes: e.meshes, instanceable: e.instanceable, geometries: e.geos.size, materials: e.mats.size })).sort((a, b) => (b.calls + b.shadowCalls) - (a.calls + a.shadowCalls));
  out.geometries = geos.size; out.materials = mats.size; out.total = out.calls + out.shadowCalls;
  return out;
}

/** Tableau texte lisible (console) : « groupe · appels · ombres · triangles · meshes · instanciables ». */
export function formatInspect(r, top = 14) {
  const lines = [`total ≈ ${r.total} appels (principale ${r.calls} + ombres ${r.shadowCalls}) · ${(r.tris / 1000).toFixed(0)} k triangles · ${r.meshes} meshes · ${r.materials} matériaux · ${r.geometries} géométries · instanciables ${r.instanceable}`];
  for (const g of r.groups.slice(0, top)) lines.push(`${String(g.calls).padStart(4)} + ${String(g.shadowCalls).padStart(3)} ombres · ${String(Math.round(g.tris / 1000)).padStart(5)} k tri · ${String(g.meshes).padStart(4)} meshes · inst. ${String(g.instanceable).padStart(3)} · ${g.materials} mat · ${g.key}`);
  return lines.join('\n');
}
