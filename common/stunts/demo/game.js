// Démo « cascades » : le tracker, l'aide de pilotage en l'air et le HUD branchés sur un vrai véhicule de common/vehicles.
// Commandes : Z/S accélérer-freiner · Q/D tourner · Espace frein à main · Maj nitro · E sauter (Goofy, Arcade)
//   en l'air : S = saut en arrière · Q/D = tonneau · Espace + Q/D = vrille · Espace + Z = saut en avant
//   R = recommencer l'élan · N = rampe suivante · G = repère de trajectoire · + / − = hauteur de la rampe · pilote automatique : ?auto=all (ou le nom d'une cascade)
import { defineGame } from '../../core/index.js';
import { createSky } from '../../sky/index.js';
import { createVehicle } from '../../vehicles/index.js';
import { createFx } from '../../fx/index.js';
import { createStuntTracker, createAirControl, createStuntHud, createRampGuide, planRamp, runUpDistance } from '../index.js';

const Q = new URLSearchParams(location.search);
const GAME = ['libre', 'goofy', 'arcade'].includes(Q.get('game')) ? Q.get('game') : 'goofy';
const PHYSICS = Q.get('physics') || { libre: 'realistic', goofy: 'goofy', arcade: 'arcade' }[GAME];
const STYLE = { libre: 'lowpoly', goofy: 'lowpoly', arcade: 'voxel' }[GAME];
const AUTO = Q.get('auto');
const SIDE = Q.get('view') === 'side';       // vue de profil fixe : montre la rampe, la trajectoire prévue et la case d'atterrissage

// Rampes : zs = pied (bas), L = longueur, H = hauteur au bout. Le véhicule roule vers −Z.
const RAMPS = [{ zs: -500, L: 14, H: 2.8, w: 10 }, { zs: -1000, L: 18, H: 6.5, w: 10 }, { zs: -1500, L: 20, H: 9, w: 10 }, { zs: -2000, L: 20, H: 13, w: 12 }];
const RUN_UP = 170, ROAD_HALF = 7;
// Pilote automatique : commandes en l'air selon la rotation déjà faite (degrés). On lâche la commande un peu avant l'angle visé :
// la rotation gagne encore vitesse ÷ réactivité radians après ça (config.air), d'où `lead`.
const lead = (rate) => (rate / tracker.config.air.response) * 57.3;
const SCENARIOS = {
  jump: { ramp: 0 },
  twowheels: { ramp: 1, air: (r) => ({ steer: Math.abs(r.roll) < Math.max(8, 56 - lead(tracker.config.air.rollRate)) ? 1 : 0 }) },
  backflip: { ramp: 3, air: (r) => ({ throttle: r.pitch < 340 - lead(tracker.config.air.pitchRate) ? -1 : 0 }) },
  frontflip: { ramp: 3, air: (r) => { const on = r.pitch > -(340 - lead(tracker.config.air.pitchRate)); return { throttle: on ? 1 : 0, handbrake: on }; } },
  combo: { ramp: 3, air: (r) => (r.pitch < 340 - lead(tracker.config.air.pitchRate) ? { throttle: -1 } : Math.abs(r.yaw) < 175 - lead(tracker.config.air.yawRate) ? { steer: 1, handbrake: true } : {}) },
  roll: { ramp: 3, air: (r) => ({ steer: Math.abs(r.roll) < 340 - lead(tracker.config.air.rollRate) ? 1 : 0 }) },
  spin: { ramp: 3, air: (r) => (Math.abs(r.yaw) < 345 - lead(tracker.config.air.yawRate) ? { steer: 1, handbrake: true } : {}) },
  bail: { ramp: 2, air: (r) => ({ throttle: r.pitch < 150 - lead(tracker.config.air.pitchRate) ? -1 : 0 }) },
};
const ORDER = ['jump', 'twowheels', 'backflip', 'frontflip', 'combo', 'roll', 'spin', 'bail'];

let ctx, sky, fx, v, tracker, air, hud, guide, panel, ctl = { throttle: 0, steer: 0, handbrake: false, nitro: false, jump: false };
let cash = 0, clock = 0, rampIdx = 0, scen = null, scenI = -1, nextAt = 0, runStart = 0, panelT = 0, lastPanel = '';
const cool = {}, rampMeshes = [], plans = [], log = [], cam = { x: 0, y: 6, z: 12 };

const rampAt = (x, z) => { for (const r of RAMPS) if (Math.abs(x) < r.w / 2 && z <= r.zs && z > r.zs - r.L) return r.H * (r.zs - z) / r.L; return 0; };
const world = { groundAt: (x, z) => rampAt(x, z), blocked: () => false, surface: (x) => (Math.abs(x) < ROAD_HALF ? 'road' : 'grass') };

function rampGeometry(THREE, r) {                              // rampe = prisme triangulaire (pente vers −Z, face arrière verticale)
  const hw = r.w / 2, ze = r.zs - r.L, A = [-hw, 0, r.zs], B = [hw, 0, r.zs], C = [-hw, 0, ze], D = [hw, 0, ze], E = [-hw, r.H, ze], F = [hw, r.H, ze];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([A, B, F, A, F, E, C, E, F, C, F, D, A, E, C, B, D, F].flat(), 3)); geo.computeVertexNormals();
  return geo;
}
function buildWorld(THREE) {
  const g = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(500, 3400), new THREE.MeshLambertMaterial({ color: 0x5d8f4c })); grass.rotation.x = -Math.PI / 2; grass.position.z = -1000; grass.receiveShadow = true; g.add(grass);
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const k = c.getContext('2d');   // route : bitume, bords blancs, tirets (dessinée, aucun fichier)
  k.fillStyle = '#4b4f55'; k.fillRect(0, 0, 64, 128); k.fillStyle = '#e8e4d4'; k.fillRect(2, 0, 3, 128); k.fillRect(59, 0, 3, 128); k.fillRect(30, 0, 4, 64);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3400 / 16); tex.magFilter = THREE.NearestFilter; tex.anisotropy = 4;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 3400), new THREE.MeshLambertMaterial({ map: tex })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, -1000); road.receiveShadow = true; g.add(road);
  const mat = new THREE.MeshLambertMaterial({ color: 0xe2b04a, side: THREE.DoubleSide });
  for (const r of RAMPS) { const m = new THREE.Mesh(rampGeometry(THREE, r), mat); m.castShadow = true; m.receiveShadow = true; g.add(m); rampMeshes.push(m); }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.8, 0.5), new THREE.MeshLambertMaterial({ color: 0xf4f2e9 }), 140), M = new THREE.Matrix4();
  for (let i = 0; i < 70; i++) for (const side of [-1, 1]) { M.makeTranslation(side * (ROAD_HALF + 1.6), 0.9, 100 - i * 50); posts.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), M); }
  posts.castShadow = true; g.add(posts);
  return g;
}

let speedTarget = 56;                 // vitesse visée à la lèvre : 200 km/h, ou ce que le véhicule peut tenir (calculé au démarrage)
function planFor(i, speed = speedTarget) { const r = RAMPS[i]; return planRamp({ speed, slope: r.H / r.L, length: r.L, vehicle: v, config: GAME }); }
function refreshGuide() {
  const r = RAMPS[rampIdx], p = planFor(rampIdx); plans[rampIdx] = p;
  guide.set(p, { x: 0, y: r.H, z: r.zs - r.L, yaw: 0, width: r.w });
}
function resizeRamp(i, dh) {
  const r = RAMPS[i]; r.H = Math.max(0.5, Math.min(30, r.H + dh));
  rampMeshes[i].geometry.dispose(); rampMeshes[i].geometry = rampGeometry(ctx.THREE, r);
  refreshGuide(); say(`Rampe ${i + 1} : ${r.L} m × ${fmt(r.H, 1)} m`);
}
function rampOfJump(e) { return RAMPS.findIndex((r) => Math.abs(e.z - (r.zs - r.L)) < 4 && Math.abs(e.x) < r.w / 2); }
function say(t) { log.unshift(t); if (log.length > 6) log.pop(); }
const fmt = (n, d = 0) => n.toFixed(d).replace('.', ',');

function startRun(ri, speed = 48) {
  rampIdx = (ri + RAMPS.length) % RAMPS.length;
  const r = RAMPS[rampIdx], s = v.state;
  v.reset({ x: 0, z: r.zs + RUN_UP, y: 0, yaw: 0 });
  s.vx = 0; s.vz = -speed; s.speed = speed; s.yawVel = 0;
  tracker.reset(); air.reset(); runStart = clock; refreshGuide();
  cam.x = 0; cam.z = r.zs + RUN_UP + 12; cam.y = 6;
}

function nextScenario() {
  if (!AUTO) return;
  scenI = AUTO === 'all' ? (scenI + 1) % ORDER.length : 0;
  scen = SCENARIOS[AUTO === 'all' ? ORDER[scenI] : AUTO] || SCENARIOS.jump;
  startRun(scen.ramp);
}

function buildPanel() {
  panel = document.createElement('aside'); panel.id = 'sd-panel'; panel.className = 'rw-card';
  const links = ['libre', 'goofy', 'arcade'].map((g) => `<a class="rw-btn rw-btn--small${g === GAME ? '' : ' rw-btn--secondary'}" href="?game=${g}${AUTO ? '&auto=' + AUTO : ''}">${g}</a>`).join('');
  panel.innerHTML = `<h1>Cascades · ${GAME}</h1><div class="sd-row">${links}</div><pre class="sd-stats"></pre><pre class="sd-ramp"></pre><pre class="sd-log"></pre>` +
    '<div class="sd-help"><kbd>Z</kbd><kbd>S</kbd><kbd>Q</kbd><kbd>D</kbd> conduire · <kbd>E</kbd> sauter<br>En l’air : <kbd>S</kbd> arrière · <kbd>Q</kbd><kbd>D</kbd> tonneau · <kbd>Espace</kbd>+<kbd>Q</kbd>/<kbd>D</kbd> vrille · <kbd>Espace</kbd>+<kbd>Z</kbd> avant<br><kbd>R</kbd> élan · <kbd>N</kbd> rampe suivante · <kbd>G</kbd> repère · <kbd>+</kbd><kbd>−</kbd> hauteur</div>';
  if (Q.get('panel') === '0') panel.hidden = true;               // pour les captures
  document.body.appendChild(panel);
  panel.stats = panel.querySelector('.sd-stats'); panel.log = panel.querySelector('.sd-log'); panel.ramp = panel.querySelector('.sd-ramp');
}
function refreshPanel() {
  const st = tracker.stats, m = st.money;
  const txt = `Argent gagné : ${m.total} $\n  sauts ${m.jump} · tricks ${m.trick} · route ${m.distance}\nRoute : ${fmt(st.distanceRoad / 1000, 2)} km (hors route : ${fmt((st.distanceAll - st.distanceRoad) / 1000, 2)} km)\nSauts : ${st.jumps} (ratés ${st.bails}) · record ${fmt(st.bestJump)} m`;
  const l = log.join('\n');
  if (txt !== panel.stats.textContent) panel.stats.textContent = txt;
  const p = plans[rampIdx], r = RAMPS[rampIdx];
  const rt = p ? `Rampe ${rampIdx + 1} : ${r.L} × ${fmt(r.H, 1)} m (${fmt(p.angleDeg)}°)\nprévu à ${fmt(speedTarget * 3.6)} km/h : ${fmt(p.distance)} m · ${fmt(p.airTime, 1)} s\ntricks : ${Object.keys(p.tricks).filter((k) => p.tricks[k].ok).join(', ') || 'aucun'}` : '';
  if (rt !== panel.ramp.textContent) panel.ramp.textContent = rt;
  if (l !== lastPanel) { lastPanel = l; panel.log.textContent = l; }
}

export default defineGame({
  id: 'stunts-demo', title: 'Cascades', saveSchema: 1,
  bindings: { accelerate: ['z', 'w', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'a', 'ArrowLeft'], right: ['d', 'ArrowRight'], handbrake: [' '], nitro: ['Shift'], jump: ['e'], reset: ['r'], next: ['n'], guide: ['g'], higher: ['+', '=', 'PageUp'], lower: ['-', 'PageDown'], pause: ['Escape', 'p'] },
  async init(c) {
    ctx = c; const THREE = ctx.THREE;
    if (Q.get('quality')) ctx.perf.setQuality(Q.get('quality'));
    document.body.dataset.theme = GAME;
    sky = createSky(ctx, { style: 'realistic', startHour: +(Q.get('hour') || 16), weather: 'clear', dayLengthSec: 100000 });
    ctx.scene.add(buildWorld(THREE));
    fx = createFx(ctx); fx.ground = (x, z) => world.groundAt(x, z);
    v = createVehicle(ctx, { model: Q.get('model') || 'sport', style: STYLE, physics: PHYSICS, detail: 'normal', halos: true, world });
    { const ru = runUpDistance(v.P, 56); speedTarget = ru.reachable ? 56 : Math.floor(ru.topSpeed * 0.96); }   // l'élan que ce véhicule peut vraiment atteindre
    // ---- les cascades : trois lignes de plus que n'importe quel jeu ----
    tracker = createStuntTracker(v, { config: GAME, events: ctx.events });   // préréglage du jeu ; `events` : suit world:rebase tout seul
    air = createAirControl(v, { config: GAME });                              // facultatif : fait tourner la caisse en l'air
    hud = createStuntHud(ctx, tracker, { banknotes: Q.get('banknotes') !== '0' });                  // compteur de longueur de saut, tricks, gain
    guide = createRampGuide(ctx, { visible: Q.get('guide') === '1' || (!AUTO && Q.get('guide') !== '0') });   // repère de trajectoire et de réception
    // ---- branchement jeu : l'argent gagné va dans le compteur du HUD (et, dans un vrai jeu, dans ctx.save) ----
    tracker.on('money', (e) => { cash += e.amount; ctx.ui.hud.set('cash', cash); });
    let lip = null;
    tracker.on('jump', (e) => { say(`Décollage à ${fmt(e.speed * 3.6)} km/h`); const i = rampOfJump(e); lip = { ramp: i, speed: e.speed, plan: i >= 0 ? planFor(i, e.speed) : null }; });
    tracker.on('trick', (e) => say(`Trick : ${e.label} (+${e.points} pts${e.pending ? '' : ', au sol'})`));
    tracker.on('land', (e) => {
      const pl = lip && lip.plan, cmp = pl ? ` · prévu ${fmt(pl.distance)} m (${e.distance >= pl.distance ? '+' : '−'}${fmt(Math.abs(e.distance - pl.distance) / pl.distance * 100)} %)` : '';
      say(`Saut : ${fmt(e.distance)} m · ${fmt(e.airTime, 1)} s${cmp} · ${e.clean ? 'propre' : 'RATÉ'} → +${e.money} $ (saut ${e.jumpMoney}, tricks ${e.trickMoney}${e.combo > 1 ? ', combo ×' + fmt(e.comboMult, 2) : ''}${e.farm < 1 ? ', enchaîné ×' + fmt(e.farm, 2) : ''})`);
      panel.dataset.last = JSON.stringify({ n: tracker.stats.jumps, distance: e.distance, airTime: e.airTime, height: e.height, impact: e.impact, tilt: e.tilt, clean: e.clean, bail: e.bail, tricks: e.tricks.map((t) => `${t.type}:${t.count}`), trickPoints: e.trickPoints, combo: e.combo, comboMult: e.comboMult, farm: e.farm, money: e.money, jumpMoney: e.jumpMoney, trickMoney: e.trickMoney, ramp: lip ? lip.ramp : -1, lipSpeed: lip ? lip.speed : 0, predicted: pl ? { distance: pl.distance, airTime: pl.airTime, vy: pl.vy } : null, preset: GAME });
      if (e.bail) v.damage({ point: v.group.position.clone(), normal: new THREE.Vector3(0, 1, 0), impulse: 14 });   // raté : au jeu de décider des dégâts
      if (AUTO) nextAt = clock + 3.6;
    });
    ctx.scene.add(guide.group);
    ctx.ui.hud.mount(GAME); ctx.ui.hud.set('cash', 0);
    ctx.ui.hud.set('biome', { name: 'Piste d’essai', mode: 'Cascades' });
    buildPanel();
    ctx.camera.near = 0.1; ctx.camera.updateProjectionMatrix();
    if (AUTO) nextScenario(); else { v.place(0, 0, 0); refreshGuide(); }
  },
  update(dt) {
    clock += dt;
    const i = ctx.input, s = v.state;
    // antirebond : plusieurs pas fixes peuvent tomber dans la même image (machine lente), « enfoncé » serait alors vu à chaque pas
    const edge = (n) => { if (!i.pressed(n) || clock < (cool[n] || 0)) return false; cool[n] = clock + 0.3; return true; };
    if (edge('reset')) startRun(rampIdx); if (edge('next')) startRun(rampIdx + 1);
    if (edge('guide')) guide.setVisible(!guide.visible);
    if (edge('higher')) resizeRamp(rampIdx, 0.5); if (edge('lower')) resizeRamp(rampIdx, -0.5);
    if (AUTO) {
      ctl.throttle = s.speed < speedTarget ? 1 : 0; ctl.nitro = false; ctl.handbrake = false; ctl.jump = false;      // élan constant ≈ 200 km/h
      ctl.steer = Math.max(-1, Math.min(1, 2.2 * (s.yaw - 0.02 * s.x)));          // reste au milieu de la route
      if (tracker.airborne) { const a = scen && scen.air ? scen.air(tracker.state.rotation) : {}; ctl.throttle = a.throttle || 0; ctl.steer = a.steer || 0; ctl.handbrake = !!a.handbrake; }
      if ((nextAt && clock >= nextAt) || clock - runStart > 30) { nextAt = 0; nextScenario(); }
    } else {
      ctl.throttle = (i.down('accelerate') ? 1 : 0) - (i.down('brake') ? 1 : 0); ctl.steer = i.axis('left', 'right');
      ctl.handbrake = i.down('handbrake'); ctl.nitro = i.down('nitro'); ctl.jump = i.pressed('jump');
      if (s.z < -2300) startRun(0);
    }
    v.step(dt, air.filter(ctl)); // 1. la physique du véhicule (commandes de conduite neutralisées pendant une cascade)
    air.update(dt, ctl);        // 2. (facultatif) la rotation de cascade en l'air
    tracker.update(dt);         // 3. le suivi : jamais avant les deux autres
    fx.update(dt);
    ctx.ui.hud.set('speed', Math.abs(s.speed) * 3.6);
    if (SIDE && plans[rampIdx]) {
      const r = RAMPS[rampIdx], p = plans[rampIdx], mid = r.zs - r.L - p.distance * 0.5, off = 0.58 * p.distance + 12;   // assez loin pour voir de la rampe à la case d'atterrissage
      ctx.camera.position.set(r.w / 2 + off, r.H * 0.4 + 5, mid);
      ctx.camera.lookAt(0, r.H * 0.5 + p.apexAboveLip * 0.5 + off * 0.23, mid);                                              // on vise plus haut : l'action reste sous l'affichage
    } else {
      // caméra de poursuite (sans suivre la rotation de la caisse)
      const k = Math.min(1, dt * 9), bx = s.x + Math.sin(s.yaw) * 12, bz = s.z + Math.cos(s.yaw) * 12;
      cam.x += (bx - cam.x) * k; cam.z += (bz - cam.z) * k; cam.y += (s.y + 4.2 - cam.y) * Math.min(1, dt * 6);
      ctx.camera.position.set(cam.x, cam.y, cam.z); ctx.camera.lookAt(s.x, s.y + 3.4, s.z);         // la voiture reste dans le bas de l'image, sous l'affichage
    }
    sky.update(dt); sky.follow({ x: s.x, y: 0, z: s.z });
    panelT += dt; if (panelT > 0.25) { panelT = 0; refreshPanel(); }
  },
});
