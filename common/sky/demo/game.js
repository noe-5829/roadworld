// Démo : ciel complet + cycle jour/nuit réglable + chargement par zones (createStreamer) + préchauffage de trois caméras.
// Commandes : Z/S avancer/reculer · Q/D tourner · C changer de caméra (arrière → dessus → intérieur), sans pause.
// Adresse : ?style=flat · ?hour=18 · ?az=-90 (soleil couchant en face) · ?weather=clear|partly|cloudy|overcast|fog|rain|storm|snow · ?auto=1 (météo automatique)
//          · ?half=1 · ?quality=low · ?nowarm=1 (sans préchauffage, pour comparer)
import { defineGame } from '../../core/index.js';
import { createSky, attachSkyDebug } from '../index.js';
import { createStreamer, warmCameraModes, mergeStatic } from '../../render/index.js';

const Q = new URLSearchParams(location.search);
const VIEWS = ['arrière', 'dessus', 'intérieur'];
let ctx, sky, streamer, dbg, car, cockpit, cams, view = 0;
let x = 0, z = 0, yaw = 0, speed = 0;
const fwd = { x: 0, z: -1 }, pos = { x: 0, z: 0 };
const mats = {};

function buildCell(THREE, cell) {
  return function* (cx, cz) {                      // générateur : le travail est découpé en tranches (≤ 1 ms)
    const g = new THREE.Group();
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(cell, cell), (cx + cz) & 1 ? mats.a : mats.b);
    tile.rotation.x = -Math.PI / 2; tile.position.set(cell / 2, 0, cell / 2); tile.receiveShadow = true;
    g.add(tile);
    yield;
    let seed = cx * 7919 + cz * 104729;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const boxes = [];
    for (let i = 0; i < 7; i++) {
      const h = 3 + rnd() * 16, w = 4 + rnd() * 7;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats.box);
      m.position.set(4 + rnd() * (cell - 8), h / 2, 4 + rnd() * (cell - 8));
      m.castShadow = true; boxes.push(m); g.add(m);
    }
    yield;
    g.add(mergeStatic(boxes, { relativeTo: g, castShadow: true, dispose: true }));   // 7 blocs → 1 appel de rendu ; les 7 géométries d'origine sont libérées
    return g;
  };
}

// Voiture-témoin et habitacle : l'habitacle est CACHÉ hors de la vue intérieure et utilise d'autres matériaux (Phong, transparent) :
// sans préchauffage, ses shaders se compilent au premier passage en vue intérieure → pause.
function buildCar(THREE) {
  car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4.2), new THREE.MeshLambertMaterial({ color: 0xac1f1d }));
  body.position.y = 0.7; body.castShadow = true; car.add(body);
  cockpit = new THREE.Group(); cockpit.visible = false;
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 0.5), new THREE.MeshPhongMaterial({ color: 0x2a2a2a, shininess: 60 }));
  dash.position.set(0, 1.0, -0.9);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 20), new THREE.MeshPhongMaterial({ color: 0x111111 }));
  wheel.position.set(-0.4, 1.2, -0.55); wheel.rotation.x = -0.9;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.6), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.18 }));
  glass.position.set(0, 1.5, -1.1);
  cockpit.add(dash, wheel, glass);
  const camIn = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 2000);
  camIn.position.set(-0.4, 1.45, 0.2);
  cockpit.add(camIn);
  car.add(cockpit);
  return camIn;
}

export default defineGame({
  id: 'sky-demo', title: 'Démo ciel', saveSchema: 1,
  bindings: { accelerate: ['z', 'w', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'a', 'ArrowLeft'], right: ['d', 'ArrowRight'], camera: ['c'], pause: ['Escape', 'p'] },
  async init(c) {
    ctx = c;
    const THREE = ctx.THREE;
    if (Q.get('quality')) ctx.perf.setQuality(Q.get('quality'));
    const flat = Q.get('style') === 'flat';
    mats.a = new THREE.MeshLambertMaterial({ color: flat ? 0x8ccf6a : 0x5d8f4c });
    mats.b = new THREE.MeshLambertMaterial({ color: flat ? 0x7bc25a : 0x55844a });
    mats.box = new THREE.MeshLambertMaterial({ color: flat ? 0xf2e3c4 : 0xb9b2a2 });
    sky = createSky(ctx, { style: flat ? 'flat' : 'realistic', startHour: +(Q.get('hour') || 9), shadowsHalfRate: Q.get('half') === '1', sunAzimuth: +(Q.get('az') || 0) * Math.PI / 180,
      weather: Q.get('weather') || 'partly', weatherAuto: Q.get('auto') === '1' });
    const camIn = buildCar(THREE);
    ctx.scene.add(car);
    const camTop = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 1, 2000);
    cams = [ctx.camera, camTop, camIn];
    streamer = createStreamer(ctx, { cell: 48, build: buildCell(THREE, 48) });
    ctx.ui.loading.progress(0.6);
    streamer.update(pos, fwd);                                   // premières cellules, construites avant l'écran de jeu
    for (let i = 0; i < 80; i++) ctx.perf.runScheduled(50);
    // shaders, textures et géométries prêts pour les trois caméras ; l'habitacle caché est rendu visible le temps du préchauffage
    if (Q.get('nowarm') !== '1') await warmCameraModes(ctx, cams, [car]);
    dbg = attachSkyDebug(ctx, sky, { extra: () => VIEWS[view] + ' · cellules : ' + streamer.stats.visible + ' visibles, ' + streamer.stats.asleep + ' en veille' });
  },
  update(dt) {
    const i = ctx.input;
    yaw -= i.axis('left', 'right') * 1.6 * dt;
    speed += ((i.down('accelerate') ? 40 : i.down('brake') ? -15 : 0) - speed) * Math.min(1, 2 * dt);
    fwd.x = -Math.sin(yaw); fwd.z = -Math.cos(yaw);
    x += fwd.x * speed * dt; z += fwd.z * speed * dt;
    pos.x = x; pos.z = z;
    car.position.set(x, 0, z); car.rotation.y = yaw;
    if (i.pressed('camera')) {
      view = (view + 1) % 3;
      cockpit.visible = view === 2; car.children[0].visible = view !== 2;
      ctx.setCamera(cams[view]);
    }
    const cam = ctx.camera;
    if (view === 1) { cam.position.set(x, 160, z + 60); cam.lookAt(x, 0, z); }
    else if (view === 0) { cam.position.set(x - fwd.x * 12, 6, z - fwd.z * 12); cam.lookAt(x + fwd.x * 30, 7, z + fwd.z * 30); }
    streamer.update(pos, fwd);
    sky.update(dt);
    sky.follow({ x, y: 0, z });
    dbg.update();
  },
});
