// Glissières de sécurité sur les remblais hauts : là où la chaussée d'une autoroute domine de plus de 5 m le relief naturel de chaque côté
// (le sol y est un remblais plein), on pose un rail gris des deux côtés. Visuel seulement (aucune collision), InstancedMesh, autour du joueur.
import { naturalHeight } from './shape.js';
import { viewpointNear } from './viewpoints.js';
import { roadX, roadZ, roadHeight, isHwy, settlementNear, S, HWY_HALF } from './roads.js';

const R = 120, CAP = 160, STEP = 4, SIDE = HWY_HALF + 1.0, FILL = 5, LEN = 4.05;

export function createGuardrails(ctx, { material, heightAt }) {
  const THREE = ctx.THREE, group = new THREE.Group(); group.name = 'guardrails';
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  const ONE = new THREE.Vector3(1, 1, 1), shear = new THREE.Matrix4();
  let mesh = null, lastX = 1e9, lastZ = 1e9, timer = 0;

  function init() {
    const g = new THREE.BoxGeometry(LEN, 0.32, 0.12).toNonIndexed();           // lisse
    const post = new THREE.BoxGeometry(0.1, 0.75, 0.1).toNonIndexed(); post.translate(0, -0.2, 0);
    const parts = [g, post], pos = [], nor = [];
    for (const p of parts) { pos.push(...p.attributes.position.array); nor.push(...p.attributes.normal.array); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    const col = new Float32Array(pos.length); for (let i = 0; i < col.length; i += 3) { col[i] = 0.62; col[i + 1] = 0.64; col[i + 2] = 0.66; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mesh = new THREE.InstancedMesh(geo, material, CAP); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.name = 'guardrails:rails';
    group.add(mesh); ctx.scene.add(group);
  }
  const onRoad = (vertical, idx, t) => {
    if (vertical) { const x = roadX(idx, t), dx = roadX(idx, t + 1) - roadX(idx, t - 1), l = Math.hypot(dx, 2); return { x, z: t, tx: dx / l, tz: 2 / l }; }
    const z = roadZ(idx, t), dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz); return { x: t, z, tx: 2 / l, tz: dz / l };
  };
  function rebuild(cx, cz) {
    const list = [];
    const along = (vertical, idx) => {
      const c = vertical ? cz : cx;
      for (let t = Math.floor((c - R) / STEP) * STEP; t <= c + R; t += STEP) {
        const p = onRoad(vertical, idx, t), h = roadHeight(p.x, p.z);
        if (Math.min(h - naturalHeight(p.x - p.tz * 22, p.z + p.tx * 22), h - naturalHeight(p.x + p.tz * 22, p.z - p.tx * 22)) < FILL) continue;
        for (const side of [1, -1]) {
          const px = p.x - p.tz * SIDE * side, pz = p.z + p.tx * SIDE * side, d = Math.hypot(px - cx, pz - cz);
          if (d > R || settlementNear(px, pz) || viewpointNear(px, pz, 16)) continue;      // l'entrée d'un belvédère reste ouverte
          const h0 = heightAt(px - p.tx * 2, pz - p.tz * 2), h1 = heightAt(px + p.tx * 2, pz + p.tz * 2);   // le rail suit la pente
          list.push([d, px, (h0 + h1) / 2 + 0.62, pz, Math.atan2(-p.tz, p.tx), (h1 - h0) / 4]);
        }
      }
    };
    for (let i = Math.floor((cx - R) / S); i <= Math.ceil((cx + R) / S); i++) if (isHwy(i)) along(true, i);
    for (let j = Math.floor((cz - R) / S); j <= Math.ceil((cz + R) / S); j++) if (isHwy(j)) along(false, j);
    list.sort((a, b) => a[0] - b[0]);
    const a = list.slice(0, CAP);
    const lim = list.length > CAP ? a[CAP - 1][0] : R;
    for (let i = 0; i < a.length; i++) {
      const k = Math.max(0.02, Math.min(1, (lim - a[i][0]) / 30));          // les 30 derniers mètres : le rail sort du sol au lieu de surgir
      tmpQ.setFromAxisAngle(UP, a[i][4]); tmpP.set(a[i][1], a[i][2] - 0.62 * (1 - k), a[i][3]); tmpS.set(1, k, 1);
      shear.set(1, 0, 0, 0, a[i][5], 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);      // cisaillement : la lisse penche, les poteaux restent droits
      tmpM.compose(tmpP, tmpQ, ONE).multiply(shear).scale(tmpS); mesh.setMatrixAt(i, tmpM);
    }
    mesh.count = a.length; mesh.instanceMatrix.needsUpdate = true; mesh.visible = a.length > 0;
  }
  return {
    update(dt, cam) {
      timer -= dt;
      if (!mesh) init();
      if (timer > 0 && Math.hypot(cam.x - lastX, cam.z - lastZ) < 3) return;
      timer = 0.6; lastX = cam.x; lastZ = cam.z; rebuild(cam.x, cam.z);
    },
    dispose() { ctx.scene.remove(group); if (mesh) mesh.geometry.dispose(); },
  };
}
