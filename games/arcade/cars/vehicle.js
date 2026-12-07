// Véhicule d'Arcade = véhicule du module common/vehicles (style voxel, physique arcade, dégâts nets, flammes, feux arrière allumés)
// + les champs de jeu : camp (team), rôle (role), commandes (ctrl), IA (ai). Les coordonnées sont des raccourcis vers v.state.
import { createVehicle as createModuleVehicle } from '../../../common/vehicles/index.js';
import { VEHICLE_BY_ID } from '../data/vehicles.js';

let UID = 1;
const ALIAS = ['x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz', 'speed', 'pitch'];

export function createVehicle(S, o) {
  const mv = createModuleVehicle(S.ctx, { model: o.model, style: 'voxel', physics: 'arcade', color: o.paint, hp: o.hp, detail: o.detail || 'normal', halos: !!o.halos, world: S.wif, fx: S.fx.module });
  const v = mv, st = mv.state, d = mv.dims;
  v.id = UID++; v.role = o.kind || 'civil'; v.team = o.team || 'civil'; v.def = VEHICLE_BY_ID[o.model] || {};
  for (const k of ALIAS) Object.defineProperty(v, k, { get: () => st[k], set: (x) => { st[k] = x; }, configurable: true });
  Object.defineProperty(v, 'air', { get: () => !st.onGround && v.kind !== 'heli', set: (b) => { if (b) st.onGround = false; }, configurable: true });
  Object.defineProperty(v, 'nitro', { get: () => st.nitro / 100, set: (x) => { st.nitro = Math.max(0, Math.min(100, x * 100)); }, configurable: true });
  Object.defineProperty(v, 'boosting', { get: () => st.nitroOn, configurable: true });
  v.fly = v.kind === 'heli' ? 1 : 0;
  v.m = { l: d.length, w: d.width, h: d.height };
  v.r = Math.max(0.7, d.width * 0.46); v.cz = Math.max(0, d.length / 2 - v.r);
  v.ctrl = { throttle: 0, steer: 0, handbrake: false, nitro: false, brake: 0 };
  v.isPlayer = false; v.ai = null; v.hitCd = 0; v.slipT = 0; v.chainId = 0; v.lastHitBy = null; v.dead = false; v.wreckT = 0;
  v.reward = o.reward ?? Math.round(40 + v.mass * 55 + v.maxHp * 2.2);
  v.siren = !!o.siren;
  if (o.hpMul) { v.maxHp = Math.round(v.maxHp * o.hpMul); v.hp = v.maxHp; }           // solidité de jeu : les voitures encaissent plus que les PV bruts du module
  v.place(o.x, o.z, o.yaw || 0, S.world.groundAt(o.x, o.z, 0));
  S.vehicles.push(v); S.grid.insert(v, v.x, v.z);
  return v;
}

export function removeVehicle(S, v) {
  const i = S.vehicles.indexOf(v);
  if (i >= 0) { S.vehicles[i] = S.vehicles[S.vehicles.length - 1]; S.vehicles.pop(); }
  S.grid.remove(v); v.dead = true; v.dispose();
}

/** Dégâts « de jeu » (balles, explosions…) convertis en choc pour le module : creux, éclats, flammes et explosion viennent de lui. */
export function hurt(S, v, dmg, src) {
  if (v.destroyed || dmg <= 0.4 || v.invulnerable) return;
  v.lastHitBy = src || v.lastHitBy;
  const prot = v.stats.protection, impulse = dmg / (1.7 * (1.3 - 0.14 * prot)) + 3.5;
  v.damage({ point: { x: v.x, y: v.y + v.m.h * 0.5, z: v.z }, normal: { x: 0, y: 1, z: 0 }, impulse, force: true });
}
