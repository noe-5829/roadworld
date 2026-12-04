// Entité véhicule (joueur, trafic, police, armée) : maillage unique fusionné, état physique, dégâts, épave et explosion.
import { buildModel } from '../gfx/models.js';
import { materials, shade } from '../gfx/voxel.js';
import { specFor } from '../data/specs.js';

let UID = 1;
export function createVehicle(S, o) {
  const THREE = S.ctx.THREE, mats = materials();
  const spec = o.spec || specFor(o.model), paint = o.paint ?? spec.paint ?? 0xc0c0c0;
  const m = buildModel(o.model, paint);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(m.geo, mats.solid);
  mesh.castShadow = true; mesh.receiveShadow = false;
  group.add(mesh);
  const v = {
    id: UID++, kind: o.kind || 'civil', team: o.team || 'civil', model: o.model, spec, paint, m, group, mesh,
    x: o.x, z: o.z, y: 0, vx: 0, vz: 0, vy: 0, yaw: o.yaw || 0, yawRate: 0, speed: 0, rise: 0, pitch: 0, roll: 0,
    air: false, airT: 0, peak: 0, drifting: false, driftDist: 0, skidT: 0, boosting: false, nitro: 1, slip: 0, water: false,
    hp: (o.hp ?? spec.hp) , maxHp: o.hp ?? spec.hp, lvlK: o.lvlK || 1, sturdy: o.sturdy || 1,
    mass: spec.mass, crush: spec.crush || 0, ctrl: { throttle: 0, steer: 0, hand: false, nitro: false },
    state: 'drive', flash: 0, fireT: 0, wreckT: 0, ai: null, isPlayer: false, hitCd: 0, lastHitBy: null, fly: m.fly || 0,
    r: Math.max(0.7, m.w * 0.5 * 0.92), cz: Math.max(0, m.l / 2 - Math.max(0.7, m.w * 0.5 * 0.92)),
    reward: spec.reward || Math.round(60 + spec.mass * 0.05), lamps: null, rotor: null, phase: Math.random() * 6,
  };
  // gyrophares (police, armée) : deux petits blocs allumés en alternance
  if (m.lamps) {
    v.lamps = m.lamps.map((x, i) => { const l = new THREE.Mesh(S.lampGeo, i ? mats.blueLamp : mats.redLamp); l.position.set(x, m.lampY, m.lampZ || 0); l.visible = false; group.add(l); return l; });
  }
  if (m.rotor) { v.rotor = new THREE.Mesh(m.rotor, mats.solid); v.rotor.position.y = m.rotorY; group.add(v.rotor); }
  group.position.set(v.x, 0, v.z); group.rotation.y = v.yaw;
  S.scene.add(group);
  S.vehicles.push(v);
  S.grid.insert(v, v.x, v.z);
  return v;
}

export function removeVehicle(S, v) {
  const i = S.vehicles.indexOf(v);
  if (i >= 0) { S.vehicles[i] = S.vehicles[S.vehicles.length - 1]; S.vehicles.pop(); }
  S.grid.remove(v); S.scene.remove(v.group); v.dead = true;
}

/** Dégâts (src = véhicule ou entité responsable, ou null). Déclenche flammes puis explosion. */
export function hurt(S, v, dmg, src) {
  if (v.state === 'wreck' || dmg <= 0 || v.invuln) return;
  v.hp -= dmg; v.flash = 0.1; v.lastHitBy = src || v.lastHitBy;
  if (v.hp <= 0) explode(S, v, v.lastHitBy);
  else if (v.hp < v.maxHp * 0.4) v.fireT = v.fireT || 0.001;
}

export function explode(S, v, src) {
  if (v.state === 'wreck') return;
  v.state = 'wreck'; v.hp = 0; v.ai = null; v.ctrl.throttle = 0; v.ctrl.steer = 0; v.wreckT = 0; v.fireT = 1;
  v.mesh.material = materials().burnt; if (v.lamps) v.lamps.forEach((l) => (l.visible = false));
  const big = Math.min(2.6, 0.6 + v.m.l * 0.14);
  const cid = v.chainId || (v.chainId = S.nextChain());
  S.fx.explosion(v.x, v.y, v.z, big);
  S.fx.debris(v.x, v.y + 0.5, v.z, [v.paint, shade(v.paint, 0.6), 0x23242a, 0x9aa5a0], 14, 1);
  S.shakeAt(v.x, v.z, 0.6 * big);
  const byPlayer = src && src.isPlayer || (src && src.team === 'player');
  S.events.emit('arcade:destroyed', { vehicle: v, kind: v.kind, model: v.model, byPlayer: !!byPlayer, src, chain: v.chainId || 0 });
  v.vy = 6; v.air = true; v.airT = 0; v.vx *= 0.5; v.vz *= 0.5; v.yawRate = (Math.random() - 0.5) * 6;
  // onde de choc : abîme et pousse ce qui est autour (réactions en chaîne)
  S.grid.forEachInRadius(v.x, v.z, 8, (o) => {
    if (o === v || o.state === 'wreck') return;
    const dx = o.x - v.x, dz = o.z - v.z, d = Math.hypot(dx, dz) || 1, k = 1 - d / 8;
    o.chainId = cid; o.vx += dx / d * 12 * k * 1000 / Math.max(800, o.mass); o.vz += dz / d * 12 * k * 1000 / Math.max(800, o.mass); if (o.fly === 0) { o.vy = Math.max(o.vy, 4 * k); o.air = true; o.airT = 0; }
    hurt(S, o, (30 + big * 25) * k, src);
  });
  S.blast(v.x, v.z, 8 * big / 1.4, src, cid);
  if (v.driver && S.onDriverEject) S.onDriverEject(v);
}

/** Met à jour le visuel (position, inclinaison, éclat, flammes, gyrophares, rotor). */
export function syncVisual(S, v, dt, t) {
  const g = v.group;
  g.position.set(v.x, v.y, v.z);
  g.rotation.set(v.pitch, v.yaw, v.roll, 'YXZ');
  if (v.flash > 0) { v.flash -= dt; v.mesh.material = v.flash > 0 ? materials().flash : (v.state === 'wreck' ? materials().burnt : v.hp < v.maxHp * 0.4 ? materials().hurt : materials().solid); }
  else if (v.state !== 'wreck' && v.hp < v.maxHp * 0.4 && v.mesh.material === materials().solid) v.mesh.material = materials().hurt;
  if (v.fireT > 0) {                                           // flammes sur le capot, fumée qui monte
    v.fireT += dt;
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), off = v.m.l * 0.25;
    S.fx.flame(v.x + fx * off, v.y + v.m.h * 0.6, v.z + fz * off, 1 + (v.state === 'wreck' ? 0.6 : 0));
    S.fx.smoke(v.x + fx * off, v.y + v.m.h + 0.5, v.z + fz * off, 1);
    if (v.state !== 'wreck') { v.hp -= dt * 1.5; if (v.hp <= 0) explode(S, v, v.lastHitBy); }
  }
  if (v.lamps && v.state !== 'wreck' && v.sirenOn) { const ph = ((t * 6 + v.phase) | 0) & 1; v.lamps[0].visible = !ph; v.lamps[1].visible = !!ph; }
  else if (v.lamps) v.lamps.forEach((l) => (l.visible = false));
  if (v.rotor) v.rotor.rotation.y += dt * 30;
}
