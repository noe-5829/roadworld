// createPerson : un personnage articulé animé par code (aucun fichier d'animation).
// Animations : idle, walk, run, jump, fall, shoot, dead (ragdoll léger : projeté, tourne, retombe, membres mous).
import { resolveLook, civilLook } from './looks.js';
import { personGeos } from './build.js';

const mats = new WeakMap();
function material(THREE, style) {
  let m = mats.get(THREE); if (!m) mats.set(THREE, (m = {}));
  return m[style] || (m[style] = new THREE.MeshLambertMaterial({ vertexColors: true }));
}
export const ANIMS = ['idle', 'walk', 'run', 'jump', 'fall', 'shoot', 'dead'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * @param {object} ctx
 * @param {{look?:string, style?:'lowpoly'|'voxel', color?:number, variant?:number, ground?:(x:number,z:number)=>number}} spec
 */
export function createPerson(ctx, spec = {}) {
  const THREE = ctx.THREE, style = spec.style === 'voxel' ? 'voxel' : 'lowpoly';
  const look = resolveLook(spec), e = personGeos(THREE, look, style), mat = material(THREE, style);
  const group = new THREE.Group(), root = new THREE.Group(); group.add(root);
  group.rotation.order = 'YXZ';
  const body = new THREE.Mesh(e.body, mat); body.castShadow = true; root.add(body);
  const mk = (geo, x, y) => { const pv = new THREE.Group(); pv.position.set(x, y, 0); const m = new THREE.Mesh(geo, mat); m.castShadow = true; pv.add(m); root.add(pv); return pv; };
  const legs = [mk(e.leg, -e.hipX, e.hip), mk(e.leg, e.hipX, e.hip)];
  const arms = [mk(e.arm, -e.shX, e.sh), mk(e.arm, e.shX, e.sh)];
  let wp = null;
  if (e.wp) { wp = new THREE.Group(); wp.position.set(0, -e.armLen, 0); wp.add(new THREE.Mesh(e.wp, mat)); wp.visible = false; arms[1].add(wp); }

  const P = {
    group, look: spec.look || 'civil', style, height: e.h, dead: false, anim: 'idle', speed: 0,
    ground: spec.ground || (() => 0),
    vel: new THREE.Vector3(), airborne: false,
    /** anim : 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'shoot' | 'dead' ; opts : { speed (m/s), cause, impulse:{x,y,z}, fire:boolean } */
    play(anim, opts) {
      if (P.dead) return;
      if (opts && opts.speed !== undefined) P.speed = opts.speed;
      else if (anim === 'walk' && P.speed < 0.3) P.speed = 1.6;
      else if (anim === 'run' && P.speed < 3) P.speed = 5.2;
      else if (anim === 'idle') P.speed = 0;
      if (anim === 'shoot' && opts && opts.fire) kick = 1;
      if (anim === 'dead') return die(opts || {});
      P.anim = anim;
    },
    setSpeed(v) { P.speed = v; },
    update(dt) { P.dead ? ragdoll(dt) : pose(dt); },
    dispose() { group.parent && group.parent.remove(group); },
  };

  let ph = Math.random() * 6.28, aim = 0, jump = 0, fall = 0, kick = 0, breath = Math.random() * 6.28;
  function pose(dt) {
    const sp = P.anim === 'idle' || P.anim === 'jump' || P.anim === 'fall' ? (P.anim === 'idle' ? 0 : P.speed) : P.speed;
    const moving = sp > 0.15 && (P.anim === 'walk' || P.anim === 'run' || P.anim === 'shoot');
    if (moving) ph += dt * (4 + sp * 1.8);
    breath += dt * 2;
    const amp = moving ? Math.min(0.95, 0.25 + sp * 0.09) : 0, s = Math.sin(ph) * amp;
    aim += ((P.anim === 'shoot' ? 1 : 0) - aim) * Math.min(1, dt * 12);
    jump += ((P.anim === 'jump' ? 1 : 0) - jump) * Math.min(1, dt * 10);
    fall += ((P.anim === 'fall' ? 1 : 0) - fall) * Math.min(1, dt * 8);
    kick = Math.max(0, kick - dt * 7);
    const air = Math.max(jump, fall), free = (1 - aim) * (1 - air), sw = Math.sin(breath) * 0.02;
    legs[0].rotation.x = s * (1 - air) + air * (jump ? -0.7 : 0.35);
    legs[1].rotation.x = -s * (1 - air) + air * (jump ? 0.3 : -0.25);
    arms[0].rotation.x = -s * 0.9 * free + aim * 1.3 - air * 2.6;
    arms[1].rotation.x = s * 0.9 * free + aim * 1.5 - kick * 0.25 - air * 2.4;
    arms[0].rotation.z = -0.05 - sw * free - air * 0.4 + aim * 0.2;
    arms[1].rotation.z = 0.05 + sw * free + air * 0.4;
    if (wp) { wp.visible = aim > 0.4; wp.rotation.x = -arms[1].rotation.x; }
    root.position.y = Math.abs(Math.cos(ph)) * amp * 0.08 + (moving ? 0 : sw * 0.4);
    root.rotation.x = -(Math.min(0.2, sp * 0.022) * (1 - air)) + fall * 0.25;
    root.rotation.z = 0;
  }

  // --- mort : ragdoll léger ---
  let t = 0, tx = 0, spin = 0, lie = 0;
  const rest = { l: [0, 0], a: [0, 0], az: [0, 0] }, ang = { l: [0, 0], a: [0, 0] }, vel = { l: [0, 0], a: [0, 0] };
  function die(o) {
    P.dead = true; P.anim = 'dead'; t = 0; lie = 0; tx = 0;
    const im = o.impulse;
    if (im) { P.vel.set(im.x || 0, im.y || 0, im.z || 0); P.airborne = P.vel.lengthSq() > 4; spin = -(4 + Math.hypot(P.vel.x, P.vel.z) * 0.6); }
    else { P.vel.set(0, 0, 0); P.airborne = false; spin = 0; }
    for (let i = 0; i < 2; i++) { rest.l[i] = (Math.random() - 0.5) * 1.2; rest.a[i] = (Math.random() - 0.3) * 2.4; rest.az[i] = (i ? 1 : -1) * (0.3 + Math.random() * 0.8); ang.l[i] = legs[i].rotation.x; ang.a[i] = arms[i].rotation.x; }
    if (wp) wp.visible = false;
    if (ctx.events) ctx.events.emit('person:dead', { person: P, cause: o.cause || 'unknown' });
  }
  function ragdoll(dt) {
    t += dt;
    const gp = group.position;
    if (P.airborne) {
      P.vel.y -= 24 * dt; gp.x += P.vel.x * dt; gp.y += P.vel.y * dt; gp.z += P.vel.z * dt;
      tx += spin * dt;
      root.rotation.x = tx; root.position.y = 0.8;
      const g = P.ground(gp.x, gp.z);
      if (gp.y <= g && P.vel.y < 0) {
        gp.y = g;
        if (P.vel.y < -6 && !P.bounced) { P.bounced = true; P.vel.y *= -0.3; P.vel.x *= 0.5; P.vel.z *= 0.5; spin *= 0.5; }
        else P.airborne = false;
      }
    } else {
      lie += (1 - lie) * Math.min(1, dt * 7);
      const g = P.ground(gp.x, gp.z); gp.y += (g - gp.y) * Math.min(1, dt * 14);
      P.vel.x *= Math.max(0, 1 - dt * 5); P.vel.z *= Math.max(0, 1 - dt * 5);
      gp.x += P.vel.x * dt; gp.z += P.vel.z * dt;
      root.rotation.x = (tx % 6.283) * (1 - lie) + -1.5 * lie; root.position.y = 0.12 * lie;
    }
    for (let i = 0; i < 2; i++) {                                  // ressorts amortis vers une pose affalée
      vel.l[i] += ((rest.l[i] - ang.l[i]) * 40 - vel.l[i] * 7) * dt; ang.l[i] += vel.l[i] * dt;
      vel.a[i] += ((rest.a[i] - ang.a[i]) * 40 - vel.a[i] * 7) * dt; ang.a[i] += vel.a[i] * dt;
      legs[i].rotation.x = ang.l[i]; arms[i].rotation.x = ang.a[i]; arms[i].rotation.z = rest.az[i] * lie;
    }
  }
  return P;
}
export { civilLook };
