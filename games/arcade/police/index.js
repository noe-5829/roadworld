// La police façon Smashy Road : patrouilles, intercepteurs, fourgons d'intervention + agents à pied,
// barrages, hélicoptères, blindés puis armée (chars, camions de soldats). Tout monte avec le niveau de recherche.
import { createVehicle, removeVehicle } from '../cars/vehicle.js';
import { createPed, removePed, movePed } from '../people/ped.js';
import { createProjectiles } from './proj.js';
import { createAliens } from './aliens.js';
import { VB, materials } from '../gfx/voxel.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// effectif visé par niveau : [patrol, interceptor, swat, blinde, camion armée, char, hélico]
// escalade : petite voiture blanche et bleue → SWAT → BRI → armée → extraterrestres (police/aliens.js, très tard)
const PLAN = [
  [0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0, 0, 0],        // 1 : deux petites patrouilles
  [3, 1, 0, 0, 0, 0, 0],        // 2 : renforts
  [2, 0, 2, 0, 0, 0, 0],        // 3 : SWAT
  [1, 2, 1, 2, 0, 0, 1],        // 4 : BRI (intercepteurs, blindés, premier hélico)
  [0, 1, 1, 1, 2, 1, 2],        // 5 : l'armée
  [0, 0, 1, 1, 3, 2, 3],        // 6 : toute l'armée
];
const MODELS = ['police_patrol', 'police_interceptor', 'police_swat', 'blinde', 'camion_militaire', 'char', 'heli_police'];

export function createPolice(S) {
  const proj = createProjectiles(S), aliens = createAliens(S, proj);
  let stuckT = 0;
  let spawnT = 0, blockT = 12;
  const spikes = [];                                   // herses : bandes à pointes posées en travers de la route
  let spikeGeo = null;
  function addSpikes(x, z, axis) {
    if (!spikeGeo) { const b = new VB(); b.box(0, 0, 0, 9, 0.12, 0.8, 0x23242a); for (let i = -4; i <= 4; i++) b.box(i * 0.95, 0.12, 0, 0.26, 0.4, 0.26, 0xc9ced4); spikeGeo = b.geometry(); }
    const m = new S.THREE.Mesh(spikeGeo, materials().solid); m.position.set(x, 0.06, z); if (axis === 'h') m.rotation.y = Math.PI / 2; m.castShadow = true; S.scene.add(m);
    spikes.push({ m, x, z, axis, t: 0 });
  }
  function updateSpikes(dt) {
    const v = S.player.vehicle;
    for (let i = spikes.length - 1; i >= 0; i--) {
      const k = spikes[i]; k.t += dt;
      const far = Math.hypot(k.x - S.camFocus.x, k.z - S.camFocus.z) > 160;
      let hit = false;
      if (v && !v.destroyed && v.y < 0.6) { const dx = Math.abs(v.x - k.x), dz = Math.abs(v.z - k.z); hit = k.axis === 'v' ? dx < 4.7 && dz < 1.2 : dz < 4.7 && dx < 1.2; }
      if (hit) { v.slipT = 4; v.perfK = 0.7; S.hurt(v, 12, null); S.fx.sparks(v.x, 0.3, v.z, 14); S.ctx.ui.toast('Pneus crevés ! Plus de grip, moins de vitesse.', { kind: 'bad', duration: 2500 }); }
      if (hit || far || k.t > 40 || S.wanted.level === 0) { S.scene.remove(k.m); spikes.splice(i, 1); }
    }
  }

  const cops = () => S.vehicles.filter((v) => v.team === 'law');
  const countModel = (m) => S.vehicles.reduce((n, v) => n + (v.team === 'law' && v.model === m && !v.destroyed && !v.ai?.leave ? 1 : 0), 0);

  function spawn(model, at) {
    const p = S.player.pos();
    let sp = at;
    if (!sp) {
      if (model === 'heli_police') { const a = Math.random() * 6.28; sp = { x: p.x + Math.cos(a) * 90, z: p.z + Math.sin(a) * 90, yaw: 0 }; }
      else { sp = S.world.roadSpawn(p.x, p.z, 55, 95); if (!sp) return null; }
    }
    for (const o of S.vehicles) if (!o.fly && Math.abs(o.x - sp.x) < 7 && Math.abs(o.z - sp.z) < 7) return null;
    const v = createVehicle(S, { kind: 'cop', team: 'law', model, siren: true, hpMul: 1.7, x: sp.x, z: sp.z, yaw: sp.yaw || 0 });
    v.perfK = model === 'police_interceptor' ? 0.6 : model === 'heli_police' ? 1 : 0.52; v.siren = true; v.ai = { type: 'cop', role: model, t: 0, stuck: 0, rev: 0, deployed: false, fire: 1 + Math.random() * 2, leave: false, phase: Math.random() * 6.28 };
    if (v.fly) { v.place(sp.x, sp.z, sp.yaw || 0, 10); v.state.targetAlt = 10; }
    else { v.state.vx = -Math.sin(v.yaw) * 12; v.state.vz = -Math.cos(v.yaw) * 12; }
    return v;
  }

  function deploy(v, n, look, kind) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, ped = createPed(S, { x: v.x + Math.cos(a) * 3, z: v.z + Math.sin(a) * 3, module: look, kind: 'cop', team: 'law', gun: true, hp: kind === 'soldier' ? 3 : 2, speed: 3.6 });
      if (!ped) continue;
      ped.ai = { shoot: 0.8 + Math.random(), range: 10 + Math.random() * 8, soldier: kind === 'soldier' };
    }
  }

  function steerTo(v, tx, ty, dt, o = {}) {
    const dx = tx - v.x, dz = ty - v.z, d = Math.hypot(dx, dz);
    const want = Math.atan2(-dx, -dz);
    let he = wrap(want - v.yaw);
    // évitement : sonde le décor devant, à gauche et à droite
    const probe = (ang) => { const a = v.yaw + ang, px = v.x - Math.sin(a) * 8, pz = v.z - Math.cos(a) * 8; let hit = 0; S.world.queryStatic(px, pz, 1.8, v.y, (k, r) => { hit = 1; }); return hit; };
    const f = probe(0), l = probe(0.5), r = probe(-0.5);
    if (f || (l && Math.abs(he) < 0.8) || (r && Math.abs(he) < 0.8)) he = l && !r ? -0.9 : r && !l ? 0.9 : f ? (v.ai.turnDir || (v.ai.turnDir = Math.random() < 0.5 ? 1 : -1)) : he;
    else v.ai.turnDir = 0;
    v.ctrl.steer = Math.max(-1, Math.min(1, -he * 2.6));
    const blocked = f || l || r;
    v.ctrl.throttle = Math.abs(he) > 1.9 && d < 10 ? -1 : blocked ? 0.6 : 1;
    v.ctrl.handbrake = Math.abs(he) > 1.0 && d < 22 && Math.abs(v.speed) > 14;
    v.ctrl.nitro = !!o.nitro && d > 22 && Math.abs(he) < 0.4;
    // coincé ? marche arrière 1 s
    if (v.ai.rev > 0) { v.ai.rev -= dt; v.ctrl.throttle = -1; v.ctrl.steer = -v.ctrl.steer || 1; v.ctrl.handbrake = false; }
    else if (Math.abs(v.speed) < 1.2 && d > 7) { v.ai.stuck += dt; if (v.ai.stuck > 1.1) { v.ai.stuck = 0; v.ai.rev = 1.0; } } else v.ai.stuck = 0;
    return d;
  }

  function updateCop(v, dt) {
    const a = v.ai, tgt = S.player.target(), lv = S.wanted.level;
    const dx = tgt.x - v.x, dz = tgt.z - v.z, d = Math.hypot(dx, dz);
    if (lv === 0 && !a.leave) { a.leave = true; a.goAng = Math.random() * 6.28; a.leaveT = 0; }
    if (a.leave) {
      a.leaveT += dt; v.siren = false;
      if (v.fly) { v.ctrl.throttle = 1; v.ctrl.lift = 1; } else { v.ctrl.throttle = 0.6; v.ctrl.steer = 0; v.ctrl.nitro = false; }
      if (d > 140 || a.leaveT > 14) removeVehicle(S, v);
      return;
    }
    if (a.role === 'heli_police') return;                                       // géré à part
    if (a.block) { v.ctrl.throttle = 0; v.ctrl.handbrake = true; v.ctrl.steer = 0; a.t += dt; if (d < 12 || a.t > 24) { a.block = false; } return; }
    const lead = Math.min(0.5, d / 60), tx = tgt.x + tgt.vx * lead, tz = tgt.z + tgt.vz * lead;
    if (a.role === 'char') {                                                // le char garde ses distances et tire
      const dd = steerTo(v, tx, tz, dt); v.ctrl.aim = Math.atan2(-(tgt.x - v.x), -(tgt.z - v.z));
      if (dd < 24) { v.ctrl.throttle = Math.min(v.ctrl.throttle, 0); v.ctrl.throttle = dd < 14 ? -0.4 : 0; }
      a.fire -= dt;
      if (a.fire <= 0 && dd < 46) { a.fire = 3.2; const ang = Math.atan2(tgt.x + tgt.vx * 0.6 - v.x, tgt.z + tgt.vz * 0.6 - v.z), sp = 26; proj.fire({ x: v.x, y: 2.2, z: v.z, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, vy: dd * 0.14, dmg: 45, kind: 'shell', owner: v, team: 'law', life: 3 }); S.fx.sparks(v.x - Math.sin(v.yaw) * 3, 2.2, v.z - Math.cos(v.yaw) * 3, 8); }
      return;
    }
    const dd = steerTo(v, tx, tz, dt, { nitro: a.role === 'police_interceptor' });
    // on peut leur échapper : seules les 2 à 3 plus proches foncent dans le joueur, les autres suivent à distance ; coincé, personne ne l'écrase contre le mur
    let closer = 0;
    for (const o of S.vehicles) if (o !== v && o.team === 'law' && !o.destroyed && !o.fly && Math.hypot(tgt.x - o.x, tgt.z - o.z) < d) closer++;
    if (closer >= 2 + (lv >= 5 ? 1 : 0) && dd < 17) { v.ctrl.throttle = v.speed > 5 ? -1 : 0; v.ctrl.nitro = false; a.stuck = 0; }
    else if (stuckT > 1 && dd < 7) { v.ctrl.throttle = v.speed > 1 ? -0.6 : 0; v.ctrl.nitro = false; v.ctrl.handbrake = v.speed > 4; a.stuck = 0; }
    if ((a.role === 'police_swat' || a.role === 'camion_militaire') && !a.deployed && dd < 20 && S.peds.filter((p) => p.team === 'law').length < 8) {
      a.deployed = true; v.ctrl.throttle = 0; deploy(v, a.role === 'camion_militaire' ? 3 : 2, 'swat', a.role === 'camion_militaire' ? 'soldier' : 'swat');
    }
  }

  function updateHeli(v, dt, t) {
    const a = v.ai, tgt = S.player.target(), s = v.state, c = v.ctrl;
    const dx = tgt.x - v.x, dz = tgt.z - v.z, d = Math.hypot(dx, dz);
    const he = wrap(Math.atan2(-dx, -dz) - s.yaw);
    c.steer = Math.max(-1, Math.min(1, -he * 1.6));
    c.throttle = a.leave ? 1 : d > 22 ? 1 : d < 10 ? -0.6 : 0;
    c.lift = a.leave ? 1 : Math.max(-1, Math.min(1, (10 + Math.sin(t * 1.3 + a.phase) * 1.5 - s.alt) * 0.5));
    a.fire -= dt;
    if (!a.leave && d < 30 && a.fire <= 0) {                               // rafale de 4 balles
      a.fire = 0.14; a.burst = (a.burst || 0) + 1; if (a.burst >= 4) { a.burst = 0; a.fire = 2.2; }
      const ang = Math.atan2(tgt.x - v.x, tgt.z - v.z) + (Math.random() - 0.5) * 0.16, sp = 38;
      proj.fire({ x: v.x, y: v.y - 0.5, z: v.z, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, vy: -(v.y - 1) / (d / sp), dmg: 4, kind: 'bullet', owner: v, team: 'law', life: d / sp + 0.2 });
    }
  }

  function updateCopPed(p, dt) {
    if (p.arrest) return;                                                     // géré par police/arrest.js
    const tgt = S.player.target(), dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
    if (S.wanted.level === 0 || d > 120) { removePed(S, p); return; }
    const a = p.ai;
    if (d > a.range) movePed(S, p, dx, dz, 1, dt); else { movePed(S, p, 0, 0, 1, dt); p.yaw += wrap(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, 10 * dt); }
    a.shoot -= dt;
    if (a.shoot <= 0 && d < 28) {
      a.shoot = a.soldier ? 0.5 : 0.85; if (p.person) p.person.play('shoot', { fire: true }); const ang = Math.atan2(dx, dz) + (Math.random() - 0.5) * 0.2, s = 32;
      proj.fire({ x: p.x, y: 1.2, z: p.z, vx: Math.sin(ang) * s, vz: Math.cos(ang) * s, dmg: a.soldier ? 6 : 4, kind: 'bullet', owner: p, team: 'law', life: d / s + 0.2 });
    }
  }

  function roadblock() {                                                   // 2 fourgons en travers de la route devant le joueur
    const tgt = S.player.target(), sp = Math.hypot(tgt.vx, tgt.vz); if (sp < 6) return;
    const fx = tgt.vx / sp, fz = tgt.vz / sp, px = tgt.x + fx * 75, pz = tgt.z + fz * 75;
    const r = S.world.roadSpawn(px, pz, 0, 12); if (!r) return;
    addSpikes(r.axis === 'v' ? r.line * 64 : r.x - fx * 14, r.axis === 'v' ? r.z - fz * 14 : r.line * 64, r.axis === 'v' ? 'v' : 'h');
    for (let i = -1; i <= 1; i += 2) {
      const [dx, dz] = [r.axis === 'v' ? 1 : 0, r.axis === 'v' ? 0 : 1];
      const v = spawn('police_swat', { x: r.x + dx * i * 3.4 - dx * 0, z: r.z + dz * i * 3.4, yaw: r.axis === 'v' ? Math.PI / 2 : 0 });
      if (v) { v.ai.block = true; v.ai.t = 0; v.x = (r.axis === 'v' ? r.line * 64 : r.x) + dx * i * 3.4; v.z = (r.axis === 'v' ? r.z : r.line * 64) + dz * i * 3.4; }
    }
  }

  return {
    proj, aliens,
    nearestDist() { const p = S.player.pos(); let m = 1e9; for (const v of S.vehicles) if (v.team === 'law' && !v.destroyed) m = Math.min(m, Math.hypot(v.x - p.x, v.z - p.z)); return m; },
    update(dt, t) {
      const lv = S.wanted.level;
      spawnT -= dt;
      if (lv > 0 && spawnT <= 0) {
        spawnT = 0.9 - lv * 0.06;
        const cap = Math.max(8, Math.round(S.ctx.perf.tier.maxCars * 0.9));
        if (cops().filter((v) => !v.destroyed).length < cap) {
          const plan = PLAN[lv];
          for (let k = 0; k < 7; k++) if (countModel(MODELS[k]) < plan[k]) { spawn(MODELS[k]); break; }
        }
      }
      if (lv >= 3) { blockT -= dt; if (blockT <= 0) { blockT = 16; roadblock(); } }
      for (const v of cops().slice()) { if (v.destroyed) { v.wreckT += dt; if (v.wreckT > 25 && Math.hypot(v.x - S.player.pos().x, v.z - S.player.pos().z) > 30) removeVehicle(S, v); continue; } if (v.ai) { if (v.ai.role === 'heli_police') { updateCop(v, dt); updateHeli(v, dt, t); } else updateCop(v, dt); } }
      for (const p of S.peds.slice()) if (p.team === 'law' && p.state === 'walk') updateCopPed(p, dt);
      { const q = S.player.target(); stuckT = Math.hypot(q.vx, q.vz) < 2.5 ? stuckT + dt : 0; }
      aliens.update(dt, t); proj.update(dt); updateSpikes(dt);
    },
    spawnNow: spawn,
    clear() { for (const v of cops()) removeVehicle(S, v); for (const p of S.peds.slice()) if (p.team === 'law') removePed(S, p); proj.clear(); aliens.clear(); for (const k of spikes) S.scene.remove(k.m); spikes.length = 0; blockT = 12; spawnT = 0; },
  };
}
