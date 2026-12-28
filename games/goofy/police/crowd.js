// Agents à pied : un membre identique (même géométrie, même matériau) est dessiné en un seul appel pour tous les agents.
// Le squelette de chaque agent reste animé comme avant ; ses maillages ne servent plus que de positions.
import { camera, scene } from '../render/render-1.js';

const CAP = 16, pools = new Map();
const view = new THREE.Frustum(), vp = new THREE.Matrix4(), body = new THREE.Sphere(new THREE.Vector3(), 2.6);

function shown(mesh, root) {
  for (let o = mesh.parent; o; o = o.parent) { if (!o.visible) return false; if (o === root) return true; }
  return false;
}

/** À appeler une fois les agents placés (syncCops). */
export function drawOfficers(officers) {
  for (const p of pools.values()) p.n = 0;
  // un agent hors champ n'entre pas dans les lots : sinon un lot se dessinerait alors qu'on ne voit personne
  if (officers.length) view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const o of officers) {
    const g = o.per.g;
    if (!o.parts) { o.parts = []; g.traverse(m => { if (m.isMesh) { o.parts.push(m); m.visible = false; } }); }
    body.center.copy(g.position); body.center.y += 1;
    if (!g.visible || !view.intersectsSphere(body)) continue;
    g.updateMatrixWorld(true);
    for (const m of o.parts) {
      if (!shown(m, g)) continue;                       // arme rangée, membres cachés au loin
      const key = m.geometry.id + ':' + m.material.id;
      let p = pools.get(key);
      if (!p) {
        const mesh = new THREE.InstancedMesh(m.geometry, m.material, CAP);
        mesh.frustumCulled = false; mesh.castShadow = m.castShadow; mesh.receiveShadow = m.receiveShadow; mesh.name = 'agents';
        scene.add(mesh);
        pools.set(key, p = { mesh, n: 0 });
      }
      if (p.n < CAP) p.mesh.setMatrixAt(p.n++, m.matrixWorld);
    }
  }
  for (const p of pools.values()) { p.mesh.count = p.n; p.mesh.visible = p.n > 0; if (p.n) p.mesh.instanceMatrix.needsUpdate = true; }
}
