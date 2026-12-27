// Le joueur : au volant (conduite arcade, nitro, armes) ou à pied (même logique : Q/D tournent, Z avance dans le sens où l'on regarde).
import { createVehicle, removeVehicle } from '../cars/vehicle.js';
import { createPed, removePed, movePed } from '../people/ped.js';
import { createStuntTracker, createAirControl, createStuntHud } from '../../../common/stunts/index.js';
import { createKitFx } from './kitfx.js';

export const DURABILITY = 2.4;       // une voiture est plus solide que les PV bruts du module : ×2,4 pour le joueur
export const PERF = 0.55;            // le module arcade est très rapide pour une vue du dessus : ≈ 110-120 km/h au plus pour une citadine

export function createPlayer(S) {
  let warnT = -99, flameT = 0, stunt = null;
  const kit = createKitFx(S);
  // Cascades (common/stunts, préréglage « arcade ») : argent des sauts de tremplin, tricks, aide en l'air — un tracker par véhicule piloté
  const unbind = () => { if (!stunt) return; stunt.off(); stunt.hud.destroy(); stunt.tracker.dispose(); stunt = S.stunt = null; };
  const bindStunts = (v) => {
    unbind();
    const tracker = createStuntTracker(v, { config: { preset: 'arcade', money: { roadPerMeter: 0.008, jumpPerMeter: 0.55, heightPerMeter: 0.5, airPerSecond: 1.5, trickPerPoint: 0.18 }, distance: { step: 30, capPerMinute: 30 } }, events: S.ctx.events, groundAt: (x, z) => S.world.groundAt(x, z, 0) });
    const air = createAirControl(v, { config: 'arcade' });
    const off = tracker.on('money', ({ amount, source }) => { if (S.mode === 'play' && source !== 'distance') S.econ.earn(amount, { x: v.x, y: v.y + 1.5, z: v.z }, { noMul: true }); else if (S.mode === 'play') S.econ.earn(amount, null, { noMul: true, silent: true }); });
    const hud = createStuntHud(S.ctx, tracker, { position: 'top', banknotes: false });
    stunt = { tracker, air, off, hud }; S.stunt = stunt;
  };
  const P = {
    vehicle: null, person: null, hp: 30, maxHp: 30, fireCd: 0, lastVeh: null,
    pos() { const e = P.vehicle || P.person; return e ? { x: e.x, z: e.z, y: e.y } : S.camFocus; },
    target() { const e = P.vehicle || P.person; if (!e) return { x: S.camFocus.x, z: S.camFocus.z, vx: 0, vz: 0, r: 1 }; return { x: e.x, z: e.z, vx: e.vx, vz: e.vz, r: e.r || 0.4 }; },
    /** Crée le véhicule choisi dans le garage (niveau d'amélioration et peinture compris). */
    spawn(x, z, yaw) {
      const sel = S.save.selVeh, def = S.vehSpec(sel), lvl = (S.save.owned[sel] || {}).lvl || 0, paint = (S.save.owned[sel] || {}).paint ?? def.paint;
      P.cleanup();
      const hp = Math.round((20 + 40 * def.stats.life) * DURABILITY * (1 + lvl * 0.12) * (S.perk.hpMul || 1));
      const v = createVehicle(S, { kind: 'player', team: 'player', model: def.model, paint, detail: 'high', halos: true, hp, x, z, yaw });
      v.isPlayer = true; v.nitro = 1; v.baseK = PERF * (1 + lvl * 0.05); v.perfK = v.baseK; v.reward = 0; v.invulnerable = !!S.save.spectator;
      P.vehicle = v; P.person = null; P.hp = P.maxHp = Math.round(30 * (S.perk.hpMul || 1)); bindStunts(v);
      v.state.vx = -Math.sin(yaw) * 6; v.state.vz = -Math.cos(yaw) * 6;
      return v;
    },
    cleanup() { unbind(); kit.clear(); if (P.vehicle) removeVehicle(S, P.vehicle); if (P.person) removePed(S, P.person); P.vehicle = P.person = null; },
    nearestEnterable(x, z, r) { let best = null, bd = r; for (const v of S.vehicles) { if (v.fly || v.destroyed) continue; const d = Math.hypot(v.x - x, v.z - z) - v.m.w * 0.5; if (d < bd) { bd = d; best = v; } } return best; },
    exit() {
      const v = P.vehicle; if (!v || Math.abs(v.speed) > 14 || v.air) return false;
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), off = v.m.w * 0.5 + 1.0;
      const ped = createPed(S, { x: v.x + rx * off, z: v.z + rz * off, look: S.look(), kind: 'player', team: 'player', speed: 5.2 * (S.perk.footSpeed || 1) });
      ped.y = v.y; ped.ai = null; ped.hp = P.hp; ped.yaw = v.yaw; P.person = ped; v.isPlayer = false; unbind(); v.ctrl.throttle = 0; v.ctrl.steer = 0; v.ctrl.handbrake = true; P.lastVeh = v; P.vehicle = null;
      S.events.emit('arcade:exit', {}); return true;
    },
    enter(v) {
      if (!v || v.destroyed) return false;
      const stolen = v.team !== 'player';
      if (stolen) { S.events.emit('arcade:steal', { vehicle: v, from: v.team }); S.wanted.add(v.team === 'law' ? 14 : 4, 'vol'); }
      v.team = 'player'; v.isPlayer = true; v.ai = null; v.role = 'player'; v.siren = false; v.hitCd = 0; v.invulnerable = !!S.save.spectator;
      if (stolen) { v.reward = 0; v.baseK = PERF; v.perfK = PERF; v.setHeadlights(false); }     // plus de réparation gratuite en volant un véhicule
      if (P.person) { P.hp = P.person.hp; removePed(S, P.person); P.person = null; }
      P.vehicle = v; bindStunts(v); S.events.emit('arcade:enter', { vehicle: v, stolen }); return true;
    },
    interact() {
      if (P.vehicle) return P.exit();
      if (P.person) { const v = P.nearestEnterable(P.person.x, P.person.z, 3.6); return v ? P.enter(v) : false; }
      return false;
    },
    /** « Tirer » : le Char lance des obus (appui), le Camion Lance-Flammes crache du feu (maintenu). Les autres véhicules ne sont pas armés. */
    fire(held) {
      const v = P.vehicle; if (!v || v.destroyed) return false;
      const arm = v.def.armed;
      if (!arm) { if (!held && S.run.time - warnT > 6) { warnT = S.run.time; S.ctx.ui.toast('Ce véhicule n\'a pas d\'arme. Le Char Mastodonte tire des obus, le Camion Lance-Flammes crache du feu.', { kind: 'info', duration: 3500 }); } return false; }
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      if (arm === 'shell') {
        if (P.fireCd > 0) return false;
        P.fireCd = 1.2;
        S.police.proj.fire({ x: v.x + fx * 3, y: 2.1, z: v.z + fz * 3, vx: fx * 38 + v.vx, vz: fz * 38 + v.vz, vy: 3, dmg: 70, kind: 'shell', owner: v, team: 'player', life: 2.2 });
        v.state.vx -= fx * 3; v.state.vz -= fz * 3; S.shake(0.3); S.fx.sparks(v.x + fx * 3, 2, v.z + fz * 3, 10); S.events.emit('arcade:fire', {}); return true;
      }
      if (arm === 'flame') {                                           // jet de flammes : cône de 14 m devant le camion
        flameT -= 1 / 60; if (flameT > 0) return true; flameT = 0.1;
        for (let k = 3; k <= 12; k += 3) S.fx.module.explosion({ x: v.x + fx * k, y: 1.2 + k * 0.06, z: v.z + fz * k }, 0.18 + k * 0.015, { style: 'cubes' });
        S.grid.forEachInRadius(v.x + fx * 7, v.z + fz * 7, 8, (o) => {
          if (o === v || o.destroyed) return; const dx = o.x - v.x, dz = o.z - v.z, d = Math.hypot(dx, dz) || 1;
          if ((dx * fx + dz * fz) / d > 0.6 && d < 15) { S.hurt(o, 4.5, v); if (o.team === 'civil') S.wanted.add(0.15, 'feu'); }
        });
        S.pgrid.forEachInRadius(v.x + fx * 7, v.z + fz * 7, 8, (p) => { const dx = p.x - v.x, dz = p.z - v.z, d = Math.hypot(dx, dz) || 1; if (p.state === 'walk' && p.kind !== 'player' && (dx * fx + dz * fz) / d > 0.6 && d < 15) S.killPed(p, v, 12); });
        S.world.queryStatic(v.x + fx * 8, v.z + fz * 8, 6, 0.5, (k, ref) => { if (k === 'prop' && ref.def.explosive && !ref.dead) S.smashProp(ref, v, 20); });
        return true;
      }
      return false;
    },
    useRepair() {
      const v = P.vehicle, no = (msg) => { S.ctx.ui.toast(msg, { kind: 'info', duration: 2200 }); return false; };   // R ne reste jamais sans réponse
      if (!v || v.destroyed) return no('Kit de soin : monte dans une voiture.');
      if (S.items.repair <= 0) return no('Aucun kit de soin en réserve.');
      if (v.hp >= v.maxHp - 0.5) return no('Voiture intacte : kit gardé.');
      S.items.repair--; v.repair(v.maxHp * 0.5 * (S.perk.repairMul || 1)); kit.drop(v); S.events.emit('arcade:repair', {});
      S.ctx.ui.toast(`Kit de soin utilisé (reste ${S.items.repair})`, { kind: 'good', duration: 2200 }); return true;
    },
    update(dt) {
      const i = S.ctx.input;
      P.fireCd -= dt; kit.update(dt);
      const v = P.vehicle, p = P.person;
      if (v && !v.destroyed) {
        const c = v.ctrl;
        if (i.pressed('cruise')) P.autoRun = !P.autoRun;                // touche A : accélération automatique (comme dans Chaos Road)
        if (i.down('brake')) P.autoRun = false;
        c.throttle = i.down('accelerate') || P.autoRun ? 1 : i.down('brake') ? -1 : 0;
        c.steer = i.axis('left', 'right'); c.handbrake = i.down('handbrake'); c.nitro = i.down('nitro'); c.jump = false;
        if (i.pressed('fire')) P.fire(false); else if (i.down('fire') && v.def.armed) P.fire(true);
      } else if (p && p.state === 'walk') {
        // à pied comme en voiture : Q/D tournent, Z avance dans la direction où le personnage regarde, S recule (plus lentement)
        const turn = i.axis('left', 'right'), up = i.axis('brake', 'accelerate');
        p.yaw -= turn * 3.4 * dt;
        const sp = up > 0 ? 1 : up < 0 ? -0.55 : 0;
        movePed(S, p, -Math.sin(p.yaw) * sp, -Math.cos(p.yaw) * sp, (i.down('nitro') ? 1.5 : 1) * Math.abs(sp), dt, true);
        if (i.pressed('jump') && !p.air) { p.air = true; p.vy = 8.5 * (S.perk.jump || 1); }
        if (p.air) { p.vy -= 28 * dt; p.y += p.vy * dt; const g = S.world.groundAt(p.x, p.z, p.y); if (p.y <= g) { p.y = g; p.air = false; p.vy = 0; } }
        P.hp = p.hp;
        if (i.pressed('fire') && S.run.time - warnT > 6) { warnT = S.run.time; S.ctx.ui.toast('À pied, on n\'a pas d\'arme : monte dans le Char ou le Camion Lance-Flammes pour tirer.', { kind: 'info', duration: 3500 }); }
      }
    },
  };
  return P;
}
