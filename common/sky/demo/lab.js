// Banc d'essai du ciel (outil de développement, non précaché) : une scène minimale, une caméra FIXE, pour comparer des images heure par heure.
// Adresse : ?hour=21 · ?weather=clear|partly|cloudy|overcast|fog|rain|storm|snow · ?look=sun|moon|ground · ?yaw=90&pitch=10 (degrés, 0 = Z−) · ?fov=60
//          · ?biome=desert|jungle|swamp|taiga|tundra|snow|plains|forest|savanna|badlands|beach|ocean|birch (climat : brume teintée, météo) · ?draw=380 (distance d'apparition du décor)
//          · ?lamps=1 (rue de lampadaires + trois voitures de trafic avec leurs flaques : `nightlights.js`) · ?beams=1 (faisceaux doux de common/sky ; ?haze=0..1) · ?phong=1 (essai : remplace les matériaux Lambert du monde par des Phong sans reflet = éclairage par pixel)
//          · ?world=1&at=x,z (le vrai monde commun, caméra libre au sol ; ?h=hauteur de la caméra) · ?ground=grass|snow|road · ?lights=1 (phares allumés) · ?quality=low|medium|high · ?az=-90 · ?moon=0.8 · ?bench=1 (mesure de temps de rendu)
// Pour les captures : globalThis.__lab = { sky, ctx, THREE } ; globalThis.__ready passe à true quand la scène est prête.
import { defineGame } from '../../core/index.js';
import { createSky, SESSION_PLAN, SESSION_CYCLE, createHeadlightBeams, createStreetLights, createCarLights } from '../index.js';
import { createWorld, heightAt, biomeAt, S, roadX, roadZ, halfWidth } from '../../world/index.js';

const Q = new URLSearchParams(location.search);
let ctx, sky, THREE, car, world, beams, lamps, carLights;
const demoCars = [];
const phongOf = new Map();
function toPhong() {                    // essai du correctif « éclairage par pixel » : même couleur, mêmes options, mais Phong (sans reflet brillant)
  ctx.scene.traverse((o) => {
    const m = o.material; if (!m || !m.isMeshLambertMaterial) return;
    let p = phongOf.get(m);
    if (!p) { p = new THREE.MeshPhongMaterial({ color: m.color, vertexColors: m.vertexColors, map: m.map, transparent: m.transparent, opacity: m.opacity, side: m.side, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, fog: m.fog, specular: 0x000000, shininess: 0 }); phongOf.set(m, p); }
    o.material = p;
  });
}
const target = { x: 0, y: 0, z: 0 };

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshPhongMaterial({ color, shininess: 8 }));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  const trunk = box(0.5 * s, 2.2 * s, 0.5 * s, 0x5b4630, 0, 1.1 * s, 0);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(2.0 * s, 5.5 * s, 7), new THREE.MeshPhongMaterial({ color: 0x2f6b3a, flatShading: true, shininess: 4 }));
  crown.position.y = 4.6 * s; crown.castShadow = true;
  g.add(trunk, crown); g.position.set(x, 0, z); return g;
}

export default defineGame({
  id: 'sky-lab', title: 'Banc d’essai du ciel', saveSchema: 1,
  bindings: { pause: ['Escape', 'p'] },
  async init(c) {
    ctx = c; THREE = ctx.THREE;
    if (Q.get('quality')) ctx.perf.setQuality(Q.get('quality'));
    sky = createSky(ctx, {
      ...(Q.get('horizon') === '1' ? { horizon: { heightAt, sea: 0, biomeAt, roads: { S, roadX, roadZ, halfWidth } } } : {}),   // ?horizon=1 : relief lointain (montagnes à 3–10 km)
      ...(Q.get('surface') === '1' ? { surface: true } : {}),                // ?surface=1&wet=1&snowg=0 : sol mouillé / enneigé
      ...(Q.get('plan') === 'session' ? { plan: SESSION_PLAN, dayLengthSec: SESSION_CYCLE } : {}),   // ?plan=session : le jour court de Chaos Road et de Libre
      ...(Q.get('night') != null ? { nightLevel: +Q.get('night') } : {}), ...(Q.get('moonlight') != null ? { moonLight: +Q.get('moonlight') } : {}), ...(Q.get('moonh') != null ? { moonHeight: +Q.get('moonh') } : {}),
      style: Q.get('style') === 'flat' ? 'flat' : 'realistic', startHour: +(Q.get('hour') || 12), weather: Q.get('weather') || 'partly',
      sunAzimuth: +(Q.get('az') || 0) * Math.PI / 180, moonPhase: Q.get('moon') != null ? +Q.get('moon') : undefined, weatherAuto: false,
    });
    if (Q.get('world') === '1') {
      const at = (Q.get('at') || '0,0').split(',').map(Number); target.x = at[0]; target.z = at[1];
      world = createWorld(ctx, { quality: Q.get('q') || 'max' });
      await world.load(() => {}, { x: target.x, z: target.z, r: 420 });
      await world.prebuild(target.x, target.z, 360, () => {});
      target.y = world.groundAt(target.x, target.z);
      const yaw = (+Q.get('yaw') || 0) * Math.PI / 180;
      car = new THREE.Group();
      car.add(box(1.9, 0.7, 4.2, 0x9b2c2c, 0, 0.6, 0), box(1.6, 0.6, 2.2, 0x1e2630, 0, 1.2, 0.2));
      const cx = target.x + Math.sin(yaw) * 9, cz = target.z - Math.cos(yaw) * 9;
      car.position.set(cx, world.groundAt(cx, cz), cz); car.rotation.y = -yaw - (+Q.get('cyaw') || 0) * Math.PI / 180; ctx.scene.add(car);   // ?cyaw = cap de la voiture par rapport à la caméra (0 : on la voit de dos, 180 : de face, 90 : de profil)
      if (Q.get('lights') === '1') for (const sx of [-0.65, 0.65]) {
        const sp = new THREE.SpotLight(0xfff1d0, 1.6, 90, 0.5, 0.6, 1.2); sp.position.set(sx, 0.75, -2.0); sp.target.position.set(sx * 0.4, 0, -40); car.add(sp, sp.target);
      }
    } else {
      const g = Q.get('ground') || 'grass';
      const col = g === 'snow' ? 0xf4f7fb : g === 'road' ? 0x3a3d42 : 0x5d8f4c;
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000, 1, 1), new THREE.MeshPhongMaterial({ color: col, shininess: g === 'snow' ? 30 : 6 }));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ctx.scene.add(ground);
      if (g !== 'snow') { const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 4000), new THREE.MeshPhongMaterial({ color: 0x3a3d42, shininess: 20 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; ctx.scene.add(road); }
      // décor de repère : arbres, murs, une voiture en boîtes (avec phares si ?lights=1)
      for (let i = 0; i < 26; i++) { const a = i * 2.399, r = 14 + (i * 37) % 120; ctx.scene.add(tree(Math.sin(a) * r, -Math.cos(a) * r - 10, 0.8 + (i % 4) * 0.25)); }
      for (let i = 0; i < 6; i++) ctx.scene.add(box(10, 6 + i, 8, 0xc9c1b0, -30 + i * 14, (6 + i) / 2, -70 - i * 18));
      car = new THREE.Group();
      car.add(box(1.9, 0.7, 4.2, 0x9b2c2c, 0, 0.6, 0), box(1.6, 0.6, 2.2, 0x1e2630, 0, 1.2, 0.2));
      car.position.set(0, 0, -9); ctx.scene.add(car);
      if (Q.get('lights') === '1') {
        for (const sx of [-0.65, 0.65]) {
          const s = new THREE.SpotLight(0xfff1d0, 1.6, 90, 0.5, 0.6, 1.2);
          s.position.set(sx, 0.75, -2.0); s.target.position.set(sx * 0.4, 0, -40); car.add(s, s.target);
          const lens = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff6dd })); lens.position.set(sx, 0.75, -2.12); car.add(lens);
        }
      }
    }
    if (Q.get('beams') === '1') beams = createHeadlightBeams(ctx, car);
    globalThis.__lab = { sky, ctx, THREE, beams, car, world };
    if (Q.get('lamps') === '1') {
      lamps = createStreetLights(ctx); carLights = createCarLights(ctx);
      const pts = []; for (let i = 0; i < 14; i++) { pts.push(-6, 0, -6 - i * 22, 6, 0, -17 - i * 22); }
      lamps.set('rue', pts);
      for (const [x, z, yaw] of [[-2.2, -30, 0], [2.2, -70, Math.PI], [-2.2, -110, 0]]) { const m = new THREE.Group(); m.add(box(1.9, 0.7, 4.2, 0x2a3a6a, 0, 0.6, 0), box(1.6, 0.6, 2.2, 0x1e2630, 0, 1.2, 0.2)); m.position.set(x, 0, z); m.rotation.y = yaw; ctx.scene.add(m); demoCars.push({ x, y: 0, z, yaw }); }
    }
    if (Q.get('biome')) sky.setBiome(Q.get('biome'));
    if (Q.get('draw')) sky.setDrawDistance(+Q.get('draw'));
    if (Q.get('bow') != null) sky.setRainbow(+Q.get('bow'));
    if (sky.surface && (Q.get('wet') != null || Q.get('snowg') != null)) sky.surface.set(+(Q.get('wet') || 0), +(Q.get('snowg') || 0));
    ctx.camera.fov = +(Q.get('fov') || 62); ctx.camera.updateProjectionMatrix();
    globalThis.__ready = false;
  },
  update(dt) {
    sky.update(dt);
    const cam = ctx.camera, look = Q.get('look');
    const ox = target.x, oz = target.z, oy = (world ? target.y : 0) + (+Q.get('h') || 1.7);
    cam.position.set(ox, oy, oz);
    if (look === 'anti') {                                                    // dos au soleil : pour voir l'arc-en-ciel (42° autour de ce point)
      const v = sky.sunDir; cam.lookAt(cam.position.x - v.x * 100, cam.position.y + (+(Q.get('pitch') ?? 18)) * 1.7, cam.position.z - v.z * 100);
    } else if (look === 'sun' || look === 'moon') {
      const v = look === 'sun' ? sky.sunDir : sky.moonDir;                       // direction (unitaire) VERS l'astre
      const dy = +(Q.get('dy') || 0);                                            // décalage en hauteur (degrés) : garder l'astre dans le tiers haut de l'image
      const el = Math.asin(Math.max(-1, Math.min(1, v.y))) + dy * Math.PI / 180, hz = Math.hypot(v.x, v.z) || 1;
      cam.lookAt(ox + v.x / hz * Math.cos(el) * 100, oy + Math.sin(el) * 100, oz + v.z / hz * Math.cos(el) * 100);
    } else {
      const yaw = (+Q.get('yaw') || 0) * Math.PI / 180, pitch = (+(Q.get('pitch') ?? (look === 'ground' ? -25 : 8))) * Math.PI / 180;
      cam.lookAt(ox + Math.sin(yaw) * Math.cos(pitch) * 100, oy + Math.sin(pitch) * 100, oz - Math.cos(yaw) * Math.cos(pitch) * 100);
    }
    if (world) world.update(cam.position, { x: Math.sin((+Q.get('yaw') || 0) * Math.PI / 180), z: -Math.cos((+Q.get('yaw') || 0) * Math.PI / 180) }, dt, ctx.time.now, sky.daylight);
    if (lamps) { lamps.update(1 - sky.daylight, cam.position); carLights.update(1 - sky.daylight, demoCars); }
    if (beams) beams.update(1 - sky.daylight, +(Q.get('haze') ?? 0.3));
    if (Q.get('phong') === '1') toPhong();
    sky.follow(cam.position);
    globalThis.__ready = true;
  },
});
