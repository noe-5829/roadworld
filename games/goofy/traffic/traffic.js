// Groupe de modules (50-traffic.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { staticVehicle } from '../../../common/vehicles/index.js';
import { $, save } from '../player/player-1.js';
import { scene, useEnv } from '../render/render-1.js';
import { paint, profileGeo, xform } from '../tools/tools.js';
import { ROAD_SP, clamp, roadOffset, surfaceAt, wig } from '../world/world-1.js';

// ======== traffic/50-traffic.js ========
// ================= circulation =================
export const traffic = [];
const MAXT = 12;
let trafficTimer = 1;
const TRAFFIC_COLORS = [0xc0392b, 0x2980b9, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x2c3e50, 0x8e44ad, 0xe67e22, 0x95a5a6];
export const CAR_NAME = { hatch: 'Citadine', taxi: 'Taxi', sport: 'Voiture de sport', pickup: 'Pick-up', van: 'Camionnette', ambulance: 'Ambulance', bus: 'Bus', truck: 'Camion' };
// les véhicules qu'on croise : citadines et taxis surtout, quelques sportives, des utilitaires, parfois une ambulance, un bus, un camion
export function pickCarType(city) {
  const r = Math.random();
  if (city) return r < 0.4 ? 'hatch' : r < 0.58 ? 'taxi' : r < 0.68 ? 'sport' : r < 0.8 ? 'pickup' : r < 0.9 ? 'van' : r < 0.94 ? 'ambulance' : 'truck';
  return r < 0.38 ? 'hatch' : r < 0.5 ? 'taxi' : r < 0.6 ? 'sport' : r < 0.72 ? 'pickup' : r < 0.84 ? 'van' : r < 0.88 ? 'ambulance' : r < 0.94 ? 'bus' : 'truck';
}
const BUS_COLORS = [0x2f6fb5, 0xc0392b, 0x2e8b57, 0xe08a1e];
export function carColor(type) {
  if (type === 'taxi') return 0xf5a400;
  if (type === 'ambulance') return 0xf4f6f7;
  if (type === 'bus') return BUS_COLORS[Math.random() * BUS_COLORS.length | 0];
  return TRAFFIC_COLORS[Math.random() * TRAFFIC_COLORS.length | 0];
}

const trafficMat = useEnv(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3 }), 0.65);
const lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const GLASS = 0x0f1b28;
const TRIM = 0x15171a;
const HEADC = 0xfff1c9;
const TAILC = 0xc41c1c;
const trafficCache = new Map();
const wheelCache = new Map();

export function buildTraffic(type, hex) {
  const key = type + hex;
  let e = trafficCache.get(key); if (e) return e;
  const body = [], lamp = [];
  const P_ = (g, c, x, y, z) => { const q = paint(GS.plain(g), c); if (x !== undefined) xform(q, x, y, z); return q; };
  const bx = (w, h, d, c, x, y, z, list) => (list || body).push(P_(new THREE.BoxGeometry(w, h, d), c, x, y, z));
  const lights = (hz, tz, y, sx, w) => { for (const s of [-1, 1]) { bx(w || 0.36, 0.12, 0.05, HEADC, s * sx, y, hz, lamp); bx(w || 0.36, 0.12, 0.05, TAILC, s * sx, y, tz, lamp); } };
  let circles;
  if (type === 'hatch' || type === 'taxi') {
    body.push(P_(profileGeo([[-1.9, 0.32], [-1.96, 0.56], [-1.78, 0.72], [-1.0, 0.8], [-0.5, 0.84], [1.25, 0.84], [1.9, 0.76], [1.96, 0.5], [1.9, 0.32]], 1.8, 0.08), hex));
    body.push(P_(profileGeo([[-0.5, 0.86], [0.02, 1.28], [0.95, 1.32], [1.45, 0.86]], 1.56, 0.025), GLASS));
    body.push(P_(profileGeo([[0.0, 1.27], [0.06, 1.36], [0.9, 1.38], [0.97, 1.3]], 1.6, 0.03), hex));
    bx(1.7, 0.2, 0.1, TRIM, 0, 0.4, -2.0); bx(1.7, 0.2, 0.1, TRIM, 0, 0.4, 2.0);
    lights(-2.02, 2.02, 0.66, 0.55);
    circles = [{ z: 0, r: 2.1 }];
    if (type === 'taxi') {                                           // lanterne de toit et damier sur les flancs
      for (let i = 0; i < 12; i++) for (const s of [-1, 1]) bx(0.04, 0.1, 0.2, i & 1 ? 0x141414 : 0xf4f4ee, s * 0.905, 0.6, -1.2 + i * 0.22);
      bx(0.5, 0.05, 0.22, TRIM, 0, 1.41, 0.45); bx(0.56, 0.17, 0.26, 0xffe48a, 0, 1.52, 0.45, lamp);
    }
  } else if (type === 'sport') {                                     // coupé bas et large, aileron, prise d'air sur le capot
    body.push(P_(profileGeo([[-2.0, 0.3], [-2.08, 0.5], [-1.9, 0.64], [-1.2, 0.7], [-0.7, 0.74], [1.2, 0.78], [1.9, 0.72], [1.98, 0.5], [1.9, 0.3]], 1.92, 0.08), hex));
    body.push(P_(profileGeo([[-0.7, 0.76], [-0.1, 1.1], [0.7, 1.12], [1.3, 0.78]], 1.58, 0.025), GLASS));
    body.push(P_(profileGeo([[-0.1, 1.09], [-0.06, 1.16], [0.66, 1.17], [0.72, 1.1]], 1.6, 0.03), hex));
    bx(0.5, 0.06, 0.9, TRIM, 0, 0.73, -1.3);
    bx(1.7, 0.05, 0.3, TRIM, 0, 1.03, 1.84); for (const sx of [-1, 1]) bx(0.06, 0.26, 0.1, TRIM, sx * 0.7, 0.9, 1.82);
    bx(1.8, 0.16, 0.1, TRIM, 0, 0.38, -2.04); bx(1.8, 0.18, 0.1, TRIM, 0, 0.38, 2.0);
    lights(-2.08, 2.0, 0.6, 0.62, 0.42);
    circles = [{ z: 0, r: 2.1 }];
  } else if (type === 'pickup') {
    body.push(P_(profileGeo([[-2.3, 0.32], [-2.36, 0.6], [-2.12, 0.78], [-1.2, 0.86], [-0.75, 0.88], [2.3, 0.88], [2.36, 0.62], [2.3, 0.32]], 1.9, 0.08), hex));
    body.push(P_(profileGeo([[-1.2, 0.9], [-0.72, 1.42], [0.28, 1.46], [0.56, 0.9]], 1.64, 0.025), GLASS));
    body.push(P_(profileGeo([[-0.72, 1.4], [-0.68, 1.48], [0.22, 1.5], [0.26, 1.42]], 1.68, 0.03), hex));
    bx(1.8, 0.3, 1.9, 0x2c2f34, 0, 1.0, 1.45);
    bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, -2.38); bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, 2.4);
    lights(-2.42, 2.42, 0.7, 0.62);
    circles = [{ z: -0.5, r: 2.1 }, { z: 1.2, r: 1.9 }];
  } else if (type === 'van' || type === 'ambulance') {
    body.push(P_(profileGeo([[-2.2, 0.32], [-2.28, 0.7], [-2.12, 1.3], [-1.72, 1.78], [2.15, 1.8], [2.25, 1.4], [2.25, 0.32]], 1.95, 0.1), hex));
    body.push(P_(profileGeo([[-2.18, 1.22], [-1.77, 1.76], [-1.42, 1.76], [-1.46, 1.22]], 1.7, 0.02), GLASS));
    for (const s of [-1, 1]) bx(0.03, 0.42, 1.0, GLASS, s * 1.0, 1.42, -1.0);
    bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, -2.25); bx(1.8, 0.2, 0.1, TRIM, 0, 0.4, 2.3);
    lights(-2.3, 2.3, 0.7, 0.65, 0.34);
    circles = [{ z: -0.4, r: 2.2 }, { z: 1.4, r: 2.0 }];
    if (type === 'ambulance') {                                      // bande et croix rouges, gyrophare de toit
      for (const sx of [-1, 1]) { bx(0.03, 0.2, 3.9, 0xd6231b, sx * 0.99, 0.98, 0.15); bx(0.03, 0.46, 0.13, 0xd6231b, sx * 0.99, 1.4, 1.0); bx(0.03, 0.13, 0.46, 0xd6231b, sx * 0.99, 1.4, 1.0); }
      bx(0.9, 0.08, 0.26, TRIM, 0, 1.84, -1.1); bx(0.28, 0.1, 0.2, 0xff0400, -0.26, 1.91, -1.1, lamp); bx(0.28, 0.1, 0.2, 0x0a28ff, 0.26, 1.91, -1.1, lamp);
    }
  } else if (type === 'bus') {                                       // autobus : caisse de couleur, pavillon et bandeau blancs, vitres, porte avant
    bx(2.4, 1.9, 9.0, hex, 0, 1.75, 0); bx(2.1, 0.5, 9.0, TRIM, 0, 0.55, 0);
    bx(2.46, 0.14, 9.06, 0xeceff1, 0, 2.74, 0); bx(2.46, 0.12, 9.06, 0xeceff1, 0, 1.12, 0);
    for (const sx of [-1, 1]) {
      bx(0.04, 0.8, 7.6, GLASS, sx * 1.21, 2.1, 0.5);
      for (let i = 0; i < 6; i++) bx(0.06, 0.82, 0.12, hex, sx * 1.215, 2.1, -3.2 + i * 1.45);
    }
    bx(0.04, 1.6, 1.0, 0x1b2127, 1.21, 1.7, -3.55);
    bx(2.1, 1.0, 0.05, GLASS, 0, 2.15, -4.52); bx(1.5, 0.24, 0.05, 0xffb347, 0, 2.62, -4.53, lamp); bx(1.9, 0.7, 0.05, GLASS, 0, 2.1, 4.52);
    bx(2.4, 0.3, 0.14, TRIM, 0, 0.62, -4.55); bx(2.4, 0.3, 0.14, TRIM, 0, 0.62, 4.55);
    lights(-4.58, 4.58, 0.9, 0.9, 0.4);
    circles = [{ z: -3.2, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
  } else { // camion
    bx(2.3, 2.1, 2.2, hex, 0, 1.7, -4);
    bx(2.1, 0.7, 0.08, GLASS, 0, 2.3, -5.11);
    bx(2.5, 2.8, 6.4, 0xdcdcdc, 0, 2.2, 0.6);
    bx(2.2, 0.4, 9.4, TRIM, 0, 0.75, -0.2);
    lights(-5.14, 4.53, 0.9, 0.8, 0.4);
    circles = [{ z: -3.8, r: 2.4 }, { z: 0, r: 2.4 }, { z: 3.2, r: 2.4 }];
  }
  e = { body: GS.mergeGeos(body), lamp: GS.mergeGeos(lamp), circles };
  trafficCache.set(key, e);
  return e;
}
function wheelGeo(rad) {
  const k = rad.toFixed(2);
  let g = wheelCache.get(k); if (g) return g;
  const parts = [];
  const tire = new THREE.CylinderGeometry(rad, rad, 0.32, 14); tire.rotateZ(Math.PI / 2);
  parts.push(paint(GS.plain(tire), 0x0d0d0f));
  const rim = new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, 0.34, 10); rim.rotateZ(Math.PI / 2);
  parts.push(paint(GS.plain(rim), 0x7d838b));
  for (let i = 0; i < 3; i++) parts.push(xform(paint(GS.plain(new THREE.BoxGeometry(0.36, rad * 1.3, 0.07)), 0xc4c9cf), 0, 0, 0, i * Math.PI / 3));
  g = GS.mergeGeos(parts); wheelCache.set(k, g); return g;
}
// Modèles de la bibliothèque dès qu'ils sont chargés (sinon les boîtes ci-dessus). La police pose sa propre carrosserie sur une
// citadine : ses teintes ne sont pas dans les palettes civiles, elle garde donc les boîtes. Pick-up, camionnette, camion : pas de modèle.
const LIB = { hatch: ['sedan', 'sedan', 'berline_b', 'berline_b', 'suv'], sport: ['sport', 'coupe'], taxi: ['taxi'], ambulance: ['ambulance'], bus: ['bus', 'bus', 'bus_scolaire'] };
const libCache = new Map();
const LOD_FAR = 60;
function libTraffic(type, hex) {
  const civil = type === 'hatch' || type === 'sport' ? TRAFFIC_COLORS.includes(hex) : true;
  if (!LIB[type] || !civil) return null;
  const id = LIB[type][Math.random() * LIB[type].length | 0], key = id + '|' + (id === 'taxi' || id === 'ambulance' || id === 'bus_scolaire' ? 0 : hex);
  let e = libCache.get(key); if (e) return e;
  const m = staticVehicle(host.ctx, id, hex); if (!m) return null;
  const box = buildTraffic(type, hex);
  box.body.computeBoundingBox();
  const k = m.length / (box.body.boundingBox.max.z - box.body.boundingBox.min.z);     // cercles de collision à la longueur du modèle
  e = { body: m.body, lamp: m.lamp, wheels: m.wheels, circles: box.circles.map((c) => ({ z: c.z * k, r: c.r })) };
  libCache.set(key, e);
  return e;
}
export function makeTrafficCar(type, hex) {
  const lib = libTraffic(type, hex), e = lib || buildTraffic(type, hex);
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const bm = new THREE.Mesh(e.body, trafficMat); bm.castShadow = true;
  const lm = new THREE.Mesh(e.lamp, lightsMat);
  if (!lib) g.add(bm, lm);
  else {                                                   // le modèle détaillé coûte 4 fois plus : au-delà de 60 m, les boîtes suffisent
    const box = buildTraffic(type, hex), lod = new THREE.LOD(), near = new THREE.Group(), far = new THREE.Group();
    const fb = new THREE.Mesh(box.body, trafficMat); fb.castShadow = true;
    near.add(bm, lm); far.add(fb, new THREE.Mesh(box.lamp, lightsMat));
    lod.addLevel(near, 0); lod.addLevel(far, LOD_FAR); g.add(lod);
  }
  const spins = [], wheels = [];
  const rad = { hatch: 0.34, taxi: 0.34, sport: 0.33, pickup: 0.4, van: 0.38, ambulance: 0.38, bus: 0.5, truck: 0.5 }[type];
  const zs = { hatch: [-1.2, 1.2], taxi: [-1.2, 1.2], sport: [-1.25, 1.25], pickup: [-1.5, 1.5], van: [-1.5, 1.5], ambulance: [-1.5, 1.5], bus: [-2.9, 2.5], truck: [-3.6, 0.8, 2.6] }[type];
  const track = type === 'hatch' || type === 'taxi' ? 0.9 : type === 'sport' ? 0.93 : type === 'truck' ? 1.0 : type === 'bus' ? 1.12 : 0.95;
  const wg = lib ? null : wheelGeo(rad);
  const places = lib ? lib.wheels : zs.flatMap((z) => [-1, 1].map((sx) => ({ geo: wg, x: sx * track, y: rad, z })));
  for (const w of places) {
    const sp = new THREE.Group();
    sp.position.set(w.x, w.y, w.z);
    sp.add(new THREE.Mesh(w.geo, trafficMat));
    g.add(sp); spins.push(sp);
  }
  g.userData.lib = !!lib;
  scene.add(g);
  return { g, spins, circles: e.circles, body: bm };
}

// niveau de détail (agent 14, tâche 4) : au-delà de LOD_FAR, carrosserie et roues fondues en un maillage (feux à part)
const MERGE_FAR = 90, farCache = new Map();
export function setTrafficFar(T, far) {
  const g = T.g;
  if (g.userData.lib) { for (const s of T.spins) s.visible = !far; return; }   // modèle détaillé : la carrosserie change déjà seule (THREE.LOD)
  if (far && !T.farMesh) {
    let geo = farCache.get(T.body.geometry);
    if (!geo) {
      const parts = [T.body.geometry.clone()];
      for (const s of T.spins) { const w = s.children[0].geometry.clone(); w.translate(s.position.x, s.position.y, s.position.z); parts.push(w); }
      geo = GS.mergeGeos(parts); farCache.set(T.body.geometry, geo);
    }
    T.farMesh = new THREE.Mesh(geo, trafficMat); g.add(T.farMesh);
  }
  if (T.farMesh) T.farMesh.visible = far;
  T.body.visible = !far;
  for (const s of T.spins) s.visible = !far;
}

export function laneX(k, z, zdir) { return k * ROAD_SP + wig(z, k) + 3.3 * (zdir < 0 ? 1 : -1); }

function trySpawnTraffic() {
  if (Math.abs(roadOffset(GS.P.x, GS.P.z)) > 500) return;
  const k = Math.round(GS.P.x / ROAD_SP);
  const zdir = Math.random() < 0.5 ? -1 : 1;
  const z = GS.P.z + (Math.random() < 0.5 ? 1 : -1) * (420 + Math.random() * 180);
  for (const o of traffic) if (o.k === k && o.zdir === zdir && Math.abs(o.z - z) < 60) return;
  const type = pickCarType(false);
  const m = makeTrafficCar(type, carColor(type));
  const v = 18 + Math.random() * 14 + (type === 'sport' ? 8 : type === 'ambulance' ? 5 : type === 'bus' ? -4 : 0);
  traffic.push({ type, g: m.g, body: m.body, spins: m.spins, circles: m.circles, k, z, zdir, v, vt: v, x: laneX(k, z, zdir), y: 0, yaw: 0, fx: 0, fz: zdir, pitch: 0, base: v, wOn: true });
}

export function updateTraffic(dt) {
  trafficTimer -= dt;
  if (trafficTimer <= 0) { trafficTimer = 0.7; if (traffic.length < MAXT) trySpawnTraffic(); }
  for (let i = traffic.length - 1; i >= 0; i--) {
    const T = traffic[i];
    if (Math.hypot(T.x - GS.P.x, T.z - GS.P.z) > 800) { scene.remove(T.g); traffic.splice(i, 1); continue; }
    // vitesse souhaitée : ralentir derrière un véhicule ou devant le joueur
    let vt = T.base;
    for (const o of traffic) {
      if (o === T || o.k !== T.k || o.zdir !== T.zdir) continue;
      const gap = (o.z - T.z) * T.zdir - 6;
      if (gap > 0 && gap < 40) vt = Math.min(vt, o.v, Math.max(0, gap * 1.2));
    }
    // le joueur sur son passage (la route est souvent en biais) : freiner assez tôt pour s'arrêter avant le contact, long camion compris
    let nose = 0, wide = 0;
    for (const c of T.circles) { nose = Math.max(nose, c.r - c.z); wide = Math.max(wide, c.r); }
    const ahead = (GS.P.z - T.z) * T.zdir, gp = ahead - nose - 2.7;            // 1,7 = rayon du joueur (collideTraffic), 1 m de marge
    if (ahead > 0 && gp < 90 && GS.P.alt < 2 && Math.abs(GS.P.x - laneX(T.k, GS.P.z, T.zdir)) < wide + 2) vt = Math.min(vt, Math.sqrt(16 * Math.max(0, gp)));
    if (T.stun > 0) { T.stun -= dt; vt = 0; }                    // bousculée : elle s'arrête un instant
    T.v += clamp(vt - T.v, -25 * dt, 6 * dt);

    const dxdz = (wig(T.z + 1, T.k) - wig(T.z - 1, T.k)) / 2;
    T.z += T.zdir * T.v * dt / Math.sqrt(1 + dxdz * dxdz);
    if (T.off) T.off *= Math.exp(-dt * 0.25);                    // après une bousculade, elle revient doucement dans sa file
    T.x = laneX(T.k, T.z, T.zdir) + (T.off || 0);
    const dxv = dxdz * T.zdir, dzv = T.zdir, l = Math.hypot(dxv, dzv);
    T.fx = dxv / l; T.fz = dzv / l;
    T.yaw = Math.atan2(-T.fx, -T.fz);
    const hf = surfaceAt(T.x + T.fx * 1.8, T.z + T.fz * 1.8), hb = surfaceAt(T.x - T.fx * 1.8, T.z - T.fz * 1.8);
    T.y = (hf + hb) / 2;
    T.pitch = Math.atan2(hf - hb, 3.6);
    const dd = Math.hypot(T.x - GS.P.x, T.z - GS.P.z), nearC = dd < (T.g.userData.lib ? MERGE_FAR : 40);   // voitures simples : carrosserie et roues fondues dès 40 m
    if (nearC) for (const s of T.spins) s.rotation.x -= T.v * dt / 0.4;
    if (nearC !== T.wOn) { T.wOn = nearC; setTrafficFar(T, !nearC); }
    T.body.castShadow = dd < 125;
    T.g.visible = dd < 640;
  }
}


// ---- collisions et destruction ----
GS.carsDestroyed = save.c | 0;
export const wrecks = [];
export function destroyTraffic(T, i, power, lite) {
  if (!T.wOn) { T.wOn = true; setTrafficFar(T, false); }   // l'épave repart du modèle complet
  GS.createExplosion(T.x, T.y, T.z, power, lite);
  traffic.splice(i, 1);
  if (lite) scene.remove(T.g);
  else {   // l'épave est projetée en avant en tournoyant, puis retombe et explose une seconde fois
    const fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), sp = 16 + 9 * power + Math.hypot(GS.P.vx, GS.P.vz) * 0.45;
    wrecks.push({ g: T.g, x: T.x, y: T.y, z: T.z, vx: fx * sp + (Math.random() - 0.5) * 6, vz: fz * sp + (Math.random() - 0.5) * 6, vy: 11 + Math.random() * 6,
      sx: (Math.random() - 0.5) * 7, sy: (Math.random() - 0.5) * 5, sz: (Math.random() - 0.5) * 8, rx: T.pitch || 0, ry: T.yaw, rz: 0, age: 0, pf: 0 });
  }
  GS.carsDestroyed++;
  GS.addMoney(GS.CAR_REW[T.type] || 30, CAR_NAME[T.type] || 'Voiture');
  GS.heatAdd(9, 'voiture');
}
// ---- petits chocs : bosses et vitres fêlées ----
const BUMP_MAX = 12;                 // m/s d'écart : au-delà, la voiture explose comme avant
const CRACKED = 0xa9b8c4;
// découpe les grandes faces pour que la tôle puisse se plier (critère par arête : les voisines coupent au même endroit, sans trou)
function subdivide(geo, max) {
  const names = Object.keys(geo.attributes), src = names.map((n) => geo.attributes[n]), out = names.map(() => []), isGlass = [];
  const colors = geo.attributes.color, glass = geo.userData.glass, ref = new THREE.Color(GLASS), refL = ref.clone().convertSRGBToLinear();
  const near = (i, c) => Math.abs(colors.getX(i) - c.r) + Math.abs(colors.getY(i) - c.g) + Math.abs(colors.getZ(i) - c.b) < 0.004;
  const vert = (i) => src.map((a) => Array.from(a.array.slice(i * a.itemSize, (i + 1) * a.itemSize)));
  const d2 = (a, b) => (a[0][0] - b[0][0]) ** 2 + (a[0][1] - b[0][1]) ** 2 + (a[0][2] - b[0][2]) ** 2;
  const emit = (a, b, c, gl) => {
    const e = [d2(a, b), d2(b, c), d2(c, a)], k = e.indexOf(Math.max(...e));
    if (e[k] <= max * max) { for (const v of [a, b, c]) v.forEach((x, n) => out[n].push(...x)); isGlass.push(gl); return; }
    const [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], m = p.map((x, n) => x.map((y, j) => (y + q[n][j]) / 2));
    emit(p, m, r, gl); emit(m, q, r, gl);
  };
  const pos = names.indexOf('position'); if (pos > 0) { [names[0], names[pos]] = [names[pos], names[0]]; [src[0], src[pos]] = [src[pos], src[0]]; }
  for (let i = 0; i < geo.attributes.position.count; i += 3) {
    let gl = null;                                                              // vitre ? marquée (.glb) ou à la teinte des boîtes
    if (glass) { if (glass.some((g) => i >= g.start && i < g.start + g.count)) gl = 'lin'; }
    else if (colors && near(i, ref)) gl = 'raw'; else if (colors && near(i, refL)) gl = 'lin';
    emit(vert(i), vert(i + 1), vert(i + 2), gl);
  }
  const g = new THREE.BufferGeometry();
  names.forEach((n, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[k]), src[k].itemSize)));
  const col = g.attributes.color;
  if (col) isGlass.forEach((gl, t) => {
    if (!gl) return;
    const c = new THREE.Color(CRACKED); if (gl === 'lin') c.convertSRGBToLinear();           // une seule teinte, comme sur ta voiture
    for (let j = 0; j < 3; j++) col.setXYZ(t * 3 + j, c.r, c.g, c.b);
  });
  g.userData.glass = null; g.userData.dented = true;
  return g;
}
// enfonce la tôle autour de (lx, lz) vers (dx, dz), en repère voiture
function dentMesh(T, mesh, lx, lz, dx, dz, depth) {
  if (!mesh.geometry.userData.dented) {                                          // première bosse : une copie rien qu'à elle
    const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const own = subdivide(src, 0.45); mesh.geometry = own; T.g.addEventListener('removed', () => own.dispose());
  }
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 - Math.hypot(x - lx, (y - 0.8) * 0.8, z - lz) / 1.4;
    if (f <= 0) continue;
    const crumple = 0.75 + 0.5 * Math.abs(Math.sin(x * 17.3 + y * 29.1 + z * 11.7)), k = depth * f * crumple;   // ne dépend que du point : pas de déchirure
    p.setXYZ(i, x + dx * k, y - k * 0.25, z + dz * k);
  }
  p.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
}
function bumpTraffic(T, c, nx, nz, impact) {
  const cs = Math.cos(T.yaw), sn = Math.sin(T.yaw);
  const px = sn * c.z + nx * c.r, pz = cs * c.z + nz * c.r;                       // point touché, relatif à la voiture
  const box = T.body.geometry.boundingBox || (T.body.geometry.computeBoundingBox(), T.body.geometry.boundingBox);
  const lx = clamp(px * cs - pz * sn, box.min.x, box.max.x), lz = clamp(px * sn + pz * cs, box.min.z, box.max.z);
  const dx = -(nx * cs - nz * sn), dz = -(nx * sn + nz * cs);
  const depth = Math.min(0.4, 0.1 + impact * 0.025);
  T.g.traverse((o) => { if (o.isMesh && (o.material === trafficMat || o.material === lightsMat) && !T.spins.includes(o.parent)) dentMesh(T, o, lx, lz, dx, dz, depth); });
}
export function collideTraffic() {
  for (let i = traffic.length - 1; i >= 0; i--) {
    const T = traffic[i];
    const tbx = Math.sin(T.yaw), tbz = Math.cos(T.yaw);
    let hit = false, impact = 0, hnx = 0, hnz = 0, overlap = 0, hc = null;
    for (const c of T.circles) {
      const cx = T.x + tbx * c.z, cz = T.z + tbz * c.z;
      const ex = GS.P.x - cx, ez = GS.P.z - cz, rr = c.r + 1.7;
      const d2 = ex * ex + ez * ez;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
        const rel = (GS.P.vx - T.fx * T.v) * nx + (GS.P.vz - T.fz * T.v) * nz;
        // seule TA vitesse vers elle peut la faire sauter : une voiture qui te rentre dedans à l'arrêt ne fait qu'un petit choc (ni prime ni recherche)
        const mine = -(GS.P.vx * nx + GS.P.vz * nz);
        impact = Math.max(impact, mine > 4 ? Math.abs(rel) : Math.min(Math.abs(rel), BUMP_MAX - 0.1));
        // Le joueur conserve l'avantage : la voiture percutée est éjectée et détruite.
        hit = true; hnx = nx; hnz = nz; overlap = rr - d; hc = c;
        break;
      }
    }
    if (hit && impact < BUMP_MAX) {
      // petit choc : on écarte les deux voitures, la sienne se cabosse ; la tienne n'a rien
      const rel = (GS.P.vx - T.fx * T.v) * hnx + (GS.P.vz - T.fz * T.v) * hnz;          // < 0 : elles se rapprochent
      GS.P.x += hnx * overlap * 0.6; GS.P.z += hnz * overlap * 0.6;
      T.off = clamp((T.off || 0) - hnx * overlap * 0.6, -3, 3); T.z -= hnz * overlap * 0.6;
      if (rel < 0) { GS.P.vx -= hnx * rel * 0.9; GS.P.vz -= hnz * rel * 0.9; }
      if (rel < -2.5 && !(T.stun > 1.2)) {                                              // un simple frottement ne marque pas
        T.stun = 1.8; T.v = Math.max(0, -(hnx * T.fx + hnz * T.fz) * -rel);              // percutée par l'arrière : elle part en avant
        bumpTraffic(T, hc, hnx, hnz, -rel);
      }
    } else if (hit) {
      const pw = clamp(impact / 22, 0.8, 1.8);
      GS.P.x += hnx * overlap * 0.45; GS.P.z += hnz * overlap * 0.45;
      destroyTraffic(T, i, pw, false);
      // casser des voitures n'abîme pas la tienne : ni bosse, ni point de vie perdu
      // le souffle de l'explosion propulse la voiture vers l'avant
      const kick = 12 + 8 * pw, fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
      GS.P.vx += fx * kick; GS.P.vz += fz * kick; GS.nitK = Math.min(1, GS.nitK + 0.7);
    }
  }
}
