// Le « hub » d'Arcade : état partagé (S) + règles transversales (dégâts, explosions, décor brisé, piétons, argent, chaleur).
import { createSpatialGrid } from '../../common/render/index.js';
import { materials, shade } from './gfx/voxel.js';
import { hurt as hurtVeh } from './cars/vehicle.js';
import { createWorldIface } from './world/iface.js';
import { removePed } from './people/ped.js';
import { VEHICLE_BY_ID, START_VEHICLE } from './data/vehicles.js';
import { CHAR_BY_ID } from './data/characters.js';
import { PROPS } from './world/props.js';

export function createHub(ctx) {
  const THREE = ctx.THREE, v3 = new THREE.Vector3();
  const S = {
    ctx, THREE, scene: ctx.scene, camera: ctx.camera, events: ctx.events, mode: 'title', vehicles: [], peds: [], grid: createSpatialGrid(24), pgrid: createSpatialGrid(16),
    mats: materials(), lampGeo: new THREE.BoxGeometry(0.5, 0.28, 0.4), perk: {}, items: { repair: 1 }, save: null,
    run: null, cam: { az: Math.PI / 4, cos: Math.cos(Math.PI / 4), sin: Math.sin(Math.PI / 4), shake: 0, x: 0, z: 0, d: 62, tilt: 1.12 }, camFocus: { x: 0, z: 0, y: 0 },
    chainSeq: 0, chains: new Map(), depth: 0,
  };
  S.wif = createWorldIface(S);
  const newRun = () => ({ score: 0, cash: 0, time: 0, destroyed: 0, kills: 0, biomes: new Set(), maxWanted: 0 });
  S.newRun = newRun; S.run = newRun();
  S.vehSpec = (id) => VEHICLE_BY_ID[id] || VEHICLE_BY_ID[START_VEHICLE];
  S.applyPerk = () => { const c = CHAR_BY_ID[S.save.selChar] || CHAR_BY_ID.max; S.perk = c.perk || {}; S.charLook = c.look; };
  S.look = () => S.charLook;
  S.nextChain = () => ++S.chainSeq;
  S.shake = (a) => { S.cam.shake = Math.max(S.cam.shake, a); };
  S.shakeAt = (x, z, a) => { const f = S.camFocus, d = Math.hypot(x - f.x, z - f.z); if (d < 70) S.shake(a * (1 - d / 70)); };
  S.project = (x, y, z) => { S.camera.updateMatrixWorld(); v3.set(x, y, z).project(S.camera); if (v3.z > 1) return null; return { x: (v3.x * 0.5 + 0.5) * window.innerWidth, y: (-v3.y * 0.5 + 0.5) * window.innerHeight }; };

  S.hurt = (v, d, src) => hurtVeh(S, v, d, src);

  S.hurtPerson = (p, dmg, src) => {
    if (p === S.player.person) {
      if (S.save.spectator || p.hitCd > 0) return; p.hitCd = 0.25; p.hp -= dmg; S.shake(0.3); S.fx.debris(p.x, p.y + 1, p.z, [0xe26858], 4, 0.4);
      if (p.hp <= 0 && S.mode === 'play') { S.fx.debris(p.x, p.y + 0.8, p.z, [p.look.top, p.look.skin, p.look.bottom], 18, 1); S.player.person.state = 'dead'; S.player.person.group.visible = false; S.onPlayerDeath('Mis K.O.'); }
    } else { p.hp -= dmg; if (p.hp <= 0) S.killPed(p, src, 10); }
  };

  S.killPed = (p, src, speed) => {
    if (p.state === 'dead' || p.state === 'fly') return;
    if (p.kind === 'player') { if (p.hitCd > 0) return; return S.hurtPerson(p, 6 + speed * 0.8, src); }
    if (src && src.team === 'law' && p.team === 'law') return;
    const byPlayer = src && (src.isPlayer || src.team === 'player');
    const dx = p.x - (src ? src.x : p.x), dz = p.z - (src ? src.z : p.z), d = Math.hypot(dx, dz) || 1, k = Math.min(14, 4 + speed * 0.5);
    const imp = { x: dx / d * k + (src && src.vx ? src.vx * 0.3 : 0), y: 6 + speed * 0.12, z: dz / d * k + (src && src.vz ? src.vz * 0.3 : 0) };
    p.state = 'fly'; p.t = 3.2; p.air = true;
    if (p.cid !== undefined) {                                   // foule → vrai personnage qui tombe (module people)
      const per = S.crowd.promote(p.cid); p.promoted = true;
      if (per) { per.ground = (x, z) => S.world.groundAt(x, z, 0); per.play('dead', { cause: 'car', impulse: imp }); p.person = per; p.group = per.group; }
    } else if (p.person) p.person.play('dead', { cause: 'car', impulse: imp });
    else { p.vx = imp.x; p.vz = imp.z; p.vy = imp.y; p.palette = p.isAnimal ? [0xf4f2e9, 0x23242a, 0xe26858] : [p.look.top, p.look.skin, p.look.bottom]; }
    if (byPlayer) {
      S.wanted.add(p.kind === 'animal' ? 2 : p.team === 'law' ? 8 : 5, 'victime');
      S.events.emit('arcade:ped', { kind: p.kind === 'animal' ? 'animal' : p.team === 'law' ? 'law' : 'civil' });
      S.run.kills++; S.run.score += 40;
    }
  };

  S.smashProp = (p, src, vn) => {
    if (p.dead) return;
    const def = p.def; S.world.smash(p);
    S.fx.debris(p.x, 0.8, p.z, def.debris, 7 + Math.min(8, vn * 0.4), 0.8);
    if (def.spark) S.fx.sparks(p.x, 3, p.z, 8);
    const byPlayer = src && (src.isPlayer || src.team === 'player');
    if (byPlayer) { S.wanted.add(0.35, 'dégât'); S.run.score += 5; }
    if (def.reward && byPlayer) S.econ.earn(def.reward, { x: p.x, y: 1, z: p.z });
    const type = Object.keys(PROPS).find((k) => PROPS[k] === def);
    if (def.explosive) { if (S.mode === 'play') S.run.score += 60; S.fx.explosion(p.x, 0.4, p.z, 0.6 + def.explosive * 0.5); S.shakeAt(p.x, p.z, 0.5); S.blast(p.x, p.z, 5 * def.explosive, src, S.nextChain(), 42 * def.explosive, true); }
    if (byPlayer || def.explosive) S.events.emit('arcade:prop', { type, explosive: !!def.explosive });
  };

  S.blast = (x, z, r, src, cid, dmg, withVeh) => {
    if (S.depth > 24) return; S.depth++;
    S.world.queryStatic(x, z, r, 0, (k, ref) => { if (k === 'prop' && ref.def.explosive && !ref.dead) S.smashProp(ref, src, 20); });
    S.pgrid.forEachInRadius(x, z, r + 1, (p) => { if (p.state === 'walk') S.killPed(p, { x, z, vx: 0, vz: 0, isPlayer: src && src.isPlayer, team: src && src.team }, 14); });
    S.grid.forEachInRadius(x, z, r * 1.3 + 4, (v) => {
      const d = Math.hypot(v.x - x, v.z - z); if (v.destroyed && !v.fly) return;
      if (v.fly) { if (d < r * 1.3) S.hurt(v, 70 * (1 - d / (r * 1.3)) + 12, src); return; }
      if (withVeh && dmg && d < r + 2) { v.chainId = cid; S.hurt(v, dmg * Math.max(0.2, 1 - d / (r + 2)), src); const k = 14 / Math.max(900, v.mass) * 900; v.vx += (v.x - x) / (d || 1) * k; v.vz += (v.z - z) / (d || 1) * k; if (!v.fly) { v.vy = Math.max(v.vy, 3); v.air = true; v.airT = 0; } }
    });
    const pp = S.player.person; if (pp && pp.state === 'walk' && Math.hypot(pp.x - x, pp.z - z) < r) S.hurtPerson(pp, 14, src);
    S.depth--;
  };

  S.onVehicleHit = (a, b, imp) => {
    const pl = a.isPlayer ? a : b.isPlayer ? b : null, o = pl === a ? b : a;
    if (pl) {
      if (o.team === 'civil') { if (!pl.heatCd || pl.heatCd < S.run.time) { pl.heatCd = S.run.time + 0.5; S.wanted.add(Math.min(3, 0.6 + imp * 0.12), 'collision'); } S.traffic.stun(o, 3); S.run.score += 10; }
      else if (o.team === 'law') { if (!pl.heatCd || pl.heatCd < S.run.time) { pl.heatCd = S.run.time + 0.6; S.wanted.add(0.4, 'police'); } }
      S.events.emit('arcade:ram', { other: o, impulse: imp });
    } else { S.traffic.stun(a, 2.5); S.traffic.stun(b, 2.5); }
  };

  // ---- événements globaux ----
  // Destruction d'un véhicule (événement du module) : réaction en chaîne, récompenses, chaleur.
  S.events.on('vehicle:destroyed', ({ vehicle: v }) => {
    if (v.dead) return;
    if (S.mode === 'play' && Math.hypot(v.x - S.camFocus.x, v.z - S.camFocus.z) < 80) S.run.score += 100;      // chaque explosion proche fait monter le score
    const src = v.lastHitBy, byPlayer = !!src && (src.isPlayer || src.team === 'player' || src === S.player.vehicle);
    const cid = v.chainId || (v.chainId = S.nextChain()), big = Math.min(2.6, 0.6 + v.m.l * 0.14);
    S.shakeAt(v.x, v.z, 0.6 * big);
    S.grid.forEachInRadius(v.x, v.z, 8, (o) => {
      if (o === v || o.destroyed || o.dead) return;
      const dx = o.x - v.x, dz = o.z - v.z, d = Math.hypot(dx, dz) || 1, k = 1 - d / 8;
      o.chainId = cid; if (!o.fly) { o.vx += dx / d * 9 * k / Math.max(0.5, o.mass); o.vz += dz / d * 9 * k / Math.max(0.5, o.mass); o.vy = Math.max(o.vy, 3 * k); o.air = true; }
      S.hurt(o, (30 + big * 22) * k, src);
    });
    S.blast(v.x, v.z, 8 * big / 1.4, src, cid);
    if (v.model === 'citerne') {                                           // la citerne explose en grand : boule de feu, onde de choc, voitures proches soufflées
      for (let k = 0; k < 4; k++) S.fx.explosion(v.x + (Math.random() - 0.5) * 5, 0.6 + k * 0.5, v.z + (Math.random() - 0.5) * 6, 1.4 + k * 0.2);
      S.shakeAt(v.x, v.z, 1.4); S.blast(v.x, v.z, 14, src, cid, 60, true); if (S.mode === 'play') S.run.score += 150;
    }
    S.events.emit('arcade:destroyed', { vehicle: v, kind: v.role, model: v.model, byPlayer, src, chain: cid });
    if (v.isPlayer) { S.onPlayerDeath('Épave'); return; }
    if (byPlayer && S.mode === 'play') {
      const base = destroyReward(v);
      S.wanted.add(v.team === 'law' ? (base > 1000 ? 24 : 10) : 6, 'destruction');
      // gains moins faciles : un gros véhicule (bus, camion, char) rapporte moins par victime, et enchaîner les victimes rapporte de moins en moins
      const pm = S.player.vehicle ? Math.max(0.4, Math.min(1, 1 / (0.55 + 0.45 * S.player.vehicle.mass))) : 1;
      const now = S.run.time; S.kills = (S.kills || []).filter((t) => now - t < 25); const streak = S.kills.length; S.kills.push(now);
      const gain = Math.max(5, Math.round(base * pm * Math.max(0.3, 1 - streak * 0.1)));
      S.econ.earn(gain, { x: v.x, y: v.y + 1, z: v.z }); S.run.destroyed++; S.save.stats.destroyed++; S.run.score += 25;
      const c = S.chains.get(cid) || { n: 0, t: S.run.time }; c.n++; c.t = S.run.time; S.chains.set(cid, c); S.events.emit('arcade:chain', { count: c.n });
    }
  });
  // L'argent des sauts, tricks et de la route vient de common/stunts (onfoot/player.js : tracker.on('money')).
  return S;
}

const LAW_REWARD = { police_patrol: 110, police_interceptor: 200, police_swat: 380, blinde: 800, camion_militaire: 650, char: 1500, heli_police: 1000 };
/** Prime de destruction selon la victime (et non selon le véhicule du joueur) : civil ≈ 30–60 $, police 110–1500 $. */
function destroyReward(v) { return LAW_REWARD[v.model] || Math.round(18 + v.maxHp * 0.22); }
