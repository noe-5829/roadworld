// Road World · Arcade — chaos en blocs, vue isométrique, police qui monte en puissance.
// Inspiration : Smashy Road: Wanted 2 (références d'ambiance uniquement : tout le code, les modèles et les noms sont originaux).
// Aucun son, aucune triche intégrée, tout fonctionne hors connexion.
import { defineGame } from '../../common/core/index.js';
import { createSky } from '../../common/sky/index.js';
import { createWorld } from './world/index.js';
import { biomeOf, CELL, roadAt, isWater } from './world/layout.js';
import { createFx } from './gfx/fx.js';
import { createHub } from './hub.js';
import { collidePeds } from './cars/hit-peds.js';
import { removeVehicle } from './cars/vehicle.js';
import { track } from './cars/track.js';
import { createCrowd } from '../../common/people/index.js';
import { vehicleCollisions } from '../../common/vehicles/index.js';
import { syncPed, removePed } from './people/ped.js';
import { createTraffic } from './traffic/index.js';
import { createPolice } from './police/index.js';
import { createWanted } from './wanted/index.js';
import { createPlayer } from './onfoot/player.js';
import { createMissions } from './missions/index.js';
import { createEggs } from './eggs/index.js';
import { createPickups } from './eggs/pickups.js';
import { createRescue } from './eggs/rescue.js';
import { createTarget } from './eggs/target.js';
import { createAirdrop } from './eggs/airdrop.js';
import { createRampTrucks } from './traffic/ramp-trucks.js';
import { createArrest } from './police/arrest.js';
import { PERF } from './onfoot/player.js';
import { createEconomy, DEFAULT_SAVE } from './economy/index.js';
import { createStage } from './garage/stage.js';
import { createGarage } from './garage/index.js';
import { createScreens } from './screens/index.js';
import { createMapScreen } from './screens/map.js';
import { createXray } from './gfx/xray.js';
import { createDest } from './screens/dest.js';

let ctx, S, sky, world, stage, garage, screens, T = 0, lastAct = '', lastSlots = '', hudT = 0, deadT = 0, titleA = 0, secT = 0;
const START = { x: 67, z: 96, yaw: 0 };

export default defineGame({
  id: 'arcade', title: 'Arcade', saveSchema: 1,
  bindings: {
    accelerate: ['z', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight'],
    handbrake: [' '], jump: [' '], nitro: ['Tab', 'Shift', '1'], cruise: ['a'], fire: ['f', 'Enter'], interact: ['e'], map: ['m'], camera: ['c'], repair: ['r', '2'], pause: ['Escape', 'p'],
  },
  async init(c) {
    ctx = c;
    S = createHub(ctx);
    S.save = Object.assign(DEFAULT_SAVE(), ctx.save.get('p', {}) || {});
    S.save.stats = Object.assign({ runs: 0, destroyed: 0, time: 0 }, S.save.stats);
    S.applyPerk();
    ctx.save.set('p', S.save);                               // la sauvegarde existe dès le chargement (puis après chaque gain, voir economy/ missions/)
    sky = createSky(ctx, { style: 'flat', startHour: 14, weather: 'clear', dayLengthSec: 1800 });
    ctx.camera.fov = 32; ctx.camera.updateProjectionMatrix();
    ctx.renderer.domElement.style.filter = 'saturate(1.12) contrast(1.04)';      // couleurs vives et aplats nets, comme le jeu d'origine
    S.fx = createFx(ctx);
    S.crowd = createCrowd(ctx, { max: Math.max(12, ctx.perf.tier.maxPeople), style: 'voxel' });
    S.econ = createEconomy(S);
    S.wanted = createWanted(S);
    S.player = createPlayer(S);
    S.police = createPolice(S);
    S.traffic = createTraffic(S);
    S.missions = createMissions(S);
    S.eggs = createEggs(S);
    S.rescue = createRescue(S); S.target = createTarget(S);
    S.ramps = createRampTrucks(S);
    S.airdrop = createAirdrop(S); S.arrest = createArrest(S);
    S.pick = createPickups(S);
    S.world = world = createWorld(ctx, {
      eggAt: (cx, cz) => S.eggs.eggAt(cx, cz), ramps: (x, z) => S.ramps.near(x, z),
      onCell: (cx, cz, d) => { S.eggs.onCell(cx, cz, d); S.traffic.onCell(cx, cz, d); },
      onCellFree: (cx, cz, d) => S.eggs.onCellFree(cx, cz, d),
      loadRadius: 118,
    });
    S.fx.module.ground = (x, z) => world.groundAt(x, z, 0);
    S.vcol = vehicleCollisions(ctx);                           // chocs voiture contre voiture : dans le module (dégâts, rebond, explosion en chaîne)
    ctx.events.on('vehicle:collision', (e) => { const rel = e.relSpeed || 0; e.a.lastHitBy = e.b; e.b.lastHitBy = e.a; S.onVehicleHit(e.a, e.b, rel); const law = e.a.team === 'law' ? e.a : e.b.team === 'law' ? e.b : null, pl = e.a.isPlayer ? e.a : e.b.isPlayer ? e.b : null; if (law && pl && rel > 4) S.hurt(pl, (rel - 4) * 1.2, law); if (pl) S.shake(Math.min(0.8, rel / 20)); });
    ctx.events.on('vehicle:crash', (e) => { if (e.vehicle.isPlayer) S.shake(Math.min(0.8, e.impulse / 22)); });
    stage = createStage(ctx);
    garage = createGarage(S, stage);
    screens = createScreens(S, stage);
    S.mapScreen = createMapScreen(S); S.destMark = createDest(S); S.dest = null;
    S.onPlayerDeath = (why) => { if (S.mode !== 'play') return; S.mode = 'dying'; deadT = 2.0; S.deathWhy = why; S.shake(0.9); };
    S.camFocus.x = START.x; S.camFocus.z = START.z;
    ctx.ui.hud.set('cash', S.save.cash);
    showTitle();
  },

  update(dt) {
    T += dt;
    garage.tick(dt);
    if (S.mode === 'title') { titleA += dt * 0.08; S.camFocus.x = START.x + Math.cos(titleA) * 30; S.camFocus.z = START.z + Math.sin(titleA) * 30; world.update(S.camFocus.x, S.camFocus.z); camera(dt); sky.update(dt); sky.follow(ctx.camera.position); return; }
    if (S.mode === 'loading') { world.update(S.camFocus.x, S.camFocus.z); const st = world.streamer.stats; ctx.ui.loading.progress(Math.min(1, st.built / 14)); camera(dt); if (world.loaded(START.x, START.z) && st.pending <= 2 && st.built >= 6) beginPlay(); sky.update(dt); sky.follow(ctx.camera.position); return; }
    if (S.mode === 'menu') { camera(dt); sky.follow(ctx.camera.position); return; }
    const playing = S.mode === 'play';
    if (playing) {
      S.run.time += dt; S.run.score += dt * 2;                           // le score monte avec le temps (et avec chaque explosion : voir hub.js)
      if (S.protect) {                                                  // départ : voiture quasi incassable jusqu'à l'arrivée de la police
        if (!S.policeSeen) for (const c of S.vehicles) if (c.team === 'law' && !c.destroyed && !c.fly && Math.hypot(c.x - S.camFocus.x, c.z - S.camFocus.z) < 85) { S.policeSeen = true; break; }
        if (S.policeSeen || S.run.time > 150) { S.protect = false; ctx.ui.toast('La police est là : ta voiture n\'est plus protégée !', { kind: 'bad', duration: 3500 }); }
      }
    }
    // ---- entrées ----
    const i = ctx.input;
    if (playing) {
      if (i.pressed('interact')) S.player.interact();
      if (i.pressed('repair')) S.player.useRepair();
      if (i.pressed('map')) openMap();
      if (i.pressed('camera')) S.cam.zoom = ((S.cam.zoom || 0) + 1) % 3;
      S.player.update(dt);
    }
    // ---- IA ----
    if (playing) { S.ramps.update(dt); S.traffic.update(dt); S.police.update(dt, T); S.wanted.update(dt); S.arrest.update(dt); }
    else S.police.proj.update(dt);
    // ---- physique (module common/vehicles : conduite, dégâts, flammes) ----
    const list = S.vehicles.slice();
    for (const v of list) {
      if (v.dead) continue;
      v.hitCd -= dt; if (v.hitCd < 0) v.hitCd = 0;
      if (v.slipT > 0) v.slipT -= dt;
      if (v.isPlayer) {                                                 // protection de départ, bouclier et boost de vitesse des caisses, pneus crevés
        v.invulnerable = !!S.save.spectator || !!S.protect || S.boost.shield > 0;
        v.perfK = (v.baseK || PERF) * (S.boost.speed > 0 ? S.boost.speedK : 1) * (v.slipT > 0 ? 0.65 : 1);
      }
      const c = v.ctrl; if (v.destroyed) { c.throttle = 0; c.steer = 0; c.handbrake = false; c.nitro = false; }
      S.wif.cur = v; const st = v.isPlayer && S.stunt;
      v.step(dt, st ? st.air.filter(c) : c); S.wif.cur = null;
      if (st) { st.air.update(dt, c); st.tracker.update(dt); }
      if (v.isPlayer) track(S, v, dt);
      if (!v.fly && !v.destroyed && v.state.onGround && S.wif.surface(v.x, v.z) === 'water') S.hurt(v, 22 * dt, null);
      S.grid.update(v, v.x, v.z);
    }
    S.vcol.update(dt);
    for (const v of list) if (!v.dead && !v.fly && (Math.abs(v.vx) + Math.abs(v.vz) > 3) && !(v.team === 'law' && S.peds.length === 0)) collidePeds(S, v);
    for (const p of S.peds.slice()) { if (p.hitCd > 0) p.hitCd -= dt; if (p.state !== 'fly') syncPed(S, p, dt); }
    if (S.player.person && S.player.person.hitCd === undefined) S.player.person.hitCd = 0;
    S.crowd.update(dt);
    // ---- systèmes ----
    S.fx.update(dt); S.econ.update(dt);
    if (playing) {
      S.pick.update(dt, T); S.rescue.update(dt); S.target.update(dt); S.airdrop.update(dt); S.destMark.update(); S.eggs.update(dt, T); S.eggs.tick(dt); S.missions.tick(dt);
      secT += dt; if (secT >= 1) { secT = 0; const f = S.camFocus; S.run.biomes.add(biomeOf(Math.floor(f.x / CELL), Math.floor(f.z / CELL)).id); S.run.maxWanted = Math.max(S.run.maxWanted, S.wanted.level); }
      // fin de séquence « chaînes » trop vieilles
      if (S.chains.size > 40) for (const [k, c] of S.chains) if (S.run.time - c.t > 6) S.chains.delete(k);
    }
    if (S.mode === 'dying') { deadT -= dt; if (deadT <= 0) endRun(); }
    // ---- monde, caméra, HUD ----
    const fo = S.player.vehicle || S.player.person;
    if (fo) { S.camFocus.x = fo.x; S.camFocus.z = fo.z; S.camFocus.y = fo.y; }
    const sp = S.player.vehicle ? S.player.vehicle : null;
    (S.xray ||= createXray(ctx.THREE)).follow(sp && !sp.fly ? sp : null);
    world.update(S.camFocus.x, S.camFocus.z, sp ? -Math.sin(sp.yaw) : 0, sp ? -Math.cos(sp.yaw) : -1);
    camera(dt);
    sky.update(dt); sky.follow(ctx.camera.position);
    hud(dt);
  },
});

// ---------------------------------------------------------------- carte
function openMap() {
  if (S.mode !== 'play') return;
  S.mode = 'menu';
  const back = () => { if (S.mode === 'menu') S.mode = 'play'; };
  S.mapScreen.open(back, () => { screens.showMissions(back); });
}

// ---------------------------------------------------------------- flux
function showTitle() {
  ctx.noPause = false;
  S.mode = 'title'; ctx.ui.hud.unmount(); sky.setTime && 0;
  S.camFocus.x = START.x; S.camFocus.z = START.z;
  screens.showTitle({
    play: () => { screens.hideTitle(); startRun(); },
    garage: () => { screens.hideTitle(); garage.openVehicles({ onPlay: () => { startRun(); }, onBack: showTitle }); },
    chars: () => { screens.hideTitle(); garage.openCharacters({ onBack: showTitle }); },
    missions: () => { screens.showMissions(() => {}); },
    eggs: () => { screens.showEggs(() => {}); },
    settings: () => ctx.ui.settings.open(),
    quit: () => ctx.quitToMenu(),
  });
}

function clearAll() {
  S.player.cleanup(); S.traffic.clear(); S.police.clear(); S.pick.clear(); S.fx.clear();
  for (const v of S.vehicles.slice()) removeVehicle(S, v);
  for (const p of S.peds.slice()) removePed(S, p);
  S.chains.clear(); S.wanted.clear(); S.eggs.reset();
}

function startRun() {
  ctx.noPause = false;
  clearAll(); S.destMark.clear(); S.rescue.clear(); S.target.clear(); S.airdrop.clear(); S.ramps.clear(); S.arrest.clear(); S.protect = true; S.policeSeen = false; S.kills = []; S.mode = 'loading'; S.run = S.newRun(); S.items.repair = Math.max(1, Math.min(3, S.save.repairKits || 1));
  S.camFocus.x = START.x; S.camFocus.z = START.z; S.missions.resetRun(); secT = 0; lastAct = lastSlots = '';
  ctx.ui.loading.show('Chargement du monde…');
}

function beginPlay() {
  ctx.ui.loading.hide();
  S.applyPerk();
  S.player.spawn(START.x, START.z, START.yaw);
  S.mode = 'play'; S.save.stats.runs++;
  ctx.ui.hud.mount('arcade'); ctx.ui.hud.set('cash', S.save.cash); ctx.ui.hud.set('score', 0); ctx.ui.hud.set('wanted', 0);
  ctx.ui.hud.set('minimap', minimap);
  ctx.ui.hud.set('hint', 'Fonce ! Et monte sur un camion-benne par l\'arrière pour sauter.');
  setTimeout(() => ctx.ui.hud.set('hint', ''), 9000);
  if (!document.querySelector('.ar-slotcap')) { const c = document.createElement('div'); c.className = 'ar-slotcap'; c.innerHTML = '<b>1</b> NITRO (Tab ou Maj) &nbsp; <b>A</b> AUTO &nbsp; <b>2</b> KIT DE SOIN (R)'; document.getElementById('rw-ui').append(c); }
}

function endRun() {
  S.mode = 'over'; ctx.noPause = true;
  const r = S.run, record = r.score > S.save.best; if (record) S.save.best = r.score; S.save.stats.time += r.time;
  S.save.repairKits = Math.max(1, S.items.repair);
  ctx.save.set('p', S.save); ctx.save.flush && ctx.save.flush();
  S.player.cleanup(); ctx.ui.hud.unmount(); S.airdrop.clear(); S.arrest.clear(); for (const q of ['.ar-slotcap', '.ar-boost']) { const n = document.querySelector(q); if (n) n.remove(); }
  screens.gameOver({ title: S.deathWhy || 'Fin de partie', score: r.score, cash: r.cash, destroyed: r.destroyed, time: r.time, maxWanted: r.maxWanted, record }, {
    again: () => startRun(),
    garage: () => garage.openVehicles({ onPlay: () => startRun(), onBack: showTitle }),
    title: showTitle,
  });
}

// ---------------------------------------------------------------- caméra isométrique
function camera(dt) {
  const c = S.cam, f = S.camFocus, v = S.player.vehicle, e = v || S.player.person;
  let tx = f.x, tz = f.z, dist = 58;
  if (e && S.mode !== 'title') { const lead = Math.min(10, Math.hypot(e.vx, e.vz) * 0.28); const sp = Math.hypot(e.vx, e.vz) || 1; tx += e.vx / sp * lead; tz += e.vz / sp * lead; dist = (v ? 58 + Math.min(16, Math.abs(v.speed) * 0.35) : 44); }
  if (S.mode === 'title') dist = 80;
  const k = Math.min(1, 5 * dt);
  c.x += (tx - c.x) * k; c.z += (tz - c.z) * k; c.d += (dist * [1, 0.8, 1.25][S.cam.zoom || 0] - c.d) * Math.min(1, 2 * dt);
  c.shake = Math.max(0, c.shake - dt * 2.2);
  const sx = (Math.random() - 0.5) * c.shake * 1.6, sz = (Math.random() - 0.5) * c.shake * 1.6, ty = (e && !S.player.vehicle ? 0 : (v ? v.y * 0.6 : 0));
  const cam = ctx.camera, cosT = Math.cos(c.tilt), sinT = Math.sin(c.tilt);
  cam.position.set(c.x + c.sin * cosT * c.d + sx, ty + sinT * c.d, c.z + c.cos * cosT * c.d + sz);
  cam.lookAt(c.x + sx, ty, c.z + sz);
}

// ---------------------------------------------------------------- HUD
function minimap(g, w, h) {
  const p = S.player.pos(), c = S.cam.cos, sn = S.cam.sin, s = 2.2, step = 4;
  g.fillStyle = '#2f3a34'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const mx = (x + step / 2 - w / 2) * s, my = (y + step / 2 - h / 2) * s;
    const X = p.x + c * mx + sn * my, Z = p.z - sn * mx + c * my, r = roadAt(X, Z);
    g.fillStyle = r ? (r.half > 8 ? '#e9c46a' : '#c9ced4') : isWater(X, Z) ? '#2a6f97' : biomeColor(X, Z);
    g.fillRect(x, y, step, step);
  }
  const dot = (x, z, col, sz = 3) => {
    const dx = x - p.x, dz = z - p.z, px = (c * dx - sn * dz) / s + w / 2, py = (sn * dx + c * dz) / s + h / 2;
    if (px < 2 || py < 2 || px > w - 2 || py > h - 2) return; g.fillStyle = col; g.fillRect(px - sz / 2, py - sz / 2, sz, sz);
  };
  for (const v of S.vehicles) if (v.team === 'law' && !v.destroyed) dot(v.x, v.z, ((T * 4) | 0) % 2 ? '#e24b4b' : '#4a6cf0', 4);
  const b = S.pick.beacon(); if (b) dot(b.x, b.z, '#fad24c', 6);
  const tg = S.target.target(); if (tg) dot(tg.x, tg.z, '#f08a2b', 6);
  for (const t of S.ramps.list) dot(t.x, t.z, '#f08a2b', 4);
  const ad = S.airdrop.target(); if (ad) dot(ad.x, ad.z, '#fad24c', 6);
  const rs = S.rescue.target(); if (rs) dot(rs.x, rs.z, rs.kind === 'fetch' ? '#65d69a' : '#e24b4b', 6);
  if (S.dest) { const dx = S.dest.x - p.x, dz = S.dest.z - p.z, mx = (c * dx - sn * dz) / s, my = (sn * dx + c * dz) / s, m = Math.max(Math.abs(mx), Math.abs(my), 1), k = Math.min(1, (w / 2 - 6) / m); g.fillStyle = '#e24b4b'; g.fillRect(w / 2 + mx * k - 4, h / 2 + my * k - 4, 8, 8); }
  g.fillStyle = '#fff'; g.fillRect(w / 2 - 2.5, h / 2 - 2.5, 5, 5);
}
const biomeColor = (x, z) => ({ city: '#8f8a7a', suburb: '#5f8f4f', country: '#4f8a3f', desert: '#a98852', snow: '#dfe8ee', port: '#7f8a8c', sea: '#2a6f97' }[biomeOf(Math.floor(x / CELL), Math.floor(z / CELL)).id] || '#444');

function hud(dt) {
  const h = ctx.ui.hud, v = S.player.vehicle, p = S.player.person;
  h.set('score', S.run.score); h.set('wanted', { level: S.wanted.level, searching: S.wanted.sinceCrime > 4 && S.police.nearestDist() > 60 });
  if (v) { h.set('health', Math.max(0, v.hp / v.maxHp)); h.set('speed', Math.round(Math.abs(v.speed) * 3.6)); h.set('nitro', v.nitro); }
  else if (p) { h.set('health', Math.max(0, p.hp / S.player.maxHp)); h.set('speed', null); }
  const slots = JSON.stringify([v ? Math.round((1 - v.nitro) * 20) : 20, S.items.repair]);
  if (slots !== lastSlots) { lastSlots = slots; h.set('slots', [{ icon: 'bolt', cooldown: v ? 1 - v.nitro : 1 }, { icon: 'heart', count: S.items.repair, cooldown: S.items.repair ? 0 : 1 }]); }
  let act = '';
  if (v && v.def.armed) act = 'fire';                                 // pas de bouton « sortie » : E / interagir au clavier
  if (act !== lastAct) { lastAct = act; h.set('action', act ? { icon: act, onPress: () => (act === 'fire' ? S.player.fire() : S.player.interact()) } : null); }
}
