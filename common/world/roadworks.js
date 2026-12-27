// Chantiers au bord des autoroutes : files de cônes (TrafficCone.glb de la bibliothèque) en InstancedMesh, dessinés seulement autour du joueur.
// Zones déterministes (même endroit à chaque visite), posées sur le bas-côté, hors chaussée, hors carrefours et villages. Aucune collision (décor).
import { hash2 } from './noise.js';
import { SEA } from './shape.js';
import { roadX, roadZ, isHwy, nearestRoad, settlementNear, S, HWY_HALF } from './roads.js';

const R = 110, CAP = 48, SPACING = 420, GAP = 4.2, PER_ZONE = 9, SIDE = HWY_HALF + 1.7, SCALE = 0.55;

export function createRoadworks(ctx, { models, material, heightAt }) {
  const THREE = ctx.THREE, group = new THREE.Group(); group.name = 'roadworks';
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let mesh = null, lastX = 1e9, lastZ = 1e9, timer = 0;

  function init() {
    const t = models.has('lib_cone') && models.get('lib_cone'); if (!t) return false;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(t.col, 3));
    mesh = new THREE.InstancedMesh(g, material, CAP); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.name = 'roadworks:cones';
    group.add(mesh); ctx.scene.add(group); return true;
  }
  /** Position (x, z) à l'abscisse t le long de la route idx ; renvoie aussi la tangente. */
  function onRoad(vertical, idx, t) {
    let x, z, tx, tz;
    if (vertical) { x = roadX(idx, t); z = t; const dx = roadX(idx, t + 1) - roadX(idx, t - 1), l = Math.hypot(dx, 2); tx = dx / l; tz = 2 / l; }
    else { z = roadZ(idx, t); x = t; const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz); tx = 2 / l; tz = dz / l; }
    return { x, z, tx, tz };
  }
  function rebuild(cx, cz) {
    const list = [];
    const along = (vertical, idx) => {
      const c = vertical ? cz : cx;
      for (let k = Math.floor((c - R - 60) / SPACING); k <= Math.ceil((c + R + 60) / SPACING); k++) {
        if (hash2(idx, k, 931 + (vertical ? 0 : 1)) > 0.3) continue;                    // ~1 zone sur 3,3 tronçons de 420 m
        const side = hash2(idx, k, 932) > 0.5 ? 1 : -1, t0 = (k + 0.15) * SPACING;
        for (let n = 0; n < PER_ZONE; n++) {
          const p = onRoad(vertical, idx, t0 + n * GAP), px = p.x - p.tz * SIDE * side, pz = p.z + p.tx * SIDE * side, d = Math.hypot(px - cx, pz - cz);
          if (d > R) continue;
          const nr = nearestRoad(px, pz);
          if (nr.d < HWY_HALF + 1.0 || nr.d > HWY_HALF + 4) continue;                    // jamais sur la chaussée ; pas à un carrefour
          const y = heightAt(px, pz);
          if (y < SEA + 0.4 || settlementNear(px, pz)) continue;
          list.push([d, px, y, pz, hash2(idx, k * 31 + n, 933) * 6.283]);
        }
      }
    };
    for (let i = Math.floor((cx - R - 60) / S); i <= Math.ceil((cx + R + 60) / S); i++) if (isHwy(i)) along(true, i);
    for (let j = Math.floor((cz - R - 60) / S); j <= Math.ceil((cz + R + 60) / S); j++) if (isHwy(j)) along(false, j);
    list.sort((a, b) => a[0] - b[0]);
    const a = list.slice(0, CAP);
    const lim = list.length > CAP ? a[CAP - 1][0] : R;
    for (let i = 0; i < a.length; i++) {
      const [d, x, y, z, yaw] = a[i], k = SCALE * Math.max(0.02, Math.min(1, (lim - d) / 25));      // au bord du rayon, le cône grandit au lieu de surgir
      tmpQ.setFromAxisAngle(UP, yaw); tmpP.set(x, y - 0.02, z); tmpS.set(k, k, k);
      tmpM.compose(tmpP, tmpQ, tmpS); mesh.setMatrixAt(i, tmpM);
    }
    mesh.count = a.length; mesh.instanceMatrix.needsUpdate = true; mesh.visible = a.length > 0;
  }
  return {
    update(dt, cam) {
      timer -= dt;
      if (!mesh) { if (timer > 0) return; timer = 1; if (!init()) return; }
      if (timer > 0 && Math.hypot(cam.x - lastX, cam.z - lastZ) < 3) return;
      timer = 0.5; lastX = cam.x; lastZ = cam.z; rebuild(cam.x, cam.z);
    },
    dispose() { ctx.scene.remove(group); if (mesh) mesh.geometry.dispose(); },
  };
}
