// À pied : marcher, courir, sauter, se baigner. Un seul personnage (createPerson).
import { createPerson } from '../../../common/people/index.js';
import { SEA } from '../../../common/world/index.js';

export function createWalker(ctx, world) {
  const person = createPerson(ctx, { look: 'player', style: 'lowpoly' });
  person.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  person.group.rotation.order = 'YXZ';
  const s = { x: 0, y: 0, z: 0, yaw: 0, vy: 0, grounded: true, speed: 0, anim: '' };
  const play = (a) => { if (a !== s.anim) { s.anim = a; person.play(a); } };
  return {
    s, person, group: person.group,
    place(x, z, yaw) { s.x = x; s.z = z; s.yaw = yaw; s.y = world.groundAt(x, z); s.vy = 0; s.grounded = true; person.group.position.set(s.x, s.y, s.z); person.group.rotation.y = yaw; },
    /** move : avance (-1..1) ; face : cap souhaité (rad) ; run, jump : booléens. */
    update(dt, move, face, run, jump) {
      const swim = world.heightAt(s.x, s.z) < SEA - 1.1;
      const sp = swim ? 2.2 : run ? 7.6 : 3.4;
      if (Math.abs(move) > 0.05) {
        let d = face - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw += d * Math.min(1, dt * 12);
        const dir = move > 0 ? s.yaw : s.yaw + Math.PI;
        const vx = -Math.sin(face) * move, vz = -Math.cos(face) * move;
        s.speed += (sp - s.speed) * Math.min(1, dt * 8);
        const nx = s.x + vx * s.speed * dt, nz = s.z + vz * s.speed * dt;
        const o = world.push(nx, nz, s.y, 0.4); s.x = o.x; s.z = o.z;
      } else s.speed += (0 - s.speed) * Math.min(1, dt * 10);
      let g = world.groundAt(s.x, s.z, s.y + 0.1);
      if (g < SEA - 1.1) g = SEA - 1.0;
      if (s.grounded) {
        if (g > s.y + 0.9) { /* trop haut : le mur a été repoussé par push */ }
        s.y += (g - s.y) * Math.min(1, dt * 22); if (Math.abs(g - s.y) < 0.02) s.y = g;
        if (g < s.y - 0.5) { s.grounded = false; s.vy = 0; }
        if (jump) { s.vy = swim ? 3 : 7.6; s.grounded = false; }
      }
      if (!s.grounded) {
        s.vy -= 22 * dt; s.y += s.vy * dt;
        if (s.y <= g) { s.y = g; s.vy = 0; s.grounded = true; }
      }
      play(!s.grounded ? (s.vy > 0 ? 'jump' : 'fall') : s.speed > 5 ? 'run' : s.speed > 0.6 ? 'walk' : 'idle');
      person.update(dt);
      person.group.position.set(s.x, s.y, s.z); person.group.rotation.y = s.yaw;
    },
    show(v) { person.group.visible = v; if (v && !person.group.parent) ctx.scene.add(person.group); },
    dispose() { person.dispose(); },
  };
}
