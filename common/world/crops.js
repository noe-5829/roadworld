// Cultures (blé, maïs) et nénuphars de la bibliothèque, en InstancedMesh à très courte distance de dessin (≈ 24 m) : quelques centaines de triangles
// par touffe, donc seulement autour du joueur. Les champs sont de grandes taches de prairie (bruit déterministe), loin des routes et des villages ;
// les nénuphars poussent dans les eaux calmes peu profondes. Rien n'est cuit dans les cellules : zéro coût hors de ces zones.
import { noise2, hash2 } from './noise.js';
import { biomeAt, SEA } from './shape.js';
import { nearestRoad, settlementNear } from './roads.js';

const CAP = { wheat: 40, corn: 30, lily: 36 }, R = 24, STEP = 3.4, LILY_STEP = 3.0;
const SPEC = { wheat: ['lib_crop_wheat', 3.0, 1.1], corn: ['lib_crop_corn', 2.4, 1.0], lily: ['lib_crop_lily', 1.6, 1.0] };   // [modèle, échelle horizontale, échelle verticale]

export function createCrops(ctx, { models, material, heightAt }) {
  const THREE = ctx.THREE;
  const meshes = {}, group = new THREE.Group(); group.name = 'crops';
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let lastX = 1e9, lastZ = 1e9, timer = 0, ready = false;

  function init() {
    for (const [k, [name]] of Object.entries(SPEC)) {
      const t = models.has(name) && models.get(name); if (!t) return false;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(t.col.map((c) => Math.min(1, 1.6 * Math.pow(c, 0.6))), 3));
      const m = new THREE.InstancedMesh(g, material, CAP[k]); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.name = 'crop:' + k;
      meshes[k] = m; group.add(m);
    }
    ctx.scene.add(group); return true;
  }
  const field = (x, z) => noise2(x / 70, z / 70, 11) > 0.6;
  const kind = (x, z) => noise2(x / 260 + 9, z / 260, 12) > 0.5 ? 'corn' : 'wheat';
  function crop(x, z, h) {
    if (h < SEA + 3 || h > 60 || !field(x, z) || biomeAt(x, z, h) !== 'plains') return false;
    if (nearestRoad(x, z).d < 16 || settlementNear(x, z)) return false;
    return true;
  }
  function rebuild(cx, cz) {
    const list = { wheat: [], corn: [], lily: [] };
    const x0 = Math.floor((cx - R) / STEP) * STEP, z0 = Math.floor((cz - R) / STEP) * STEP;
    for (let x = x0; x < cx + R; x += STEP) for (let z = z0; z < cz + R; z += STEP) {
      const gx = Math.round(x / STEP), gz = Math.round(z / STEP), jx = (hash2(gx, gz, 1) - 0.5) * 1.2, jz = (hash2(gx, gz, 2) - 0.5) * 1.2, px = x + jx, pz = z + jz, d = Math.hypot(px - cx, pz - cz);
      if (d > R) continue;
      const h = heightAt(px, pz);
      if (crop(px, pz, h)) list[kind(px, pz)].push([d, px, h, pz, hash2(gx, gz, 3) * 6.283, 0.85 + hash2(gx, gz, 4) * 0.35]);
    }
    const xl = Math.floor((cx - R) / LILY_STEP) * LILY_STEP, zl = Math.floor((cz - R) / LILY_STEP) * LILY_STEP;
    for (let x = xl; x < cx + R; x += LILY_STEP) for (let z = zl; z < cz + R; z += LILY_STEP) {
      const gx = Math.round(x / LILY_STEP), gz = Math.round(z / LILY_STEP), px = x + (hash2(gx, gz, 5) - 0.5) * 2.2, pz = z + (hash2(gx, gz, 6) - 0.5) * 2.2, d = Math.hypot(px - cx, pz - cz);
      if (d > R || noise2(px / 38, pz / 38, 13) < 0.25 || hash2(gx, gz, 7) > 0.55) continue;
      const h = heightAt(px, pz);
      if (h < SEA - 1.3 || h > SEA - 0.25) continue;                            // eau peu profonde
      list.lily.push([d, px, SEA - 0.02, pz, hash2(gx, gz, 8) * 6.283, 0.8 + hash2(gx, gz, 9) * 0.5]);
    }
    for (const k of Object.keys(list)) {
      const m = meshes[k], a = list[k].sort((p, q) => p[0] - q[0]).slice(0, CAP[k]), [, sh, sv] = SPEC[k];
      for (let i = 0; i < a.length; i++) {
        const [, x, y, z, yaw, s] = a[i];
        tmpQ.setFromAxisAngle(UP, yaw); tmpP.set(x, y - 0.05, z); tmpS.set(sh * s, sv * s, sh * s);
        tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(i, tmpM);
      }
      m.count = a.length; m.instanceMatrix.needsUpdate = true; m.visible = a.length > 0;
    }
  }
  return {
    update(dt, cam) {
      if (!ready) { timer -= dt; if (timer > 0) return; timer = 1; ready = init(); if (!ready) return; }
      timer -= dt;
      if (timer > 0 && Math.hypot(cam.x - lastX, cam.z - lastZ) < 5) return;
      timer = 0.35; lastX = cam.x; lastZ = cam.z; rebuild(cam.x, cam.z);
    },
    dispose() { ctx.scene.remove(group); for (const m of Object.values(meshes)) m.geometry.dispose(); },
  };
}
