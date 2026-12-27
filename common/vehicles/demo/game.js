// Démo « garage » : choisis un véhicule (◀ ▶), abîme-le, enflamme-le, fais-le exploser, passe en vue intérieure, suspends le sapin, conduis-le.
// Commandes : Z/S avancer-reculer · Q/D tourner · Espace frein à main · Maj nitro · C changer de caméra (arrière → intérieur) · R réparer · X choc · B explosion
//             armes (après « Armer niv. 1 ») : F mitrailleuse · G roquettes · H canon · T recharger ; en l'air : Z/S saut périlleux, Q/D tonneau
// Adresse : ?model=sport · ?style=voxel · ?physics=goofy|realistic|explore · ?source=code (modèles en code seulement) · ?hour=18 · ?quality=low
// Terrain : route au centre, herbe, SABLE à droite (x > 20), NEIGE à gauche (x < −20) : l'adhérence, la vitesse et le freinage changent.
import { defineGame } from '../../core/index.js';
import { createSky } from '../../sky/index.js';
import { createVehicle, listVehicles, createTrafficPicker, makeFir, preloadVehicles, vehicleCollisions } from '../index.js';
import { createPerson, createCrowd } from '../../people/index.js';
import { createFx } from '../../fx/index.js';

const Q = new URLSearchParams(location.search);
const CARS = listVehicles();
const PHYS = ['arcade', 'realistic', 'explore', 'goofy'];
let ctx, sky, fx, crowd, world, v, ui, info, picker;
let idx = Math.max(0, CARS.findIndex((c) => c.id === Q.get('model'))), style = Q.get('style') || null, phys = Q.get('physics') || 'arcade';
let view = 0, fir = null, firOn = false, cop = null, copTimer = 0, srcMode = Q.get('source') || 'auto', glbMsg = 'modèles Quaternius : chargement…';
const walls = [], statics = [], parked = [], walkers = [];
const cam = { x: 0, y: 4, z: 8 };

// ---- terrain d'essai : sol, murs, rampe ----
function buildWorld(THREE) {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: 0x5d8f4c })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 600), new THREE.MeshLambertMaterial({ color: 0x4b4f55 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; g.add(road);
  for (const [x0, x1, col] of [[20, 70, 0xe3cf93], [-70, -20, 0xf2f5f8]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 80), new THREE.MeshLambertMaterial({ color: col })); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, 0.03, -20); p.receiveShadow = true; g.add(p); }
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xb9b2a2 });
  const wall = (x, z, w, d, h = 3) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat); m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; g.add(m); walls.push({ x, z, hw: w / 2, hd: d / 2 }); };
  wall(0, -140, 60, 2); wall(-30, -110, 2, 60); wall(30, -110, 2, 60); wall(14, -30, 4, 4); wall(-12, -45, 6, 3);
  const rampMat = new THREE.MeshLambertMaterial({ color: 0xe2b04a });
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 14), rampMat); ramp.position.set(0, 1.18, -80); ramp.rotation.x = 0.17; ramp.castShadow = true; g.add(ramp);
  return g;
}
const RAMP = { x0: -5, x1: 5, z0: -87, z1: -73 };       // montée de 0 à 2,4 m sur 14 m (pente 0,17) puis retombée franche
world = {
  surface(x, z) { if (Math.abs(x) < 7) return 'road'; if (z > -60 && z < 20) { if (x > 20 && x < 70) return 'sand'; if (x < -20 && x > -70) return 'snow'; } return 'grass'; },
  groundAt(x, z) { return x > RAMP.x0 && x < RAMP.x1 && z > RAMP.z0 && z < RAMP.z1 ? (RAMP.z1 - z) / (RAMP.z1 - RAMP.z0) * 2.4 : 0; },
  blocked(x, z, r, alt) {
    if (alt > 2.2) return false;
    for (const w of walls) {                                       // cercle contre rectangle : renvoie la normale (de l'obstacle vers le véhicule)
      const cx = Math.max(w.x - w.hw, Math.min(x, w.x + w.hw)), cz = Math.max(w.z - w.hd, Math.min(z, w.z + w.hd)), dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) { const d = Math.sqrt(d2); return d > 1e-4 ? { nx: dx / d, nz: dz / d } : { nx: x < w.x ? -1 : 1, nz: 0 }; }
    }
    for (const p of statics) { const dx = x - p.x, dz = z - p.z, rr = r + p.r; if (dx * dx + dz * dz < rr * rr) { const d = Math.hypot(dx, dz) || 1; return { nx: dx / d, nz: dz / d }; } }
    return false;
  },
};

function button(label, fn) { const b = document.createElement('button'); b.textContent = label; b.style.cssText = 'margin:2px;padding:4px 8px;font:13px sans-serif;cursor:pointer'; b.addEventListener('click', (e) => { fn(); b.blur(); e.stopPropagation(); }); ui.appendChild(b); return b; }

function spawn(keepPos) {
  const old = v, st = old && keepPos ? { x: old.state.x, z: old.state.z, yaw: old.state.yaw } : { x: 0, z: 0, yaw: 0 };
  if (old) { old.setView('exterior'); old.dispose(); }
  const c = CARS[idx];
  v = createVehicle(ctx, { model: c.id, style: style || undefined, physics: phys, source: srcMode, detail: 'high', halos: true, world, variant: Q.get('variant') || undefined, breakdown: Q.get('breakdown') === '1' });
  v.place(st.x, st.z, st.yaw); v.setHeadlights(sky.phase !== 'day' && sky.phase !== 'noon');
  if (firOn) { fir = makeFir(ctx); v.interior.hang(fir); }
  view = 0;
}
function hit(kind) {
  if (!v) return;
  const d = v.dims, s = v.state;
  const local = { front: [0, d.height * 0.45, d.zFront], side: [d.width / 2, d.height * 0.45, (d.zFront + d.zBack) / 2 - 0.4], big: [0, d.height * 0.45, d.zFront] }[kind];
  const nrm = { front: [0, 0, 1], side: [-1, 0, 0], big: [0, 0, 1] }[kind];
  v.group.updateMatrixWorld(true);
  const p = v.group.localToWorld(new ctx.THREE.Vector3(...local)), n = new ctx.THREE.Vector3(...nrm).applyQuaternion(v.group.quaternion);
  v.damage({ point: p, normal: n, impulse: kind === 'big' ? 26 : 13, hp: kind === 'big' ? true : false });
}

export default defineGame({
  id: 'vehicles-demo', title: 'Garage', saveSchema: 1,
  bindings: { fire: ['f'], fire2: ['g'], fire3: ['h'], reload: ['t'], accelerate: ['z', 'w', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'a', 'ArrowLeft'], right: ['d', 'ArrowRight'], handbrake: [' '], nitro: ['Shift'], camera: ['c'], repair: ['r'], crash: ['x'], boom: ['b'], pause: ['Escape', 'p'] },
  async init(c) {
    ctx = c; const THREE = ctx.THREE;
    if (Q.get('quality')) ctx.perf.setQuality(Q.get('quality'));
    sky = createSky(ctx, { style: 'realistic', startHour: +(Q.get('hour') || 10), weather: 'clear', dayLengthSec: 100000 });
    ctx.scene.add(buildWorld(THREE));
    fx = createFx(ctx); fx.ground = (x, z) => world.groundAt(x, z);
    crowd = createCrowd(ctx, { max: 12 });
    for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1; walkers.push({ id: crowd.add({ x: side * 9, z: -10 - i * 6, speed: 1.4 }), x: side * 9, z: -10 - i * 6, dir: i % 3 ? 1 : -1 }); }
    for (const [i, look] of ['cop', 'swat', 'civil', 'player'].entries()) { const p = createPerson(ctx, { look, variant: i + 2 }); p.group.position.set(-8 + i * 1.6, 0, 14); ctx.scene.add(p.group); walkers.push({ person: p }); if (look === 'cop') cop = p; }
    preloadVehicles(ctx, 'all').then((r) => { glbMsg = r.loaded.length + ' modèles Quaternius chargés' + (r.failed.length ? ' (' + r.failed.length + ' en secours)' : ''); if (style === 'lowpoly' && srcMode !== 'code') spawn(true); });
    spawn(false);
    picker = createTrafficPicker({ player: { model: CARS[idx].id, color: CARS[idx].color }, originals: true });
    for (let i = 0; i < 6; i++) {                                   // voitures garées : jamais le modèle ni la peinture du joueur
      const pk = picker.next(), pv = createVehicle(ctx, { model: pk.model, color: pk.color, detail: 'low', world });
      pv.place(-5 + (i % 2) * 10, -20 - i * 9, i % 2 ? 0.05 : -0.05); pv.step(1 / 60, {}); parked.push(pv);
    }
    // panneau
    ui = document.createElement('div'); ui.style.cssText = 'position:fixed;left:8px;top:8px;max-width:360px;background:#000a;color:#fff;padding:8px;border-radius:8px;font:13px sans-serif;z-index:20';
    info = document.createElement('div'); info.style.cssText = 'margin:2px 2px 6px'; ui.appendChild(info);
    button('◀', () => { idx = (idx + CARS.length - 1) % CARS.length; spawn(true); }); button('▶', () => { idx = (idx + 1) % CARS.length; spawn(true); });
    button('Style', () => { style = (style || CARS[idx].defaultStyle) === 'voxel' ? 'lowpoly' : 'voxel'; spawn(true); });
    button('Physique', () => { phys = PHYS[(PHYS.indexOf(phys) + 1) % 3]; spawn(true); });
    button('Modèle .glb / code', () => { srcMode = srcMode === 'code' ? 'auto' : 'code'; style = 'lowpoly'; spawn(true); });
    button('Choc avant', () => hit('front')); button('Choc côté', () => hit('side')); button('Gros choc', () => hit('big'));
    button('Explosion', () => v.explode()); button('Réparer tout', () => v.repair());
    button('Réparer pièces', () => { for (const w of ['wheels', 'parts', 'glass', 'paint', 'dents', 'fire']) v.fix(w); });
    button('Foncer sur une voiture', () => { const p = parked[(Math.random() * parked.length) | 0]; v.place(p.state.x + 25, p.state.z, Math.PI / 2); v.state.vx = -30; v.state.vz = 0; v.state.speed = 30; });
    button('Flammes', () => { v.damage({ point: v.group.position, normal: { x: 0, y: 0, z: 1 }, impulse: 4.5, force: true }); v.hp = v.maxHp * 0.3; v._R.refreshHealth(); });
    button('Vue intérieure', () => { view = view === 1 ? 0 : 1; v.setView(view ? 'interior' : 'exterior'); });
    button('Sapin', () => { firOn = !firOn; if (firOn) { fir = makeFir(ctx); v.interior.hang(fir); } else v.interior.unhang(); });
    button('Armer niv. 1', () => { for (const t of ['mitrailleuse', 'roquettes', 'canon', 'lames', 'pointes']) v.mountWeapon(t, { level: 1 }); });
    button('Améliorer armes', () => { for (const t of Object.keys(v.weapons)) v.upgradeWeapon(t); });
    button('Désarmer', () => { for (const t of Object.keys(v.weapons)) v.unmountWeapon(t); });
    button('Phares', () => v.setHeadlights(!v.headlights)); button('Gyrophares', () => { v.siren = !v.siren; });
    button('Passant touché', () => { if (cop) cop.play('dead', { cause: 'car', impulse: { x: 4, y: 7, z: -5 } }); });
    document.body.appendChild(ui);
    ctx.camera.near = 0.05; ctx.camera.updateProjectionMatrix();
  },
  update(dt) {
    const i = ctx.input, thr = (i.down('accelerate') ? 1 : 0) - (i.down('brake') ? 1 : 0);
    if (i.pressed('camera')) { view = view ? 0 : 1; v.setView(view ? 'interior' : 'exterior'); }
    if (i.pressed('repair')) v.repair(); if (i.pressed('crash')) hit('front'); if (i.pressed('boom')) v.explode();
    v.step(dt, { fire: i.down('fire'), fire2: i.down('fire2'), fire3: i.down('fire3'), reload: i.pressed('reload'), throttle: thr, steer: i.axis('left', 'right'), handbrake: i.down('handbrake'), nitro: i.down('nitro'), jump: i.pressed('camera') ? false : false });
    for (const p of parked) p.step(dt, {});
    vehicleCollisions(ctx).update(dt);                                   // chocs voiture contre voiture : les deux encaissent, les explosions touchent les voisines
    fx.update(dt); crowd.update(dt);
    for (const w of walkers) {
      if (w.person) { w.person.update(dt); continue; }
      w.z += w.dir * 1.4 * dt; if (w.z < -60 || w.z > -6) w.dir *= -1; crowd.set(w.id, w.x, 0, w.z, w.dir > 0 ? Math.PI : 0, 1.4);
    }
    if (cop && !cop.dead) { copTimer += dt; cop.play(copTimer % 8 < 4 ? 'idle' : 'shoot'); }
    const s = v.state, cm = ctx.camera;
    if (view === 1) { v.getInteriorPose(cm.position, cm.quaternion); }
    else {
      const bx = s.x + Math.sin(s.yaw) * 10, bz = s.z + Math.cos(s.yaw) * 10;
      cam.x += (bx - cam.x) * Math.min(1, dt * 4); cam.z += (bz - cam.z) * Math.min(1, dt * 4); cam.y += (s.y + 4.2 + v.dims.height * 0.5 - cam.y) * Math.min(1, dt * 3);
      cm.position.set(cam.x, cam.y, cam.z); cm.lookAt(s.x, s.y + 1, s.z);
    }
    sky.update(dt); sky.follow({ x: s.x, y: 0, z: s.z });
    const rinfo = ctx.renderer && ctx.renderer.info ? ctx.renderer.info.render : null;
    info.textContent = `${v.name} (${v.rarity}) · ${v.style}/${v.source} · ${v.P.name} · sol ${s.surface} (prise ${(s.grip * 100) | 0} %) · PV ${v.hp | 0}/${v.maxHp} · réparation ${v.repairCost()} · ${Object.keys(v.weapons).map((t) => t + ' n' + v.weapons[t].level + (v.weapons[t].mag ? ' ' + v.weapons[t].ammo + '/' + v.weapons[t].mag : '')).join(', ') || 'sans arme'} · ${(Math.abs(s.speed) * 3.6) | 0} km/h · ${v.triangles | 0} triangles · ${glbMsg}` + (rinfo ? ` · ${rinfo.calls} appels de rendu` : '');
  },
});
