// Personnes et animaux en blocs : civils, agents, joueur à pied, vaches/moutons. Marche procédurale (jambes qui oscillent).
import { personGeo } from '../gfx/people.js';
import { createPerson } from '../../../common/people/index.js';
import { VB } from '../gfx/voxel.js';
import { materials } from '../gfx/voxel.js';

let UID = 1;
const SKINS = [0xf0c49a, 0xd9a47a, 0xb97a54, 0x8a5a3a, 0xf6d3b3];
const SHIRTS = [0xe26858, 0x57b8f5, 0x61b15b, 0xfad24c, 0xf4f2e9, 0x7657c6, 0xf08a2b, 0x4ca983];
const PANTS = [0x2e4a7a, 0x3a3a46, 0x7a4a2a, 0x23242a, 0x5d6b3a];
export const LOOK = {
  cop: { skin: 0xf0c49a, top: 0x1d3f8a, bottom: 0x14224a, hat: 'casquette', hatColor: 0x14224a },
  swat: { skin: 0xd9a47a, top: 0x23242a, bottom: 0x23242a, hat: 'casque', hatColor: 0x23242a },
  soldier: { skin: 0xd9a47a, top: 0x5d6b3a, bottom: 0x4a5a2e, hat: 'casque', hatColor: 0x4a5a2e },
};
export function civilLook(rnd = Math.random) {
  const p = (a) => a[(rnd() * a.length) | 0];
  const hats = ['aucun', 'aucun', 'casquette', 'bonnet', 'cowboy'];
  return { skin: p(SKINS), top: p(SHIRTS), bottom: p(PANTS), hat: p(hats), hatColor: p(SHIRTS) };
}

const animalGeo = {};
function animal(kind) {
  if (animalGeo[kind]) return animalGeo[kind];
  const b = new VB();
  if (kind === 'cow') {
    b.box(0, 0.6, 0, 0.95, 0.85, 1.9, 0xf4f2e9); b.box(0.2, 0.9, -0.3, 0.6, 0.4, 0.7, 0x23242a); b.box(-0.2, 0.7, 0.5, 0.5, 0.4, 0.5, 0x23242a);
    b.box(0, 0.9, -1.1, 0.6, 0.6, 0.6, 0xf4f2e9); b.box(0, 0.9, -1.4, 0.4, 0.3, 0.1, 0xe26858);
    for (const x of [-0.3, 0.3]) for (const z of [-0.7, 0.7]) b.box(x, 0, z, 0.2, 0.65, 0.2, 0x23242a);
  } else {
    b.box(0, 0.4, 0, 0.8, 0.7, 1.1, 0xf4f2e9); b.box(0, 0.55, -0.7, 0.4, 0.4, 0.4, 0x23242a);
    for (const x of [-0.25, 0.25]) for (const z of [-0.35, 0.35]) b.box(x, 0, z, 0.14, 0.4, 0.14, 0x23242a);
  }
  const g = b.geometry(); g.userData.shared = true;
  return (animalGeo[kind] = g);
}

/** Trois sortes de personnages : foule du module (passants), personnage articulé du module (agents), le nôtre (joueur, animaux). */
export function createPed(S, o) {
  const THREE = S.ctx.THREE, mats = materials();
  const group = new THREE.Group();
  const p = {
    id: UID++, kind: o.kind || 'civil', team: o.team || 'civil', x: o.x, z: o.z, y: o.y || 0, yaw: o.yaw || 0, vx: 0, vz: 0, vy: 0, state: 'walk', look: o.look,
    group, walkT: Math.random() * 6, speed: o.speed || 1.6, hp: o.hp ?? 1, maxHp: o.hp ?? 1, t: 0, wander: Math.random() * 3, isAnimal: !!o.animal, r: 0.4,
    legL: null, legR: null, body: null, gun: !!o.gun, shootCd: 1 + Math.random(), air: false, carry: null, cid: undefined, person: null,
  };
  if (o.crowd) {                                                     // passant de la foule instanciée
    const cid = S.crowd.add({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, speed: p.speed });
    if (cid < 0) return null;
    p.cid = cid; p.group = null; p.look = { top: 0xe26858, skin: 0xf0c49a, bottom: 0x2e4a7a };
  } else if (o.module) {                                             // agent / soldat : personnage articulé du module
    p.person = createPerson(S.ctx, { look: o.module, style: 'voxel' }); p.person.ground = (x, z) => S.world.groundAt(x, z, 0);
    p.person.group.position.set(p.x, p.y, p.z); S.scene.add(p.person.group); p.group = p.person.group; p.look = { top: 0x1d3f8a, skin: 0xf0c49a, bottom: 0x14224a };
  } else if (o.animal) {
    p.body = new THREE.Mesh(animal(o.animal), mats.solid); p.body.castShadow = true; group.add(p.body); p.r = 0.6; S.scene.add(group);
  } else {                                                           // joueur à pied (aspect du personnage choisi)
    const g = personGeo(o.look);
    p.body = new THREE.Mesh(g.body, mats.solid); p.body.castShadow = true; group.add(p.body);
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * 0.17, 0.62, 0);
      const leg = new THREE.Mesh(g.leg, mats.solid); leg.position.y = -0.62; leg.castShadow = false; piv.add(leg); group.add(piv);
      if (s < 0) p.legL = piv; else p.legR = piv;
    }
    S.scene.add(group);
  }
  if (p.group && !o.module) { p.group.position.set(p.x, p.y, p.z); p.group.rotation.y = p.yaw; }
  S.peds.push(p); S.pgrid.insert(p, p.x, p.z);
  return p;
}

export function removePed(S, p) {
  const i = S.peds.indexOf(p);
  if (i >= 0) { S.peds[i] = S.peds[S.peds.length - 1]; S.peds.pop(); }
  S.pgrid.remove(p); p.dead = true;
  if (p.cid !== undefined && !p.promoted) S.crowd.remove(p.cid);
  if (p.person) { S.scene.remove(p.person.group); p.person.dispose && p.person.dispose(); }
  else if (p.group) S.scene.remove(p.group);
}

/** Déplacement générique d'un piéton : (dx, dz) = direction voulue (non normalisée ok), k = vitesse × k. Gère décor et marche. */
export function movePed(S, p, dx, dz, k, dt, keepYaw) {
  const d = Math.hypot(dx, dz);
  if (d > 0.01) {
    const sp = p.speed * k;
    p.vx += (dx / d * sp - p.vx) * Math.min(1, 10 * dt); p.vz += (dz / d * sp - p.vz) * Math.min(1, 10 * dt);
    if (!keepYaw) { const ty = Math.atan2(-dx, -dz); let df = ty - p.yaw; df = Math.atan2(Math.sin(df), Math.cos(df)); p.yaw += df * Math.min(1, 12 * dt); }
  } else { p.vx *= Math.exp(-10 * dt); p.vz *= Math.exp(-10 * dt); }
  p.x += p.vx * dt; p.z += p.vz * dt;
  S.world.queryStatic(p.x, p.z, p.r, p.y, (kind, ref) => {
    if (kind === 'box') {
      const qx = Math.max(ref.x0, Math.min(p.x, ref.x1)), qz = Math.max(ref.z0, Math.min(p.z, ref.z1)); let ex = p.x - qx, ez = p.z - qz, dd = Math.hypot(ex, ez);
      if (dd < 1e-4) { p.x = ref.x0 - p.r; return; }
      if (dd < p.r) { p.x += ex / dd * (p.r - dd); p.z += ez / dd * (p.r - dd); }
    } else { const ex = p.x - ref.x, ez = p.z - ref.z, dd = Math.hypot(ex, ez) || 0.01, rr = p.r + ref.r; if (dd < rr) { p.x += ex / dd * (rr - dd); p.z += ez / dd * (rr - dd); } }
  });
  const tr = S.ramps && S.ramps.blockedAt(p.x, p.z, p.r, p.y); if (tr) { p.x += tr.nx * 0.2; p.z += tr.nz * 0.2; }   // on ne traverse pas un camion-rampe
  if (!p.air) p.y = Math.max(S.world.groundAt(p.x, p.z, p.y), S.ramps ? S.ramps.groundAt(p.x, p.z, p.y) : 0);
  S.pgrid.update(p, p.x, p.z);
  const spd = Math.hypot(p.vx, p.vz);
  p.walkT += spd * dt * 3.2;
  return spd;
}

export function syncPed(S, p, dt) {
  const spd = Math.hypot(p.vx, p.vz);
  if (p.cid !== undefined && !p.promoted) { S.crowd.set(p.cid, p.x, p.y, p.z, p.yaw, spd); return; }
  const g = p.group; if (!g) return;
  g.position.set(p.x, p.y, p.z);
  if (p.person) {
    if (!p.person.dead) { g.rotation.y = p.yaw; if (p.state === 'walk') p.person.play(spd > 2.2 ? 'run' : spd > 0.3 ? 'walk' : 'idle', { speed: spd }); }
    p.person.update(dt); return;
  }
  g.rotation.y = p.yaw;
  const a = Math.min(1, spd / 2) * 0.9;
  if (p.legL) { p.legL.rotation.x = Math.sin(p.walkT) * a; p.legR.rotation.x = -Math.sin(p.walkT) * a; }
  if (p.body) p.body.position.y = Math.abs(Math.sin(p.walkT)) * 0.06 * Math.min(1, spd);
  if (p.air && p.legL) { p.legL.rotation.x = -0.7; p.legR.rotation.x = 0.7; }
}
