// Cultures (blé, maïs : touffes en code, fields.js) et nénuphars de la bibliothèque, en InstancedMesh à très courte distance de dessin : une centaine
// de triangles par touffe, donc seulement autour du joueur. Les champs sont de grandes taches de prairie (bruit déterministe), loin des routes et des villages ;
// les nénuphars poussent dans les eaux calmes peu profondes. Rien n'est cuit dans les cellules : zéro coût hors de ces zones.
import { noise2, hash2 } from './noise.js';
import { SEA } from './shape.js';
import { isField, isHarvested, fieldKind as kind } from './terrain.js';
import { wheatTuft, cornTuft } from './fields.js';

const CAP = { wheat: 80, corn: 55, lily: 36 }, R = 24, STEP = 2.6, LILY_STEP = 3.0;
const SPEC = { wheat: [wheatTuft, 1.15, 1.0], corn: [cornTuft, 1.1, 0.82], lily: ['lib_crop_lily', 1.6, 1.0] };   // [modèle (code ou bibliothèque), échelle horizontale, verticale]

export function createCrops(ctx, { models, material, heightAt }) {
  const THREE = ctx.THREE;
  const meshes = {}, group = new THREE.Group(); group.name = 'crops'; group.userData.noMirror = true;
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let lastX = 1e9, lastZ = 1e9, timer = 0, ready = false, fx = 0, fz = 0;          // (fx, fz) : regard à plat, (0, 0) = tout dessiner
  const BACK = -0.3;                                                              // derrière la caméra (au-delà d'environ 107°) : pas dessiné

  function init() {
    if (Object.values(SPEC).some(([name]) => typeof name === 'string' && !models.has(name))) return false;   // tout ou rien : sinon les maillages se recréent à chaque essai
    for (const [k, [name]] of Object.entries(SPEC)) {
      const code = typeof name === 'function', t = code ? name() : models.get(name);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(code ? t.col : t.col.map((c) => Math.min(1, 1.6 * Math.pow(c, 0.6))), 3));
      const m = new THREE.InstancedMesh(g, material, CAP[k]); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.name = 'crop:' + k;
      meshes[k] = m; group.add(m);
    }
    ctx.scene.add(group); return true;
  }
  function rebuild(cx, cz) {
    const list = { wheat: [], corn: [], lily: [] };
    const x0 = Math.floor((cx - R) / STEP) * STEP, z0 = Math.floor((cz - R) / STEP) * STEP;
    for (let x = x0; x < cx + R; x += STEP) for (let z = z0; z < cz + R; z += STEP) {
      const gx = Math.round(x / STEP), gz = Math.round(z / STEP), jx = (hash2(gx, gz, 1) - 0.5) * 1.2, jz = (hash2(gx, gz, 2) - 0.5) * 1.2, px = x + jx, pz = z + jz, d = Math.hypot(px - cx, pz - cz);
      if (d > R) continue;
      const h = heightAt(px, pz);
      if (isField(px, pz, h) && !isHarvested(px, pz)) list[kind(px, pz)].push([d, px, h, pz, hash2(gx, gz, 3) * 6.283, 0.85 + hash2(gx, gz, 4) * 0.35]);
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
      const lim = a.length === CAP[k] ? a[a.length - 1][0] : R;                 // plafond atteint : le bord est plus près que R
      let n = 0;
      for (let i = 0; i < a.length; i++) {
        if (a[i][0] > 6 && (a[i][1] - cx) * fx + (a[i][3] - cz) * fz < BACK * a[i][0]) continue;
        const [d, x, y, z, yaw, s] = a[i], g = Math.max(0.02, Math.min(1, (lim - d) / (lim * 0.35))), wide = s * (0.3 + 0.7 * g);   // au bord, la touffe pousse au lieu de surgir
        tmpQ.setFromAxisAngle(UP, yaw); tmpP.set(x, y - 0.05, z); tmpS.set(sh * wide, sv * s * g, sh * wide);
        tmpM.compose(tmpP, tmpQ, tmpS); m.setMatrixAt(n++, tmpM);
      }
      m.count = n; m.instanceMatrix.needsUpdate = true; m.visible = n > 0;
    }
  }
  return {
    update(dt, cam, forward) {
      if (!ready) { timer -= dt; if (timer > 0) return; timer = 1; ready = init(); if (!ready) return; }
      timer -= dt;
      const l = forward ? Math.hypot(forward.x, forward.z) : 0, nx = l > 0.7 ? forward.x / l : 0, nz = l > 0.7 ? forward.z / l : 0;   // regard très plongeant : tout
      const turned = (nx || nz ? nx * fx + nz * fz < 0.94 : !!(fx || fz));                 // tourné de plus de 20°
      if (timer > 0 && !turned && Math.hypot(cam.x - lastX, cam.z - lastZ) < 2) return;
      fx = nx; fz = nz;
      timer = 0.35; lastX = cam.x; lastZ = cam.z; rebuild(cam.x, cam.z);
    },
    dispose() { ctx.scene.remove(group); for (const m of Object.values(meshes)) m.geometry.dispose(); },
  };
}
