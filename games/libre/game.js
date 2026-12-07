// LIBRE — monde ouvert réaliste et beau : on se balade, on conduit, on saute, on cherche des easter eggs.
// Pas de police, pas de violence, pas de son, pas de triche (ni téléportation ni changement d'heure) ; tout fonctionne hors connexion.
// Organisation : world/ (relief, routes, cellules) · vegetation/ · cities/ · wildlife/ · eggs/ · drive/ · camera/ · hud/ — voir AGENT.md.
import { defineGame } from '../../common/core/index.js';
import { createSky } from '../../common/sky/index.js';
import { warmCameraModes } from '../../common/render/index.js';
import { createFx } from '../../common/fx/index.js';
import { createEggs, COLORS, VEHICLES } from './eggs/index.js';
import { createCar } from './drive/car.js';
import { createWalker } from './drive/walk.js';
import { createCameraRig } from './camera/rig.js';
import { createTraffic } from './traffic/index.js';
import { createWildlife } from './wildlife/index.js';
import { createHud } from './hud/index.js';
import { createTrains } from './trains/index.js';
import { createWorld, roadAllowed, roadX, settlementNear } from '../../common/world/index.js';

const MODE_FR = { back: 'Vue arrière', interior: 'Vue intérieure', front: 'Vue avant' };
const HELP = 'Z/S (ou ↑/↓) avancer, reculer · Q/D (ou ←/→) tourner · Espace frein à main · Maj turbo · C caméra · F descendre · P photo · J journal · G garage';
let ctx, sky, world, eggs, fx, car, walker, rig, hud, wild, lamp, traffic, trains;
let thin = 1, thinT = 3;                                  // allègement automatique : moins d'objets (jamais moins de qualité) si le jeu rame
let mode = 'car', photoOn = false, saveT = 0, helpT = 14, modalOpen = false, modalT = 0;
const cur = { vehicle: 'vieille', color: 'creme' };
const fwd = { x: 0, z: -1 };
// argent : on gagne selon la distance roulée et la longueur des sauts (le module partagé common/stunts, quand il existera, pourra le remplacer)
const money = { total: 0, carry: 0, last: null, jumpFrom: null, shown: -1 };
const M_PER_DOLLAR = 30;             // 1 $ tous les 30 m roulés
const JUMP_MIN_AIR = 0.7;           // un saut compte au-delà de 0,7 s en l'air

/** Un point de départ sur la grande route la plus proche de l'origine, loin des villes. */
function findSpawn() {
  for (let n = 0; n < 200; n++) {
    const z = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 40, x = roadX(0, z);
    if ([-400, -250, -120, 0, 120, 250, 400].every((d) => roadAllowed(roadX(0, z + d), z + d) > 0.98) && !settlementNear(x, z) && !settlementNear(x, z - 60) && !settlementNear(x, z + 60)) return { x: x + 2.6, z, yaw: 0 };
  }
  return { x: 2.6, z: 0, yaw: 0 };
}

/** Distance roulée (au sol) et longueur des sauts → argent. */
function earn(vs, st) {
  if (money.last) {
    const d = Math.hypot(vs.x - money.last.x, vs.z - money.last.z);
    if (d < 40 && !st.air) { money.carry += d; if (money.carry >= M_PER_DOLLAR) { const n = Math.floor(money.carry / M_PER_DOLLAR); money.carry -= n * M_PER_DOLLAR; money.total += n; } }
  }
  money.last = { x: vs.x, z: vs.z };
  if (st.air && !money.jumpFrom && st.airTime > 0.05) money.jumpFrom = { x: vs.x, z: vs.z, t: 0 };
  if (money.jumpFrom) {
    if (st.air) money.jumpFrom.t = st.airTime;
    else {
      const j = money.jumpFrom; money.jumpFrom = null;
      if (j.t >= JUMP_MIN_AIR) {
        const len = Math.round(Math.hypot(vs.x - j.x, vs.z - j.z)), gain = Math.max(1, Math.round(len * 0.6));
        money.total += gain;
        ctx.ui.toast('Saut de ' + len + ' m : +' + gain + ' $', { kind: 'good', duration: 2200 });
      }
    }
  }
  if (money.total !== money.shown) { money.shown = money.total; hud.cash(money.total); ctx.save.set('money', money.total); }
}

let hintT = 0;
/** Petites invites près des gares (jamais plus d'une toutes les 6 s). */
function trainHints(dt, p) {
  hintT -= dt;
  if (hintT > 0) return;
  if (trains.riding) {
    const sg = trains.seat(), st = sg && trains.nearTrain(p.x, p.z);
    if (st) { ctx.ui.toast('Gare : F pour descendre.', { kind: 'info', duration: 2400 }); hintT = 6; }
  } else if (trains.prompt) {
    ctx.ui.toast(mode === 'foot' ? 'Le train est à quai : F pour monter.' : 'Une gare ! F : descendre de voiture, puis F près du train pour monter.', { kind: 'info', duration: 2600 }); hintT = 12;
  }
}

function respawnCar(x, z, yaw, speed) {
  const v = VEHICLES[cur.vehicle] || VEHICLES.vieille, c = COLORS[cur.color] || COLORS.creme;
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
    cur.vehicle = ctx.save.get('vehicle', 'vieille'); cur.color = ctx.save.get('color', 'creme');

    sky = createSky(ctx, { style: 'realistic', startHour: ctx.save.get('hour', 9), weather: 'partly', weatherAuto: true, stars: true, clouds: true, shadows: true });
    eggs = createEggs(ctx);
    // le monde est commun à Libre et Goofy (common/world) : qualité maximale ici ; les easter eggs sont dessinés par notre crochet decorate
    const qp = new URLSearchParams(location.search).get('q'), tn = ctx.perf.tier.viewDistance;           // niveau de détail : choisi selon la machine (?q=max|standard|light pour forcer)
    world = createWorld(ctx, { quality: ['max', 'standard', 'light'].includes(qp) ? qp : tn >= 700 ? 'max' : tn >= 400 ? 'standard' : 'light', hooks: { decorate: (env, h) => eggs.draw(env, h) } });
    // les voitures du joueur butent sur le train (collision dynamique) ; la circulation, elle, l'ignore
    { const vwOrig = world.vehicleWorld; world.vehicleWorld = (o) => { const w = vwOrig(o); if (o && o.solid === false) return w; const b = w.blocked; w.blocked = (x, z, r, a) => b(x, z, r, a) || (trains ? trains.blocked(x, z, r) : false); return w; }; }
    await world.load((p) => ctx.ui.loading.progress(0.02 + 0.08 * p));      // modèles GLB : chargés une fois ; en cas d'échec, modèles de secours en code
    fx = createFx(ctx);
    car = createCar(ctx, world, fx);
    walker = createWalker(ctx, world);
    rig = createCameraRig(ctx, world);
    traffic = createTraffic(ctx, world);
    trains = createTrains(ctx, world);
    wild = createWildlife(ctx);
    const un = eggs.unlocked();
    if (!un.vehicles.includes(cur.vehicle)) cur.vehicle = 'vieille';
    if (!un.colors.includes(cur.color)) cur.color = 'creme';

    // phares : une seule lumière, toujours présente (intensité 0 le jour) pour ne rien recompiler la nuit
    lamp = new THREE.SpotLight(0xfff0d0, 0, 90, 0.55, 0.6, 1);
    ctx.scene.add(lamp, lamp.target);

    money.total = ctx.save.get('money', 0);
    const at = (new URLSearchParams(location.search).get('at') || '').split(',').map(Number);          // ?at=x,z,yaw : départ forcé (vérifications)
    const sp = at.length >= 2 && at.every(Number.isFinite) ? { x: at[0], z: at[1], yaw: at[2] || 0 } : ctx.save.get('pos', null) || findSpawn();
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
    hud.mount(); hud.cash(money.total);
    rig.snap();
    ctx.ui.toast('Bonne balade ! Clique sur l’image pour regarder à la souris.', { kind: 'info', duration: 5000 });
    ctx.ui.toast('Il y a ' + eggs.total + ' secrets cachés. J : journal des découvertes.', { kind: 'info', duration: 5000 });
    const v0 = car.vehicle.state;                                                       // la caméra n'est pas encore placée : on charge autour de la voiture
    world.update({ x: v0.x, y: v0.y, z: v0.z }, { x: -Math.sin(v0.yaw), z: -Math.cos(v0.yaw) }, 0, 0, 1);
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
        } else if (mode === 'foot' && trains.riding) {
          const o = trains.getOff();
          if (o) { walker.place(o.x, o.z, o.yaw); rig.s.footYaw = o.yaw; rig.snap(); } else ctx.ui.toast('Attends l’arrêt du train pour descendre.', { kind: 'info', duration: 1600 });
        } else if (mode === 'foot' && Math.hypot(walker.s.x - vs.x, walker.s.z - vs.z) < (trains.prompt ? 2.4 : 5)) { mode = 'car'; walker.show(false); rig.snap(); }
        else if (mode === 'foot' && trains.board(walker.s.x, walker.s.z)) { ctx.ui.toast('Bon voyage ! F : descendre à la prochaine gare.', { kind: 'good', duration: 2600 }); }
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
      earn(vs, car.st);
      car.setView(rig.s.mode === 'interior' ? 'interior' : 'exterior');
      rig.car(dt, { x: vs.x, y: vs.y, z: vs.z, yaw: vs.yaw, pitch: car.st.pitch, roll: car.st.roll, speed: vs.speed }, mdx, mdy, (p, q) => car.eyePose(p, q));
    } else {
      car.setView('exterior');
      car.update(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false }, false);
      const w = walker.s, move = dead ? 0 : (i.down('accelerate') ? 1 : 0) - (i.down('brake') ? 0.6 : 0);
      const yaw = rig.foot(dt, { x: w.x, y: w.y, z: w.z }, dead ? 0 : -i.axis('left', 'right') * 2.2 * dt, mdx, mdy);
      if (trains.riding) {                                                  // porté par le train
        const sg = trains.seat();
        if (sg) { walker.place(sg.x, sg.z, walker.s.yaw); walker.s.y = sg.y; walker.group.position.y = sg.y; }
      } else walker.update(dt, move, yaw, !dead && i.down('nitro'), !dead && i.pressed('jump'));
    }

    // ----- monde, ciel, vie -----
    const cam = ctx.camera;
    rig.forward(fwd);
    world.update(cam.position, fwd, dt, ctx.time.now, sky.daylight);
    sky.update(dt); sky.follow(cam.position);
    car.night = 1 - sky.daylight;
    traffic.update(dt, car.vehicle, car.night);
    { const wp = mode === 'foot' ? walker.s : vs; trains.update(dt, wp.x, wp.z, ctx.time.now); trainHints(dt, wp); }
    thinT -= dt;                                              // toutes les 3 s : on regarde les images par seconde
    if (thinT <= 0) {
      thinT = 3; const fps = ctx.perf.stats && ctx.perf.stats.fps;
      if (fps && fps < 30) thin = Math.max(0.25, thin - 0.15); else if (fps > 52 && thin < 1) thin = Math.min(1, thin + 0.05);
      world.setThin(thin); traffic.setThin(thin); wild.setThin && wild.setThin(thin);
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
