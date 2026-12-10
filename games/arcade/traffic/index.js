// Trafic civil (voitures qui suivent les voies, tournent aux croisements, s'arrêtent derrière un obstacle),
// passants sur les trottoirs (ils fuient les véhicules rapides) et animaux de la campagne.
import { createVehicle, removeVehicle } from '../cars/vehicle.js';
import { createPed, removePed, movePed } from '../people/ped.js';
import { createTrafficPicker } from '../../../common/vehicles/index.js';
import { hasV, hasH, CELL, roadHalf, biomeOf } from '../world/layout.js';
import { DIRS } from '../world/gen.js';

const YAW = (d) => Math.atan2(-DIRS[d][0], -DIRS[d][1]);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createTraffic(S) {
  let carT = 0, pedT = 0, aniT = 0;
  const tier = S.ctx.perf.tier;
  const maxCars = () => Math.max(6, Math.round(tier.maxCars * 0.55)), maxPeds = () => Math.max(6, Math.round(tier.maxPeople * 0.6));

  let picker = null;
  function spawnCar() {
    const p = S.player.pos();
    const sp = S.world.roadSpawn(p.x, p.z, 58, 100);
    if (!sp) return;
    if (!picker || picker.sel !== S.save.selVeh) { picker = createTrafficPicker({ player: { model: S.save.selVeh, color: (S.save.owned[S.save.selVeh] || {}).paint ?? S.vehSpec(S.save.selVeh).paint }, originals: true }); picker.sel = S.save.selVeh; }
    for (const o of S.vehicles) if (Math.abs(o.x - sp.x) < 8 && Math.abs(o.z - sp.z) < 8) return;
    const pick = picker.next();
    const v = createVehicle(S, { kind: 'civil', team: 'civil', model: pick.model, paint: pick.color, detail: 'low', hpMul: 1.6, x: sp.x, z: sp.z, yaw: sp.yaw });
    v.vx = -Math.sin(v.yaw) * 8; v.vz = -Math.cos(v.yaw) * 8;
    const cruise = (v.model === 'tracteur' ? 8 : v.model === 'moto' ? 20 : 15) * (0.8 + Math.random() * 0.3);
    v.ai = { type: 'civil', dir: sp.dir, axis: sp.axis, line: sp.line, cruise, stun: 0, stuck: 0 };
    v.ai.next = nextCross(v);
  }
  function nextCross(v) {
    const a = v.ai, [dx, dz] = DIRS[a.dir];
    return dx ? (dx > 0 ? Math.floor(v.x / CELL + 0.001) + 1 : Math.ceil(v.x / CELL - 0.001) - 1) * CELL : (dz > 0 ? Math.floor(v.z / CELL + 0.001) + 1 : Math.ceil(v.z / CELL - 0.001) - 1) * CELL;
  }
  function turnAt(v) {                                       // choix de direction à l'intersection (a.line, cross)
    const a = v.ai, [dx] = DIRS[a.dir], horizontal = dx !== 0;
    const i = horizontal ? Math.round(a.next / CELL) : a.line, j = horizontal ? a.line : Math.round(a.next / CELL);
    const arm = [hasV(i, j - 1), hasH(i, j), hasV(i, j), hasH(i - 1, j)];     // N E S O
    const opts = [];
    for (let d = 0; d < 4; d++) if (arm[d] && d !== (a.dir + 2) % 4) opts.push(d === a.dir ? [d, 4] : [d, 1.5]);
    let nd;
    if (!opts.length) nd = (a.dir + 2) % 4;
    else { let tot = opts.reduce((s, o) => s + o[1], 0), r = Math.random() * tot; for (const o of opts) { r -= o[1]; if (r <= 0) { nd = o[0]; break; } } if (nd === undefined) nd = opts[0][0]; }
    a.dir = nd; a.axis = nd % 2 ? 'h' : 'v'; a.line = nd % 2 ? j : i;
    a.cross = horizontal ? i * CELL : j * CELL; a.turnT = 1.2; a.next = nextCrossFrom(v, nd, i, j);
  }
  function nextCrossFrom(v, d, i, j) { const [dx, dz] = DIRS[d]; return dx ? (i + (dx > 0 ? 1 : -1)) * CELL : (j + (dz > 0 ? 1 : -1)) * CELL; }

  function driveCivil(v, dt) {
    const a = v.ai;
    if (a.stun > 0) { a.stun -= dt; v.ctrl.throttle = 0; v.ctrl.steer = 0; v.ctrl.handbrake = Math.hypot(v.vx, v.vz) > 6; if (a.stun <= 0) { a.dir = ((Math.round(-v.yaw / 1.5708) % 4) + 4) % 4; realign(v); } return; }
    const [dx, dz] = DIRS[a.dir], along = dx ? v.x : v.z, sgn = dx || dz;
    if (sgn * (along - a.next) >= 0) turnAt(v);
    const [ndx, ndz] = DIRS[a.dir], rx = -ndz, rz = ndx, lane = S.world.laneOffset(a.line);
    const lineC = a.line * CELL + (ndx ? rz * lane : rx * lane);
    const lat = ndx ? (v.z - lineC) : (v.x - lineC);                 // écart latéral (signe selon axe)
    const latSign = ndx ? 1 : 1;
    const want = YAW(a.dir), he = wrap(want - v.yaw);
    const k = Math.max(-0.5, Math.min(0.5, (ndx ? -ndx : ndz) * lat * 0.0)); void k;
    const corr = Math.max(-0.7, Math.min(0.7, lat * 0.12)) * (ndx ? ndx : -ndz) * latSign;   // vers la voie (signe : normale droite)
    v.ctrl.steer = Math.max(-1, Math.min(1, -(he + corr) * 2.2));
    // obstacle devant ?
    let slow = 1;
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    S.grid.forEachInRadius(v.x + fx * 7, v.z + fz * 7, 6.5, (o) => {
      if (o === v) return; const ox = o.x - v.x, oz = o.z - v.z, ahead = ox * fx + oz * fz, side = Math.abs(ox * -fz + oz * fx);
      if (ahead > 0.5 && ahead < 13 && side < 2.6 + o.r * 0.5) slow = Math.min(slow, Math.max(0, (ahead - 4) / 9));
    });
    const pp = S.player.pos(), pd = Math.hypot(pp.x - v.x, pp.z - v.z);
    if (pd < 14) { const ox = pp.x - v.x, oz = pp.z - v.z, ahead = ox * fx + oz * fz; if (ahead > 0 && ahead < 12 && Math.abs(ox * -fz + oz * fx) < 3) slow = Math.min(slow, 0.15); }
    // mur de tremplin ou obstacle plein devant : on freine, et si ça dure on fait demi-tour
    if (S.wif.blocked(v.x + fx * 6, v.z + fz * 6, 1.2)) { slow = 0; a.blockT = (a.blockT || 0) + dt; if (a.blockT > 2.2) { a.blockT = 0; a.dir = (a.dir + 2) % 4; a.next = nextCross(v); a.line = a.dir % 2 ? Math.round(v.z / CELL) : Math.round(v.x / CELL); a.axis = a.dir % 2 ? 'h' : 'v'; } } else a.blockT = 0;
    if (a.turnT > 0) { a.turnT -= dt; slow = Math.min(slow, 0.6); }
    const target = a.cruise * slow, sp = v.speed;
    v.ctrl.throttle = sp < target - 1 ? 1 : sp > target + 1.5 ? -1 : 0; v.ctrl.handbrake = false;
    if (slow === 0 && sp < 0.6) { a.stuck += dt; if (a.stuck > 6) { a.stuck = 0; v.ctrl.throttle = -1; } } else a.stuck = 0;
  }
  function realign(v) {                                              // après un choc : on se recale sur la route la plus proche
    const a = v.ai, ax = Math.abs(v.x / CELL - Math.round(v.x / CELL)), az = Math.abs(v.z / CELL - Math.round(v.z / CELL));
    if (a.dir % 2 === 0) { a.axis = 'v'; a.line = Math.round(v.x / CELL); } else { a.axis = 'h'; a.line = Math.round(v.z / CELL); }
    void ax; void az; a.next = nextCross(v);
  }

  // ---- passants (foule du module) et animaux ----
  function spawnPed() {
    const p = S.player.pos(), sp = S.world.roadSpawn(p.x, p.z, 38, 85);
    if (!sp) return;
    const off = (roadHalf(sp.line) + 1.4) * (Math.random() < 0.5 ? 1 : -1);
    const bx = sp.axis === 'v' ? sp.line * CELL + off : sp.x, bz = sp.axis === 'v' ? sp.z : sp.line * CELL + off;
    const b = biomeOf(Math.floor(bx / CELL), Math.floor(bz / CELL)).id; if (b === 'sea') return;
    const ped = createPed(S, { x: bx, z: bz, crowd: true, speed: 1.4 + Math.random() * 0.5 });
    if (ped) ped.ai = { dir: Math.random() * 6.28, t: 2 + Math.random() * 4, axis: sp.axis, line: sp.line };
  }
  function updatePed(p, dt) {
    const pl = S.player.pos(), dx = p.x - pl.x, dz = p.z - pl.z, d2 = dx * dx + dz * dz;
    if (d2 > 130 * 130) { removePed(S, p); return; }
    if (p.state === 'fly') {                                           // tombé : le personnage du module joue sa chute, puis disparaît
      p.t -= dt; if (p.person) { p.person.update(dt); p.x = p.person.group.position.x; p.z = p.person.group.position.z; S.pgrid.update(p, p.x, p.z); }
      else { p.vy -= 24 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.group.rotation.x += dt * 9; p.group.position.set(p.x, Math.max(0, p.y), p.z); S.pgrid.update(p, p.x, p.z); if (p.y <= 0 && p.t < 2.6) { S.fx.debris(p.x, 0.3, p.z, p.palette || [0xe26858], 9, 0.5); removePed(S, p); return; } }
      if (p.t <= 0) removePed(S, p);
      return;
    }
    if (p.state === 'dead') return;
    let fleeX = 0, fleeZ = 0, flee = false;
    for (const v of S.vehicles) {
      if (v.destroyed && !v.state) continue; const ox = p.x - v.x, oz = p.z - v.z, d = Math.hypot(ox, oz);
      if (d < 12 && (Math.abs(v.speed) > 6 || v.team === 'law')) { flee = true; fleeX += ox / d; fleeZ += oz / d; }
    }
    if (flee) { movePed(S, p, fleeX, fleeZ, p.isAnimal ? 3.2 : 2.6, dt); }
    else {
      p.ai.t -= dt; if (p.ai.t <= 0) { p.ai.t = 2 + Math.random() * 5; p.ai.dir += (Math.random() - 0.5) * 2.4; p.ai.pause = Math.random() < 0.25 ? 1.5 : 0; }
      if (p.ai.pause > 0) { p.ai.pause -= dt; movePed(S, p, 0, 0, 1, dt); }
      else movePed(S, p, Math.cos(p.ai.dir), Math.sin(p.ai.dir), p.isAnimal ? 0.5 : 1, dt);
    }
  }

  function spawnAnimals(cell) {
    for (const a of cell.animals) {
      if (S.peds.length > maxPeds() + 12) return;
      const p = createPed(S, { x: a.x, z: a.z, animal: a.kind, speed: a.kind === 'cow' ? 1.0 : 1.3, hp: 1 });
      p.ai = { dir: Math.random() * 6.28, t: 1 + Math.random() * 5 }; p.kind = 'animal'; p.home = cell;
    }
  }

  return {
    onCell(cx, cz, cell) { if (cell.animals.length && S.mode !== 'title') spawnAnimals(cell); },
    update(dt) {
      const cars = S.vehicles.filter((v) => v.team === 'civil' && !v.destroyed).length;
      carT -= dt; if (carT <= 0) { carT = 0.35; if (cars < maxCars()) spawnCar(); }
      pedT -= dt; if (pedT <= 0) { pedT = 0.5; if (S.peds.filter((p) => p.kind === 'civil').length < maxPeds()) spawnPed(); }
      const pp = S.player.pos();
      for (const v of S.vehicles.slice()) {
        if (v.team !== 'civil') continue;
        const d = Math.hypot(v.x - pp.x, v.z - pp.z);
        if (v.destroyed) { v.wreckT += dt; if (v.wreckT > 28 && d > 25 || d > 140) removeVehicle(S, v); continue; }
        if (d > 135 && !v.keep) { removeVehicle(S, v); continue; }
        if (v.ai) driveCivil(v, dt);
      }
      for (const p of S.peds.slice()) if (p.ai && (p.kind === 'civil' || p.kind === 'animal' || p.state === 'fly')) updatePed(p, dt);
    },
    /** Un civil percuté : il s'étourdit un moment (puis repart, ou brûle). */
    /** Met un véhicule du jeu sous contrôle du trafic (voie, croisements) : utilisé par le défi « Cible ». */
    adopt(v, sp, cruise) { v.ai = { type: 'civil', dir: sp.dir, axis: sp.axis, line: sp.line, cruise, stun: 0, stuck: 0 }; v.ai.next = nextCross(v); },
    stun(v, s = 2.5) { if (v.ai && v.ai.type === 'civil') v.ai.stun = s; },
    clear() { for (const v of S.vehicles.slice()) if (v.team === 'civil') removeVehicle(S, v); for (const p of S.peds.slice()) if (p.kind !== 'player') removePed(S, p); },
  };
}
