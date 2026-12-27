// Dernier échelon de l'escalade : des soucoupes en blocs, qui n'arrivent qu'après un long moment à 6 étoiles.
// Elles planent autour du joueur et tirent des boules vertes ; les explosions proches (obus, bidons, épaves) les abattent.
import { VB, materials } from '../gfx/voxel.js';

export function createAliens(S, proj) {
  const THREE = S.ctx.THREE, list = [];
  let geo = null, held = 0, spawnT = 0, warned = false;
  function geometry() {
    const b = new VB();
    b.box(0, 0, 0, 5.2, 0.5, 5.2, 0x8a93a6); b.box(0, 0.5, 0, 4.0, 0.45, 4.0, 0xc9ced4); b.box(0, 0.95, 0, 2.0, 0.9, 2.0, 0x7dffb0);
    b.box(0, -0.35, 0, 2.6, 0.35, 2.6, 0x3b4252); b.box(0, -0.55, 0, 1.0, 0.2, 1.0, 0x7dffb0);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.box(Math.sin(a) * 2.45, 0.15, Math.cos(a) * 2.45, 0.45, 0.35, 0.45, i % 2 ? 0x7dffb0 : 0xc77ff0); }
    return b.geometry();
  }
  function remove(i) { S.scene.remove(list[i].mesh); list.splice(i, 1); }
  return {
    list,
    /** Une explosion en (x, z) de rayon r touche les soucoupes proches. */
    hit(x, z, r) {
      for (let i = list.length - 1; i >= 0; i--) {
        const u = list[i];
        if (Math.hypot(u.x - x, u.z - z) > r + 3) continue;
        if (--u.hp > 0) { S.fx.sparks(u.x, u.y, u.z, 12); continue; }
        S.fx.explosion(u.x, u.y - 1, u.z, 2.2); S.fx.debris(u.x, u.y, u.z, [0x8a93a6, 0x7dffb0, 0xc77ff0], 24, 1.4); S.run.score += 1000; S.econ.earn(1500, { x: u.x, y: u.y, z: u.z }); remove(i);
      }
    },
    update(dt, t) {
      const lv = S.wanted.level, p = S.player.target();
      held = lv >= 6 ? held + dt : Math.max(0, held - dt * 2);
      if (lv >= 6 && held > 60) {
        spawnT -= dt;
        if (spawnT <= 0 && list.length < 2) {
          spawnT = 9; if (!geo) geo = geometry();
          const mesh = new THREE.Mesh(geo, materials().solid); mesh.castShadow = true; S.scene.add(mesh);
          list.push({ mesh, x: p.x + 90, z: p.z - 60, y: 9, a: Math.random() * 6.28, hp: 3, fire: 2 });
          if (!warned) { warned = true; S.ctx.ui.toast('DES EXTRATERRESTRES !', { kind: 'bad', duration: 4000 }); }
        }
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const u = list[i]; u.a += dt * 0.6;
        const leave = lv < 4, gx = leave ? u.x + 40 : p.x + Math.cos(u.a) * 14, gz = leave ? u.z - 40 : p.z + Math.sin(u.a) * 14;
        const dx = gx - u.x, dz = gz - u.z, d = Math.hypot(dx, dz) || 1, v = Math.min(24, d * 1.4);
        u.x += dx / d * v * dt; u.z += dz / d * v * dt; u.y += ((leave ? 40 : 7 + Math.sin(t * 2 + u.a) * 0.6) - u.y) * Math.min(1, dt * 1.5);
        u.mesh.position.set(u.x, u.y, u.z); u.mesh.rotation.y += dt * 2.5;
        if (leave && Math.hypot(u.x - p.x, u.z - p.z) > 150) { remove(i); continue; }
        u.fire -= dt;
        const pd = Math.hypot(p.x - u.x, p.z - u.z);
        if (!leave && u.fire <= 0 && pd < 34) {
          u.fire = 1.5; const ang = Math.atan2(p.x - u.x, p.z - u.z), s = 30;
          proj.fire({ x: u.x, y: u.y - 0.8, z: u.z, vx: Math.sin(ang) * s, vz: Math.cos(ang) * s, vy: -(u.y - 1.6) / (Math.max(4, pd) / s), dmg: 9, kind: 'bullet', color: 0x7dffb0, owner: u, team: 'law', life: pd / s + 0.3 });
        }
      }
    },
    clear() { while (list.length) remove(0); held = 0; spawnT = 0; warned = false; },
  };
}
