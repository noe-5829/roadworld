// Pièces répétées (membres des agents et des piétons, roues des voitures civiles) : celles qui ont la même géométrie et le même
// matériau sont dessinées en un seul appel. Les maillages d'origine restent animés ; masqués, ils ne servent que de positions.
import { camera, scene } from '../render/render-1.js';

const CAP = 96, FAR = 110, pools = new Map();
const view = new THREE.Frustum(), vp = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 4);
let owned = new Set(), before = new Set();

function shown(mesh, root) {
  for (let o = mesh.parent; o; o = o.parent) { if (!o.visible) return false; if (o === root) return true; }
  return false;
}
function partsOf(o) {
  const list = [];
  const take = root => root.traverse(m => { if (m.isMesh) list.push(m); });
  if (o.per) take(o.per.g); else for (const s of o.spins) take(s);      // personne : tout le corps · voiture : les roues
  return list;
}

/** À appeler une fois tout le monde placé (syncCops). Chaque liste contient des personnes ({per}) ou des voitures ({g, spins}). */
export function drawCrowd(...lists) {
  for (const p of pools.values()) p.n = 0;
  view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const swap = before; before = owned; owned = swap; owned.clear();
  for (const list of lists) for (const o of list || []) {
    const g = o.per ? o.per.g : o.g;
    if (!o.parts) o.parts = partsOf(o);
    owned.add(o);
    for (const m of o.parts) m.visible = false;
    ball.center.copy(g.position); ball.center.y += 1;
    if (!g.visible || !view.intersectsSphere(ball)) continue;
    if (o.per && ball.center.distanceToSquared(camera.position) > FAR * FAR) continue;   // quelques pixels à cette distance
    g.updateMatrixWorld(true);
    for (const m of o.parts) {
      if (!shown(m, g)) continue;                       // arme rangée, membres ou roues cachés au loin
      const key = m.geometry.id + ':' + m.material.id;
      let p = pools.get(key);
      if (!p) {
        const mesh = new THREE.InstancedMesh(m.geometry, m.material, CAP);
        mesh.frustumCulled = false; mesh.castShadow = m.castShadow; mesh.receiveShadow = m.receiveShadow; mesh.name = 'lot-pieces';
        scene.add(mesh);
        pools.set(key, p = { mesh, n: 0 });
      }
      if (p.n < CAP) p.mesh.setMatrixAt(p.n++, m.matrixWorld);
    }
  }
  // sorti des listes (voiture détruite devenue épave, par exemple) : on lui rend ses pièces
  for (const o of before) if (!owned.has(o)) { for (const m of o.parts) m.visible = true; o.parts = null; }
  for (const p of pools.values()) { p.mesh.count = p.n; p.mesh.visible = p.n > 0; if (p.n) p.mesh.instanceMatrix.needsUpdate = true; }
}
