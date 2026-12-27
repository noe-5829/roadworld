// Effet visible du kit de soin (touche R) : une trousse tombe sur la voiture, la suit, puis éclate en éclats verts.
import { VB, materials } from '../gfx/voxel.js';

const FALL = 0.55, HOLD = 0.3;

export function createKitFx(S) {
  let geo = null, m = null, v = null, t = 0;
  const clear = () => { if (m) S.scene.remove(m); m = v = null; };
  return {
    clear,
    drop(vehicle) {
      clear();
      if (!geo) {
        const b = new VB(); b.box(0, 0, 0, 1.3, 0.9, 1.3, 0xf4f2e9); b.box(0, 0.9, 0, 0.9, 0.12, 0.3, 0xe2453c); b.box(0, 0.9, 0, 0.3, 0.13, 0.9, 0xe2453c);
        geo = b.geometry();
      }
      v = vehicle; t = 0; m = new S.THREE.Mesh(geo, materials().solid); m.position.set(v.x, v.y + 6, v.z); S.scene.add(m);
    },
    update(dt) {
      if (!m) return;
      if (v.destroyed || v.dead) { clear(); return; }
      t += dt; const k = Math.min(1, t / FALL);
      m.position.set(v.x, v.y + 6 - 4 * k * k, v.z); m.rotation.y += dt * 6;
      if (t >= FALL + HOLD) { S.fx.debris(v.x, v.y + 1.4, v.z, [0x65d69a, 0xf4f2e9], 16, 0.6); clear(); }
    },
  };
}
