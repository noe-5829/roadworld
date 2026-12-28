// LIBRE — monde ouvert réaliste et beau : on se balade, on conduit, on saute, on cherche des easter eggs.
// Pas de police, pas de violence, pas de son ; une triche discrète (réglages) : météo, heure, voyage vers un biome ; tout fonctionne hors connexion.
// Organisation : world/ (relief, routes, cellules) · vegetation/ · cities/ · wildlife/ · eggs/ · drive/ · camera/ · hud/ — voir AGENT.md.
import { defineGame } from '../../common/core/index.js';
import { createSky, createStreetLights, createCarLights } from '../../common/sky/index.js';
import { warmCameraModes } from '../../common/render/index.js';
import { createFx } from '../../common/fx/index.js';
import { createTitleScreen } from '../../common/ui/index.js';
import { createEggs, COLORS, VEHICLES } from './eggs/index.js';
import { createCar } from './drive/car.js';
import { createWalker } from './drive/walk.js';
import { createCameraRig } from './camera/rig.js';
import { createTraffic } from './traffic/index.js';
import { createVillagers } from './villagers.js';
import { createWildlife } from './wildlife/index.js';
import { createHud } from './hud/index.js';
import { loadUpgrades, nextPrice, ORDER, UPGRADES, MAX_LEVEL } from './drive/upgrades.js';
import { createTrains } from './trains/index.js';
import { createCheats } from './cheats/index.js';
import { createArsenal, vehicleCollisions } from '../../common/vehicles/index.js';
import { createBalades } from './balades.js';
import { createCarte } from './carte.js';
import { createStations } from './stations.js';
import { createWorld, heightAt, biomeOf, SEA, flatLand, roadX, settlementNear, biomeAt, S, roadZ, halfWidth } from '../../common/world/index.js';

const MODE_FR = { back: 'Vue arrière', interior: 'Vue intérieure', front: 'Vue avant' };
const HELP_CAR = 'Z/S avancer, freiner · Q/D tourner · Tab ou Maj turbo · Espace frein à main · A croisière · E voler · F descendre · C caméra · P photo · L livraison · V point de vue · M carte · K réparer (station) · J journal · G garage · B boutique · R tirer · T arme · Échap pause · H fermer';
const HELP_FOOT = 'ZQSD marcher · Maj courir · Espace sauter · F monter ou dépanneuse · Échap pause · H fermer';
const HELP_START = 'Échap : pause et menu · H : toutes les touches';
// Jour et nuit de Libre (demande de Noé) : cycle de 10 min ; le jour dure moins longtemps, la tombée de la nuit est rapide (≈ 1 min),
// la nuit noire passe vite (≈ 2 min) puis l'aube revient ; le ciel et la météo changent souvent (100 à 280 s).
const NIGHT_CYCLE = 600;
const NIGHT_PLAN = [
  { at: 0.00, hour: 5.6 },    // aube
  { at: 0.06, hour: 7.3 },    // le jour est levé
  { at: 0.52, hour: 16.8 },   // le soleil descend
  { at: 0.60, hour: 18.4 },   // crépuscule rapide
  { at: 0.66, hour: 21 },     // nuit noire
  { at: 0.88, hour: 28.2 },   // la nuit file jusqu'à l'avant-aube
  { at: 1.00, hour: 29.6 },   // = 5,6 h le lendemain
];
let skyT = 0, mirT = 0;
let cheats, ctx, sky, world, eggs, fx, car, walker, rig, hud, wild, villagers, lamp, traffic, trains, streetL, carL;
let thin = 1, thinT = 3;                                  // allègement automatique : moins d'objets (jamais moins de qualité) si le jeu rame
let arsenal = null, photoNet = false, stations, carte, balades, santeSauvee = null, santeVue = 1, helpOn = false, wearStep = 0, towT = 0, mode = 'car', flying = false, cruise = false, photoOn = false, saveT = 0, helpT = 14, modalOpen = false, modalT = 0, atTitle = false, title = null;
const cur = { vehicle: 'vieille', color: 'creme' };
const fwd = { x: 0, z: -1 };
// argent : fourni par le module partagé common/stunts (préréglage « libre » : 1 $ tous les 30 m, sauts, tricks) ; Libre le garde et l'affiche
const money = { total: 0, shown: -1 };

/** Un point de départ sur la grande route la plus proche de l'origine, loin des villes. */
function findSpawn() {
  for (let n = 0; n < 200; n++) {
    const z = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 40, x = roadX(0, z);
    if ([-400, -250, -120, 0, 120, 250, 400].every((d) => flatLand(roadX(0, z + d), z + d) > 0.98) && !settlementNear(x, z) && !settlementNear(x, z - 60) && !settlementNear(x, z + 60)) return { x: x + 2.6, z, yaw: 0 };
  }
  return { x: 2.6, z: 0, yaw: 0 };
}

/** La boutique : achète le niveau suivant d'une pièce si l'argent suffit, applique l'effet, sauvegarde. */
const shop = {
  money: () => money.total,
  get levels() { return car.upgrades; },
  buy(k) {
    const p = nextPrice(k, car.upgrades[k]);
    if (p === null || money.total < p) return false;
    money.total -= p; car.upgrades[k]++; car.applyUpgrades();
    money.shown = Math.floor(money.total); hud.cash(money.shown);
    ctx.save.set('money', money.total); ctx.save.set('upgrades', { ...car.upgrades }); ctx.save.flush && ctx.save.flush();
    return true;
  },
};

const ICONS = { tires: 'jump', susp: 'shield', engine: 'engine', boost: 'bolt' };
const fmtDmg = (v) => Math.round((1 - v.hp / v.maxHp) * 100);
/** Prix de la réparation : selon les dégâts (PV perdus, roues arrachées, voiture détruite). */
function repairCost(v) {
  if (!v) return 0;
  const lost = Math.max(0, 1 - v.hp / v.maxHp);
  return lost <= 0.004 && !v.destroyed && !v.broken && !(v.wheelsLost > 0) ? 0 : Math.round(10 + lost * 140 + (v.wheelsLost || 0) * 25 + (v.destroyed || v.broken ? 60 : 0));
}
/** Contenu de l'onglet « Boutique » du menu Échap : réparation payée par le joueur + améliorations (un article par niveau). */
function shopContent() {
  const v = car.vehicle, items = [], rc = repairCost(v);
  items.push({ id: 'repair', name: 'Réparer la voiture', icon: 'heart', price: rc, locked: rc === 0, note: rc === 0 ? 'Rien à réparer.' : 'Dégâts : ' + fmtDmg(v) + ' %' + (v.wheelsLost ? ' · ' + v.wheelsLost + ' roue(s) en moins' : '') });
  for (const k of ORDER) for (let n = 1; n <= MAX_LEVEL; n++) {
    const lvl = car.upgrades[k], u = UPGRADES[k];
    items.push({ id: k + ':' + n, name: u.name + ' ' + n + '/' + MAX_LEVEL, icon: ICONS[k], price: u.price[n - 1], owned: lvl >= n, locked: lvl < n - 1, note: lvl < n - 1 ? 'Achète d’abord le niveau ' + (n - 1) + '.' : u.desc });
  }
  return {
    title: 'Boutique', cash: Math.floor(money.total), items,
    onBuy(it) {
      if (it.id === 'repair') {
        const c = repairCost(car.vehicle);
        if (c === 0 || money.total < c) return false;
        money.total -= c; car.vehicle.repair(); payDone();
        ctx.ui.toast('Voiture réparée : −' + c + ' $', { kind: 'info', duration: 1800 });
        return true;
      }
      return shop.buy(it.id.split(':')[0]);
    },
  };
}
/** Remorquage payant puis réparation. Sans assez d'argent, la dépanneuse prend ce qu'il reste : jamais de blocage. */
function callTow() {
  const v = car.vehicle, fee = Math.min(Math.floor(money.total), repairCost(v));
  money.total -= fee; v.repair(); v.state.speed = 0; v.state.vx = 0; v.state.vz = 0; payDone();
  mode = 'car'; walker.show(false); rig.snap();
  ctx.ui.toast(fee ? 'Voiture remorquée et réparée (−' + fee + ' $)' : 'Voiture remorquée et réparée', { kind: 'info', duration: 3500 });
}
function payDone() {
  money.shown = Math.floor(money.total); hud.cash(money.shown);
  ctx.save.set('money', money.total); ctx.save.flush && ctx.save.flush();
}

/** Argent versé par le module de cascades : cumul, sauvegarde, affichage. */
function onMoney(e) {
  money.total += e.amount;
  const n = Math.floor(money.total);
  if (n !== money.shown) { money.shown = n; hud.cash(n); ctx.save.set('money', money.total); }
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
    handbrake: [' '], jump: [' '], nitro: ['Shift', 'Tab'], voler: ['e'], croisiere: ['a'], camera: ['c'], interact: ['f'],
    photo: ['p'], journal: ['j'], garage: ['g'], shop: ['b'], up: ['e'], down: ['x'], fire: ['r'], weapon: ['t'], pause: ['Escape'], aide: ['h'], livraison: ['l'], vue: ['v'], carte: ['m'], station: ['k'],
  },

  async init(c) {
    ctx = c;
    const THREE = ctx.THREE;
    ctx.save.update('launches', (n) => n + 1, 0);
    cur.vehicle = ctx.save.get('vehicle', 'vieille'); cur.color = ctx.save.get('color', 'creme');

    const qs = new URLSearchParams(location.search);                                                    // ?weather=rain|fog|… et ?hour=22 : départ forcé (vérifications)
    sky = createSky(ctx, { style: 'realistic', surface: true, horizon: { heightAt, sea: SEA, biomeAt, roads: { S, roadX, roadZ, halfWidth } }, moonLight: 3, moonHeight: 0.5, dayLengthSec: NIGHT_CYCLE, plan: NIGHT_PLAN, startHour: qs.has('hour') ? +qs.get('hour') : ctx.save.get('hour', 9), weather: qs.get('weather') || 'partly', weatherAuto: qs.get('weather') ? false : { minSec: 100, maxSec: 280 }, stars: true, clouds: true, shadows: true });
    eggs = createEggs(ctx);
    // le monde est commun à Libre et Goofy (common/world) : qualité maximale ici ; les easter eggs sont dessinés par notre crochet decorate
    const qp = new URLSearchParams(location.search).get('q'), tn = ctx.perf.tier.viewDistance;           // niveau de détail : choisi selon la machine (?q=max|standard|light pour forcer)
    world = createWorld(ctx, { quality: ['max', 'standard', 'light'].includes(qp) ? qp : tn >= 700 ? 'max' : tn >= 400 ? 'standard' : 'light', hooks: { decorate: (env, h) => eggs.draw(env, h) } });
    streetL = createStreetLights(ctx); carL = createCarLights(ctx); world.lamps.set = (k, a) => streetL.set(k, a); world.lamps.drop = (k) => streetL.drop(k);
    // les voitures du joueur butent sur le train (collision dynamique) ; la circulation, elle, l'ignore
    { const vwOrig = world.vehicleWorld; world.vehicleWorld = (o) => { const w = vwOrig(o); if (o && o.solid === false) return w; const b = w.blocked; w.blocked = (x, z, r, a) => b(x, z, r, a) || (trains ? trains.blocked(x, z, r) : false) || (villagers ? villagers.blocked(x, z, r) : false); return w; }; }
    const at = (new URLSearchParams(location.search).get('at') || '').split(',').map(Number);          // ?at=x,z,yaw : départ forcé (vérifications)
    const sp = at.length >= 2 && at.every(Number.isFinite) ? { x: at[0], z: at[1], yaw: at[2] || 0 } : ctx.save.get('pos', null) || findSpawn();
    const tier = ctx.perf.tier, R = Math.min(420, tier.viewDistance * 0.85);
    // ?brume=courte (essai, désactivé par défaut) : la brume se ferme à 1,5 × le rayon où le détail apparaît (plus de pop-in visible, relief lointain plus court : 387 m au lieu de 485 m au palier medium)
    if (new URLSearchParams(location.search).get('brume') === 'courte') sky.setDrawDistance(Math.max(140, Math.min(420, tier.viewDistance * 0.55)) * 1.5);
    await world.load((p) => ctx.ui.loading.progress(0.02 + 0.08 * p), { x: sp.x, z: sp.z, r: R });      // seulement les modèles de la zone de départ (peut-être aucun) ; le reste arrive en jeu (world.loadRest)
    fx = createFx(ctx);
    car = createCar(ctx, world, fx);
    walker = createWalker(ctx, world);
    rig = createCameraRig(ctx, world);
    traffic = createTraffic(ctx, world);
    arsenal = createArsenal(ctx, { targets: () => traffic.cars.map((c) => c.v) });
    trains = createTrains(ctx, world); balades = createBalades(ctx, world); stations = createStations(ctx, world); carte = createCarte(balades);
    wild = createWildlife(ctx);
    villagers = createVillagers(ctx);
    const un = eggs.unlocked();
    if (!un.vehicles.includes(cur.vehicle)) cur.vehicle = 'vieille';
    if (!un.colors.includes(cur.color)) cur.color = 'creme';

    // phares : une seule lumière, toujours présente (intensité 0 le jour) pour ne rien recompiler la nuit
    lamp = new THREE.SpotLight(0xfff0d0, 0, 120, 0.62, 0.75, 1);
    ctx.scene.add(lamp, lamp.target);

    money.total = ctx.save.get('money', 0);
    santeSauvee = ctx.save.get('sante', 1);
    Object.assign(car.upgrades, loadUpgrades(ctx.save)); car.applyUpgrades();
    car.onMoney(onMoney);
    ctx.getShop = shopContent;                                     // onglet « Boutique » du menu Échap
    respawnCar(sp.x, sp.z, sp.yaw, 0);
    walker.place(sp.x, sp.z, sp.yaw); walker.show(false);

    hud = createHud(ctx, eggs, {
      vehicle: (k) => { cur.vehicle = k; const s = car.vehicle.state; respawnCar(s.x, s.z, s.yaw, s.speed); },
      color: (k) => { cur.color = k; const s = car.vehicle.state; respawnCar(s.x, s.z, s.yaw, s.speed); },
    });

    // le monde autour du départ est construit derrière l'écran de chargement, puis tout est préchauffé (zéro pause en jeu)
    await world.prebuild(sp.x, sp.z, R, (p) => ctx.ui.loading.progress(0.1 + 0.8 * p));
    const dummies = [new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), world.materials.world), new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), world.materials.windows)];
    for (const d of dummies) d.position.set(sp.x, 0, sp.z);
    walker.show(true); walker.group.position.set(sp.x, 0, sp.z);
    await warmCameraModes(ctx, [ctx.camera], [car.vehicle.group, walker.group, world.water.mesh, ...dummies, ...wild.group.children]);
    walker.show(false);

    // menu triche (entrée discrète des réglages) : météo, heure, voyage vers un biome
    cheats = createCheats(ctx, {
      sky: () => sky,
      auto: () => sky.weather.auto(true),
      async teleport(xz) {
        const x = xz ? xz[0] : sp.x, z = xz ? xz[1] : sp.z, yaw = xz ? 0 : sp.yaw;
        ctx.ui.toast('Voyage…', { kind: 'info', duration: 1500 });
        await world.prebuild(x, z, R);
        flying = false; cruise = false; respawnCar(x, z, yaw, 0); if (sky.horizon) sky.horizon.reset();
        if (mode === 'foot') walker.place(x + 3, z, yaw);
        rig.snap();
      },
    });
    ctx.ui.settings.addHiddenEntry?.({ label: 'Triche', onOpen: () => cheats.open() });

    ctx.canvas.addEventListener('contextmenu', (e) => e.preventDefault());                 // clic droit = tourner la vue : pas de menu du navigateur
    ctx.canvas.addEventListener('click', () => { if (!ctx.paused && !document.querySelector('.rw-modal')) ctx.input.lockPointer(); });
    ctx.events.on('libre:easteregg', () => { ctx.save.flush && ctx.save.flush(); });     // une découverte est sauvegardée tout de suite
  },

  start() {
    hud.mount(); hud.cash(Math.floor(money.total));
    rig.snap();
    world.loadRest().catch((e) => console.warn('[libre] modèles en arrière-plan :', e.message || e));        // routes, maisons, nature : chargés pendant qu'on roule
    // Accueil (écran-titre commun, accent vert) : le monde est chargé derrière ; « Jouer » le ferme et rend les commandes.
    atTitle = true;
    title = createTitleScreen({
      size: 'large', logo: 'Libre', tagline: 'Un monde ouvert à parcourir.',
      buttons: [
        { label: 'Jouer', kind: 'primary', onPress: () => {
          atTitle = false; title.hide();
          ctx.ui.toast('Bonne balade ! Clique sur l’image pour regarder à la souris.', { kind: 'info', duration: 5000 });
          ctx.ui.toast('Il y a ' + eggs.total + ' secrets cachés. J : journal, B : boutique.', { kind: 'info', duration: 5000 });
        } },
        { label: 'Réglages', kind: 'secondary', onPress: () => ctx.ui.settings.open(() => title.show()) },
        { label: 'Commandes', kind: 'secondary', onPress: () => ctx.ui.controls.open() },
      ],
    });
    title.show();
    const v0 = car.vehicle.state;                                                       // la caméra n'est pas encore placée : on charge autour de la voiture
    world.update({ x: v0.x, y: v0.y, z: v0.z }, { x: -Math.sin(v0.yaw), z: -Math.cos(v0.yaw) }, 0, 0, 1);
  },

  update(dt) {
    const i = ctx.input, m = i.mouse;
    modalT -= dt; if (modalT <= 0) { modalT = 0.25; modalOpen = !!document.querySelector('.rw-modal'); }
    const locked = i.pointerLocked && !modalOpen;
    if (cheats) car.vehicle.invulnerable = cheats.god;                    // triche « voiture invincible »
    const look = locked || ((m.buttons & 4) !== 0 && !modalOpen && !atTitle);                       // souris verrouillée, ou clic droit maintenu : on tourne la vue
    const mdx = look ? m.dx : 0, mdy = look ? m.dy : 0;
    const dead = modalOpen || atTitle;                                      // une fenêtre ou l'accueil est ouvert : plus d'ordres au joueur
    const v = car.vehicle, vs = v.state;

    // ----- commandes de jeu -----
    if (!dead && i.pressed('photo')) {
      photoOn = !photoOn; photoNet = false; carte.fermer(); hud.photo(photoOn);
      const prime = photoOn && mode === 'car' ? balades.photo(vs) : 0;
      if (prime) { money.total += prime; payDone(); ctx.ui.toast('Belle photo (+' + prime + ' $)', { kind: 'info', duration: 3000 }); } car.setStuntsVisible(!photoOn);
      if (photoOn) rig.startPhoto(); else rig.endPhoto();
    }
    if (!dead) {
      if (i.pressed('livraison') && mode === 'car' && !(car.vehicle.destroyed || car.vehicle.broken)) balades.basculer(vs);
      const gain = balades.arrivee(vs, vs.speed, mode === 'car');
      if (gain) { money.total += gain; payDone(); ctx.ui.toast('Colis livré (+' + gain + ' $)', { kind: 'info', duration: 3000 }); }
      if (i.pressed('vue') && mode === 'car' && !(car.vehicle.destroyed || car.vehicle.broken)) balades.pointDeVue(vs);
      if (i.pressed('carte')) carte.basculer(vs);
      stations.update(vs);
      const alAtelier = mode === 'car' && !car.vehicle.destroyed && car.vehicle.hp < car.vehicle.maxHp && stations.devant(vs, vs.speed);
      if (alAtelier && i.pressed('station')) {
        const prix = Math.min(Math.floor(money.total), repairCost(car.vehicle));
        money.total -= prix; car.vehicle.repair(); payDone(); ctx.ui.toast('Voiture réparée (−' + prix + ' $)', { kind: 'info', duration: 3000 });
      }
      if (i.pressed('journal')) hud.openJournal();
      if (i.pressed('garage')) hud.openGarage(cur);
      if (i.pressed('shop')) ctx.ui.shop.show({ ...shopContent(), refresh: shopContent });   // même boutique que le menu Échap
    }
    if (!dead && !photoOn) {
      if (i.pressed('voler') && mode === 'car') { flying = !flying; if (flying) cruise = false; ctx.ui.toast(flying ? 'Vol : Z/S vitesse, Espace monter, X descendre. E pour atterrir. (Pas d\'argent en vol.)' : 'Atterrissage', { kind: 'info', duration: 2200 }); }
      if (i.pressed('croisiere') && mode !== 'car') cruise = !cruise;
      else if (i.pressed('croisiere')) { cruise = !cruise && !flying; ctx.ui.toast(cruise ? 'Avance sans arrêt (S ou Espace pour couper)' : 'Avance sans arrêt : coupé', { kind: 'info', duration: 1400 }); }
      if (i.pressed('camera') && mode === 'car') ctx.ui.toast(MODE_FR[rig.next()], { kind: 'info', duration: 1400 });
      if (i.pressed('interact') && (car.vehicle.destroyed || car.vehicle.broken)) { if (mode === 'foot') callTow(); }
      else if (i.pressed('interact')) {
        if (mode === 'car' && (flying || !vs.onGround || Math.abs(vs.speed) > 1.5)) ctx.ui.toast(flying ? 'Atterris d\'abord (E)' : 'Arrête la voiture pour descendre', { kind: 'info', duration: 1400 });
        else if (mode === 'car') {                      // descendre, à gauche de la voiture
          const lx = -Math.cos(vs.yaw), lz = Math.sin(vs.yaw);
          flying = false; cruise = false;
          walker.place(vs.x + lx * 3.0, vs.z + lz * 3.0, vs.yaw); walker.show(true); mode = 'foot'; rig.s.footYaw = vs.yaw; rig.snap();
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
      if (cruise && !dead && (i.down('brake') || i.down('handbrake'))) { cruise = false; ctx.ui.toast('Avance sans arrêt : coupé', { kind: 'info', duration: 1000 }); }
      if (!dead) {
        if (i.down('accelerate')) { if (sp < -1.5) brake = 1; else throttle = 1; }
        else if (i.down('brake')) { if (sp > 1.5) brake = 1; else throttle = -1; }
        else if (cruise) throttle = 1;
      }
      const lift = flying && !dead ? (i.down('handbrake') || i.down('jump') ? 1 : 0) - (i.down('down') ? 1 : 0) : undefined;
      car.update(dt, { throttle, steer: dead ? 0 : i.axis('left', 'right'), brake, handbrake: !dead && !flying && i.down('handbrake'), nitro: !dead && i.down('nitro'), fly: flying, lift }, true);
      car.setView(rig.s.mode === 'interior' ? 'interior' : 'exterior');
      rig.car(dt, { x: vs.x, y: vs.y, z: vs.z, yaw: vs.yaw, pitch: car.st.pitch, roll: car.st.roll, speed: vs.speed, boost: car.st.boost > 0, roll: car.realism.roll, big: Math.max(0, Math.min(3, (car.vehicle.dims ? car.vehicle.dims.height : 0) - 2)) }, mdx, mdy, (p, q) => car.eyePose(p, q));
    } else {
      car.setView('exterior');
      car.update(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false }, false);
      if (cruise && !dead && i.down('brake')) cruise = false;
      const w = walker.s, move = dead ? 0 : (i.down('accelerate') || cruise ? 1 : 0) - (i.down('brake') ? 0.6 : 0);
      const yaw = rig.foot(dt, { x: w.x, y: w.y, z: w.z }, dead ? 0 : -i.axis('left', 'right') * 2.2 * dt, mdx, mdy);
      walker.update(dt, move, yaw, !dead && i.down('nitro'), !dead && i.pressed('jump'));
      { const dx = walker.s.x - vs.x, dz = walker.s.z - vs.z, c = Math.cos(vs.yaw), sn = Math.sin(vs.yaw), lx = dx * c - dz * sn, lz = dx * sn + dz * c, hw = 1.35, hl = 2.7;   // boîte de la voiture (repère de la voiture)
        if (Math.abs(lx) < hw && Math.abs(lz) < hl) { let nx = lx, nz = lz; if (hw - Math.abs(lx) < hl - Math.abs(lz)) nx = Math.sign(lx || 1) * hw; else nz = Math.sign(lz || 1) * hl; walker.s.x = vs.x + nx * c + nz * sn; walker.s.z = vs.z - nx * sn + nz * c; } }
    }

    // ----- monde, ciel, vie -----
    const cam = ctx.camera;
    rig.forward(fwd);
    world.update(cam.position, fwd, dt, ctx.time.now, sky.daylight);
    sky.update(dt); sky.follow(cam.position); streetL.update(1 - sky.daylight, cam.position);
    skyT -= dt;
    if (skyT <= 0) {                                                // reflets de l'eau : on repeint le ciel reflété deux fois par seconde
      skyT = 0.5; sky.setBiome(biomeOf(cam.position.x, cam.position.z));          // climat du pays traversé : brume teintée, météo plausible (identique = aucun coût)
      const day = sky.daylight, fog = ctx.scene.fog ? ctx.scene.fog.color : new THREE.Color(0xbcd6ee), cover = Math.max(typeof sky.cloudCover === 'number' ? sky.cloudCover : 0.3, sky.weather ? sky.weather.rain : 0);
      const zen = new THREE.Color(0x061029).lerp(new THREE.Color(0x3f7fd0), Math.min(1, day * 1.3)).lerp(fog, 0.55 * cover);
      world.water.setSky({ zenith: zen, horizon: fog, sunDir: sky.sunDir, sunColor: 0xfff2cc, cover, amount: 0.25 + 0.75 * Math.min(1, day * 1.4) });
    }
    car.night = 1 - sky.daylight; car.wet = sky.weather.wetness; car.haze = Math.max(sky.weather.rain, sky.weather.snow, 1 - Math.min(1, sky.weather.fog)); world.setWetness(car.wet);
    traffic.update(dt, car.vehicle, car.night);
    vehicleCollisions(ctx).update(dt);                                    // chocs joueur/trafic et trafic/trafic, avec la hauteur
    { const i2 = ctx.input; arsenal.update(dt, car.vehicle, { enabled: mode === 'car' && !(car.vehicle.destroyed || car.vehicle.broken) && !photoOn, fire: i2.down('fire'), next: i2.pressed('weapon') }); }
    carL.update(1 - sky.daylight, traffic.cars.map((o) => ({ x: o.v.state.x, y: world.groundAt(o.v.state.x, o.v.state.z), z: o.v.state.z, yaw: o.v.state.yaw })));
    { const r = car.vehicle.hp / car.vehicle.maxHp, step = r < 0.4 ? 2 : r < 0.75 ? 1 : 0;   // préviens quand l'état empire
      if (step > wearStep && !(car.vehicle.destroyed || car.vehicle.broken)) ctx.ui.toast(step === 2 ? 'Voiture très abîmée : répare-la (Échap, Boutique)' : 'Voiture abîmée : elle roule moins vite', { kind: 'info', duration: 3000 });
      wearStep = step; }
    if ((car.vehicle.destroyed || car.vehicle.broken) && mode === 'car' && !photoOn) {      // voiture détruite : au bout de 1,5 s on est éjecté, à pied
      towT += dt;
      if (towT > 1.5) {
        towT = 0; flying = false; cruise = false;
        walker.place(vs.x - Math.cos(vs.yaw) * 3.0, vs.z + Math.sin(vs.yaw) * 3.0, vs.yaw); walker.show(true); mode = 'foot'; rig.s.footYaw = vs.yaw; rig.snap();
        ctx.ui.toast('Voiture cassée. F : appeler la dépanneuse (' + repairCost(car.vehicle) + ' $)', { kind: 'info', duration: 5000 });
      }
    } else towT = 0;
    { const wp = mode === 'foot' ? walker.s : vs; trains.update(dt, wp.x, wp.z, ctx.time.now); }
    thinT -= dt;                                              // toutes les 3 s : on regarde les images par seconde
    if (thinT <= 0) {
      thinT = 3; const fps = ctx.perf.stats && ctx.perf.stats.fps;
      if (fps && fps < 30) thin = Math.max(0.25, thin - 0.15); else if (fps > 52 && thin < 1) thin = Math.min(1, thin + 0.05);
      world.setThin(thin); traffic.setThin(thin); wild.setThin && wild.setThin(thin);
    }
    const px = mode === 'car' || photoOn ? vs.x : walker.s.x, pz = mode === 'car' || photoOn ? vs.z : walker.s.z;
    mirT -= dt;
    if (mirT <= 0) {                                                // miroir de l'eau : seulement s'il y a de l'eau devant ou autour (coût d'un 2e rendu)
      mirT = 0.5; const q = world.quality, size = q === 'max' ? 512 : q === 'standard' ? 320 : 0;
      let near = false; const fw = ctx.camera.getWorldDirection(new ctx.THREE.Vector3()), fl = Math.hypot(fw.x, fw.z) || 1, hx = fw.x / fl, hz = fw.z / fl;
      if (size) for (let a = -0.9; a <= 0.9 && !near; a += 0.45) for (let d = 30; d <= 380; d += 70) {
        const c = Math.cos(a), sn = Math.sin(a), x = px + (hx * c - hz * sn) * d, z = pz + (hx * sn + hz * c) * d;
        if (heightAt(x, z) < SEA - 0.3) { near = true; break; }
      }
      world.water.setReflection(near, size);
    }
    villagers.update(dt, px, pz);
    wild.update(dt, px, pz, mode === 'car' ? Math.abs(sp) : walker.s.speed, mode === 'car');
    fx.update(dt);
    const fx_ = -Math.sin(vs.yaw), fz_ = -Math.cos(vs.yaw);
    lamp.position.set(vs.x + fx_ * 2, vs.y + 1.0, vs.z + fz_ * 2); lamp.target.position.set(vs.x + fx_ * 28, vs.y + 0.2, vs.z + fz_ * 28);
    lamp.intensity = mode === 'car' ? Math.max(0, 1 - sky.daylight * 1.4) * (2.4 + 0.8 * car.haze) : 0;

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
    if (ctx.input.pressed('aide')) { if (photoOn) photoNet = !photoNet; else { helpOn = !helpOn; helpT = 0; } }
    const near = mode === 'foot' && Math.hypot(walker.s.x - vs.x, walker.s.z - vs.z) < 5;
    hud.update(dt, { x: px, z: pz, yaw: mode === 'car' ? vs.yaw : rig.s.footYaw, speedKmh: mode === 'car' ? Math.abs(sp) * 3.6 : null, hour: sky.hour, hintText: photoOn ? (photoNet ? '' : 'Photo : ZQSD bouger, E/X monter/descendre, Maj vite, H masquer le texte, P quitter') : flying ? 'En vol : X descendre · Espace monter · E atterrir' : helpOn ? (mode === 'foot' ? HELP_FOOT : HELP_CAR) : mode === 'foot' && (car.vehicle.destroyed || car.vehicle.broken) ? 'F : appeler la dépanneuse · H : aide' : helpT > 0 ? HELP_START : near ? 'F : monter dans la voiture' : mode === 'car' && car.vehicle.hp < car.vehicle.maxHp && stations.devant(vs, vs.speed) ? 'K : réparer à l’atelier (' + repairCost(car.vehicle) + ' $)' : balades.texte(vs) });
    saveT += dt;
    if (santeSauvee !== null && car.vehicle) {                      // l'état de la voiture survit au rechargement
      const v = car.vehicle; if (santeSauvee <= 0) v.hurt(v.maxHp * 2); else if (santeSauvee < 1) v.hp = v.maxHp * santeSauvee;
      santeSauvee = null;
    }
    const sante = (car.vehicle.destroyed || car.vehicle.broken) ? 0 : car.vehicle.hp / car.vehicle.maxHp;
    if (sante !== santeVue) { santeVue = sante; ctx.save.set('sante', sante); ctx.save.flush && ctx.save.flush(); }
    if (saveT > 4) { saveT = 0; ctx.save.set('pos', { x: vs.x, z: vs.z, yaw: vs.yaw }); ctx.save.set('hour', sky.hour); }
  },
});
