// LIBRE — monde ouvert réaliste et beau : on se balade, on conduit, on saute, on cherche des easter eggs.
// Pas de police, pas de violence, pas de son, pas de triche (ni téléportation ni changement d'heure) ; tout fonctionne hors connexion.
// Organisation : world/ (relief, routes, cellules) · vegetation/ · cities/ · wildlife/ · eggs/ · drive/ · camera/ · hud/ — voir AGENT.md.
import { defineGame } from '../../common/core/index.js';
import { createSky } from '../../common/sky/index.js';
import { warmCameraModes } from '../../common/render/index.js';
import { createFx } from '../../common/fx/index.js';
import { createWorld } from './world/index.js';
import { roadX, roadAllowed, settlementNear } from './world/roads.js';
import { createEggs, COLORS, VEHICLES } from './eggs/index.js';
import { createCar } from './drive/car.js';
import { createWalker } from './drive/walk.js';
import { createCameraRig } from './camera/rig.js';
import { createModels } from './models/index.js';
import { createTraffic } from './traffic/index.js';
import { createWildlife } from './wildlife/index.js';
import { createHud } from './hud/index.js';

const MODE_FR = { back: 'Vue arrière', interior: 'Vue intérieure', front: 'Vue avant' };
const HELP = 'Z/S (ou ↑/↓) avancer, reculer · Q/D (ou ←/→) tourner · Espace frein à main · Maj turbo · C caméra · F descendre · P photo · J journal · G garage';
let ctx, sky, world, eggs, fx, car, walker, rig, hud, wild, lamp, models, traffic;
let thin = 1, thinT = 3;                                  // allègement automatique : moins d'objets (jamais moins de qualité) si le jeu rame
let mode = 'car', photoOn = false, saveT = 0, helpT = 14, modalOpen = false, modalT = 0;
const cur = { vehicle: 'berline', color: 'cerise' };
const fwd = { x: 0, z: -1 };

/** Un point de départ sur la grande route la plus proche de l'origine, loin des villes. */
function findSpawn() {
  for (let n = 0; n < 200; n++) {
    const z = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 40, x = roadX(0, z);
    if (roadAllowed(x, z) > 0.98 && !settlementNear(x, z) && !settlementNear(x, z - 60) && !settlementNear(x, z + 60)) return { x: x + 2.6, z, yaw: 0 };
  }
  return { x: 2.6, z: 0, yaw: 0 };
}

function respawnCar(x, z, yaw, speed) {
  const v = VEHICLES[cur.vehicle] || VEHICLES.berline, c = COLORS[cur.color] || COLORS.cerise;
  car.spawn({ model: v.model, color: c.hex }, x, z, yaw, speed);
  if (traffic) traffic.setPlayer(v.model, c.hex);
  ctx.save.set('vehicle', cur.vehicle); ctx.save.set('color', cur.color);
}

export default defineGame({
  id: 'libre',
  title: 'Libre',
  saveSchema: 1,
  bindings: {
    accelerate: ['z', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight'],      // Z Q S D + flèches, voiture et à pied
    handbrake: [' '], jump: [' '], nitro: ['Shift'], camera: ['c'], interact: ['f'],
    photo: ['p'], journal: ['j'], garage: ['g'], up: ['e'], down: ['x'], pause: ['Escape'],
  },

  async init(c) {
    ctx = c;
    const THREE = ctx.THREE;
    ctx.save.update('launches', (n) => n + 1, 0);
    cur.vehicle = ctx.save.get('vehicle', 'berline'); cur.color = ctx.save.get('color', 'cerise');

    sky = createSky(ctx, { style: 'realistic', startHour: ctx.save.get('hour', 9), weather: 'partly', weatherAuto: true, stars: true, clouds: true, shadows: true });
    eggs = createEggs(ctx);
    // modèles GLB (routes, maisons, nature) : chargés UNE fois, convertis en gabarits ; en cas d'échec on garde la ville en code
    models = createModels(ctx);
    await models.load((p) => ctx.ui.loading.progress(0.02 + 0.08 * p));
    if (models.errors.length) console.warn('[libre] modèles :', models.errors.join(' | '));
    world = createWorld(ctx, { eggs, models });
    fx = createFx(ctx);
    car = createCar(ctx, world, fx);
    walker = createWalker(ctx, world);
    rig = createCameraRig(ctx, world);
    traffic = createTraffic(ctx, world);
    wild = createWildlife(ctx);
    const un = eggs.unlocked();
    if (!un.vehicles.includes(cur.vehicle)) cur.vehicle = 'berline';
    if (!un.colors.includes(cur.color)) cur.color = 'cerise';

    // phares : une seule lumière, toujours présente (intensité 0 le jour) pour ne rien recompiler la nuit
    lamp = new THREE.SpotLight(0xfff0d0, 0, 90, 0.55, 0.6, 1);
    ctx.scene.add(lamp, lamp.target);

    const sp = ctx.save.get('pos', null) || findSpawn();
    respawnCar(sp.x, sp.z, sp.yaw, 0);
    walker.place(sp.x, sp.z, sp.yaw); walker.show(false);

    hud = createHud(ctx, eggs, {
      vehicle: (k) => { cur.vehicle = k; const s = car.vehicle.state; respawnCar(s.x, s.z, s.yaw, s.speed); },
      color: (k) => { cur.color = k; const s = car.vehicle.state; respawnCar(s.x, s.z, s.yaw, s.speed); },
    });

    // le monde autour du départ est construit derrière l'écran de chargement, puis tout est préchauffé (zéro pause en jeu)
    const tier = ctx.perf.tier, R = Math.min(420, tier.viewDistance * 0.85);
    await world.prebuild(sp.x, sp.z, R, (p) => ctx.ui.loading.progress(0.1 + 0.8 * p));
    const dummies = [new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), world.materials.world), new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), world.materials.windows)];
    for (const d of dummies) d.position.set(sp.x, 0, sp.z);
    walker.show(true); walker.group.position.set(sp.x, 0, sp.z);
    await warmCameraModes(ctx, [ctx.camera], [car.vehicle.group, walker.group, world.water.mesh, ...dummies, ...wild.group.children]);
    walker.show(false);

    ctx.canvas.addEventListener('click', () => { if (!ctx.paused && !document.querySelector('.rw-modal')) ctx.input.lockPointer(); });
    ctx.events.on('libre:easteregg', () => { ctx.save.flush && ctx.save.flush(); });     // une découverte est sauvegardée tout de suite
  },

  start() {
    hud.mount();
    rig.snap();
    ctx.ui.toast('Bonne balade ! Clique sur l’image pour regarder à la souris.', { kind: 'info', duration: 5000 });
    ctx.ui.toast('Il y a ' + eggs.total + ' secrets cachés. J : journal des découvertes.', { kind: 'info', duration: 5000 });
    world.update(ctx.camera.position, fwd, 0, 0, 1);
  },

  update(dt) {
    const i = ctx.input, m = i.mouse;
    modalT -= dt; if (modalT <= 0) { modalT = 0.25; modalOpen = !!document.querySelector('.rw-modal'); }
    const locked = i.pointerLocked && !modalOpen;
    const mdx = locked ? m.dx : 0, mdy = locked ? m.dy : 0;
    const dead = modalOpen;                                                 // une fenêtre est ouverte : plus d'ordres au joueur
    const v = car.vehicle, vs = v.state;

    // ----- commandes de jeu -----
    if (!dead && i.pressed('photo')) {
      photoOn = !photoOn; hud.photo(photoOn);
      if (photoOn) rig.startPhoto(); else rig.endPhoto();
    }
    if (!dead && !photoOn) {
      if (i.pressed('journal')) hud.openJournal();
      if (i.pressed('garage')) hud.openGarage(cur);
      if (i.pressed('camera') && mode === 'car') ctx.ui.toast(MODE_FR[rig.next()], { kind: 'info', duration: 1400 });
      if (i.pressed('interact')) {
        if (mode === 'car' && Math.abs(vs.speed) < 4) {                      // descendre, à gauche de la voiture
          const lx = -Math.cos(vs.yaw), lz = Math.sin(vs.yaw);
          walker.place(vs.x + lx * 2.6, vs.z + lz * 2.6, vs.yaw); walker.show(true); mode = 'foot'; rig.s.footYaw = vs.yaw; rig.snap();
        } else if (mode === 'foot' && Math.hypot(walker.s.x - vs.x, walker.s.z - vs.z) < 5) { mode = 'car'; walker.show(false); rig.snap(); }
      }
    }

    // ----- joueur -----
    const sp = vs.speed;
    if (photoOn) {
      car.update(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false }, false);
      rig.free(dt, { f: (i.down('accelerate') ? 1 : 0) - (i.down('brake') ? 1 : 0), r: i.axis('left', 'right'), u: (i.down('up') ? 1 : 0) - (i.down('down') ? 1 : 0) }, i.down('nitro'), mdx, mdy);
    } else if (mode === 'car') {
      let throttle = 0, brake = 0;
      if (!dead) {
        if (i.down('accelerate')) { if (sp < -1.5) brake = 1; else throttle = 1; }
        else if (i.down('brake')) { if (sp > 1.5) brake = 1; else throttle = -1; }
      }
      car.update(dt, { throttle, steer: dead ? 0 : i.axis('left', 'right'), brake, handbrake: !dead && i.down('handbrake'), nitro: !dead && i.down('nitro') }, true);
      car.setView(rig.s.mode === 'interior' ? 'interior' : 'exterior');
      rig.car(dt, { x: vs.x, y: vs.y, z: vs.z, yaw: vs.yaw, pitch: car.st.pitch, roll: car.st.roll, speed: vs.speed }, mdx, mdy, (p, q) => car.eyePose(p, q));
    } else {
      car.setView('exterior');
      car.update(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false }, false);
      const w = walker.s, move = dead ? 0 : (i.down('accelerate') ? 1 : 0) - (i.down('brake') ? 0.6 : 0);
      const yaw = rig.foot(dt, { x: w.x, y: w.y, z: w.z }, dead ? 0 : -i.axis('left', 'right') * 2.2 * dt, mdx, mdy);
      walker.update(dt, move, yaw, !dead && i.down('nitro'), !dead && i.pressed('jump'));
    }

    // ----- monde, ciel, vie -----
    const cam = ctx.camera;
    rig.forward(fwd);
    world.update(cam.position, fwd, dt, ctx.time.now, sky.daylight);
    sky.update(dt); sky.follow(cam.position);
    car.night = 1 - sky.daylight;
    traffic.update(dt, car.vehicle, car.night);
    thinT -= dt;                                              // toutes les 3 s : on regarde les images par seconde
    if (thinT <= 0) {
      thinT = 3; const fps = ctx.perf.stats && ctx.perf.stats.fps;
      if (fps && fps < 30) thin = Math.max(0.25, thin - 0.15); else if (fps > 52 && thin < 1) thin = Math.min(1, thin + 0.05);
      world.state.thin = thin; traffic.setThin(thin); wild.setThin && wild.setThin(thin);
    }
    const px = mode === 'car' || photoOn ? vs.x : walker.s.x, pz = mode === 'car' || photoOn ? vs.z : walker.s.z;
    wild.update(dt, px, pz, mode === 'car' ? Math.abs(sp) : walker.s.speed);
    fx.update(dt);
    const fx_ = -Math.sin(vs.yaw), fz_ = -Math.cos(vs.yaw);
    lamp.position.set(vs.x + fx_ * 2, vs.y + 1.0, vs.z + fz_ * 2); lamp.target.position.set(vs.x + fx_ * 28, vs.y + 0.2, vs.z + fz_ * 28);
    lamp.intensity = mode === 'car' ? Math.max(0, 1 - sky.daylight * 1.4) * 2.2 : 0;

    // ----- easter eggs -----
    const e = eggs.check(px, pz);
    if (e) {
      ctx.ui.toast('Easter egg trouvé : ' + e.name, { kind: 'good', duration: 4500 });
      const r = e.reward;
      ctx.ui.toast(r.color ? 'Nouvelle couleur : ' + COLORS[r.color].name : 'Nouveau véhicule : ' + VEHICLES[r.vehicle].name, { kind: 'good', duration: 4500 });
      ctx.ui.toast(eggs.count + ' / ' + eggs.total, { kind: 'info', duration: 2500 });
    }

    // ----- interface et sauvegarde -----
    helpT -= dt;
    const near = mode === 'foot' && Math.hypot(walker.s.x - vs.x, walker.s.z - vs.z) < 5;
    hud.update(dt, { x: px, z: pz, yaw: mode === 'car' ? vs.yaw : rig.s.footYaw, speedKmh: mode === 'car' ? Math.abs(sp) * 3.6 : null, hour: sky.hour, hintText: photoOn ? 'Photo : ZQSD bouger, E/X monter/descendre, Maj vite, P quitter' : helpT > 0 ? HELP : near ? 'F : monter dans la voiture' : '' });
    saveT += dt;
    if (saveT > 4) { saveT = 0; ctx.save.set('pos', { x: vs.x, z: vs.z, yaw: vs.yaw }); ctx.save.set('hour', sky.hour); }
  },
});
