// Pointes de pare-chocs et canon lourd (armes de Chaos Road, consigne agent 8). Le module tient les deux armes ; la boutique et la
// sélection restent dans player/weapons.js (correctif docs/requests/8-2-pointes-canon.patch). cannon.js appelle tickExtras et syncExtras.
import { GS } from '../engine/shared.js';
import { crunch } from '../audio/audio.js';
import { ents, hurtEnt } from '../bosses/bosses.js';
import { save } from '../player/player-1.js';
import { cops, hurtCop, hurtOfficer, officers } from '../police/police.js';
import { scene } from '../render/render-1.js';
import { surfaceAt } from '../world/world-1.js';

export const EXTRA_PRICE = { spikes: 35000, heavy: 90000 };          // à déplacer dans economy/prices.js (agent 2)
const shells = [];
let shellGeo = null, shellMat = null;

// ---------- canon lourd : un gros obus lent à recharger, qui souffle tout autour de lui ----------
function aim(o) {
  let best = null, bd = 130;
  const test = (x, y, z, r) => {
    const dx = x - o.x, dz = z - o.z, along = dx * o.fx + dz * o.fz;
    if (along < 4 || along > bd || Math.abs(dx * o.fz - dz * o.fx) > r + along * 0.1) return;
    bd = along; best = { x, y, z };
  };
  for (const f of officers) if (f.state !== 'dead' && f.state !== 'in') test(f.x, f.y + 1, f.z, 0.8);
  for (const c of cops) if (!c.dead && !c.leave) test(c.x, c.y + 0.9, c.z, 1.6);
  for (const E of ents) test(E.x, E.y + Math.min(3, E.r * 0.9), E.z, E.r || 1);
  return best;
}
function shootShell(o) {
  const t = aim(o);
  let dx = o.fx, dy = 0, dz = o.fz;
  if (t) { dx = t.x - o.x; dy = t.y - o.y; dz = t.z - o.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; }
  shellGeo ||= new THREE.SphereGeometry(0.22, 8, 6); shellMat ||= new THREE.MeshLambertMaterial({ color: 0x1d2026 });
  const m = new THREE.Mesh(shellGeo, shellMat); m.frustumCulled = false; scene.add(m);
  shells.push({ m, x: o.x, y: o.y, z: o.z, dx, dy, dz, age: 0 });
  for (let i = 0; i < 6; i++) GS.pt(GS.fire, o.x, o.y, o.z, (Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5, 0.5, 0.18, 1, 0.7, 0.25);
  crunch(10);
}
function burst(q) {
  GS.createExplosion(q.x, Math.max(surfaceAt(q.x, q.z), q.y - 1), q.z, 2, true);
  crunch(20); GS.copsBlast(q.x, q.z, 14);
  for (let i = ents.length - 1; i >= 0; i--) { const E = ents[i]; if (Math.hypot(E.x - q.x, E.z - q.z) < 11 + E.r * 0.5) hurtEnt(E, i, 10); }
}
function stepShells(dt) {
  for (let k = shells.length - 1; k >= 0; k--) {
    const q = shells[k]; q.age += dt; q.dy -= 0.04 * dt;
    q.x += q.dx * 80 * dt; q.y += q.dy * 80 * dt; q.z += q.dz * 80 * dt;
    GS.pt(GS.fire, q.x, q.y, q.z, 0, 0, 0, 0.45, 0.07, 1, 0.6, 0.2);
    const hit = [...cops.filter((c) => !c.dead), ...officers.filter((f) => f.state !== 'dead' && f.state !== 'in'), ...ents]
      .some((e) => Math.hypot(e.x - q.x, e.z - q.z) < 2.4 + (e.r || 0) * 0.6 && Math.abs(e.y + 1 - q.y) < 3 + (e.r || 0));
    if (hit || q.y < surfaceAt(q.x, q.z) + 0.2 || q.age > 2) { scene.remove(q.m); shells.splice(k, 1); burst(q); }
  }
}

export const EXTRA = [
  { id: 'spikes', name: 'Pointes', icon: 'bolt', price: EXTRA_PRICE.spikes, level: 4, passive: true, power: 1 },
  {
    id: 'heavy', name: 'Canon lourd', icon: 'fire', price: EXTRA_PRICE.heavy, level: 7, rate: 0.55, max: 5, regen: 0.22, power: 4, shoot: shootShell,
    build(part, { dark, metal, red }) {                                 // sur le toit : affût, tube épais, frein de bouche
      part(0.62, 0.3, 0.7, 0, 0.3, 0.1, dark); part(0.24, 0.24, 1.35, 0, 0.36, -0.85, metal); part(0.34, 0.34, 0.24, 0, 0.36, -1.6, dark); part(0.1, 0.08, 0.3, 0, 0.5, 0.2, red);
    },
  },
];

// ---------- pointes : montées à l'avant et sur les côtés, elles blessent ce qu'on percute ----------
const spikesOn = () => { const I = save.weapons; return !!I && (I.owned || []).includes('spikes') && !(I.off || []).includes('spikes'); };
let group = null, on = null, coneGeo = null, coneMat = null;
function mountSpikes(veh, car) {
  if (group && group.parent) group.parent.remove(group);
  group = new THREE.Group(); on = veh.group;
  if (car === 'heli_police') return;
  coneGeo ||= new THREE.ConeGeometry(0.09, 0.42, 6); coneMat ||= new THREE.MeshLambertMaterial({ color: 0xc9ced6 });
  const d = veh.dims, w = d.width / 2, front = d.zFront, two = car === 'moto';
  const add = (x, y, z, rx, rz) => { const c = new THREE.Mesh(coneGeo, coneMat); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); c.castShadow = false; group.add(c); };
  for (const u of two ? [0] : [-0.75, -0.25, 0.25, 0.75]) add(u * w, 0.55, front - 0.16, -Math.PI / 2, 0);
  if (!two) for (const sx of [-1, 1]) for (const z of [front * 0.62, d.zBack * 0.62]) add(sx * (w + 0.16), 0.48, z, 0, -sx * Math.PI / 2);
  veh.group.add(group);
}
const last = new WeakMap();                                             // une cible n'est touchée qu'une fois toutes les 0,5 s
let now = 0;
function ram() {
  const P = GS.P, speed = Math.hypot(P.vx, P.vz);
  if (speed < 5 || GS.onFoot) return;
  const x = P.x - Math.sin(P.yaw) * 1.8, z = P.z - Math.cos(P.yaw) * 1.8;
  const touch = (e, r) => Math.abs((e.y || 0) - (P.y || 0)) < 3 + r && Math.hypot(e.x - x, e.z - z) < 2.4 + r && !(now - (last.get(e) ?? -9) < 0.5) && (last.set(e, now), true);
  for (const c of cops) if (!c.dead && !c.leave && touch(c, 0.6)) hurtCop(c, 20 + speed);
  for (const f of officers) if (f.state !== 'dead' && f.state !== 'in' && touch(f, 0)) hurtOfficer(f, 40, 'cannon');
  for (let i = ents.length - 1; i >= 0; i--) { const E = ents[i]; if (touch(E, (E.r || 1) * 0.6)) hurtEnt(E, i, 2); }
}

export function tickExtras(dt) {
  if (shells.length) { if (GS.gameOver) { for (const q of shells) scene.remove(q.m); shells.length = 0; } else stepShells(dt); }
  if (!GS.started || !GS.veh) return;
  now += dt;
  const want = spikesOn();
  if (want && on !== GS.veh.group) mountSpikes(GS.veh, save.car);
  else if (!want && group) { if (group.parent) group.parent.remove(group); group = on = null; }
  if (want && !GS.gameOver && !GS.modalOpen) ram();
}
export function syncExtras(ox, oz) { for (const q of shells) q.m.position.set(q.x - ox, q.y, q.z - oz); }
