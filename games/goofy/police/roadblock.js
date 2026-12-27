// Barrages : à partir de 3 étoiles, deux véhicules en travers de la route, loin devant, avec un passage d'un côté et des cônes.
// Les véhicules du barrage sont des « cops » comme les autres (canon, explosions, chocs), avec block = true.
import { GS, host } from '../engine/shared.js';
import { showHint } from '../player/player-1.js';
import { scene } from '../render/render-1.js';
import { WATER, roadOffset, surfaceAt, wig, ROAD_SP } from '../world/world-1.js';
import { BLOCK } from './units.js';

const CONES = 8, AHEAD = 270;
let timer = 8, current = null, cones = null, coneLoading = false;
const coneState = [];
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();

function loadCones() {
  const L = host.ctx.loader;
  if (cones || coneLoading || !L) return;
  coneLoading = true;
  L.register({ 'police/cone': { type: 'gltf', url: '../../../assets/bibliotheque/transports/TrafficCone.glb' } }, import.meta.url);
  L.load(['police/cone']).then(() => {
    const src = L.get('police/cone'); if (!src) return;
    let mesh = null; src.scene.updateMatrixWorld(true); src.scene.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    const parts = []; src.scene.traverse(o => { if (o.isMesh) parts.push(o); });
    // un seul maillage à couleurs de sommets
    const pos = [], col = [];
    for (const o of parts) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      const c = (Array.isArray(o.material) ? o.material[0] : o.material).color;
      for (let i = 0; i < g.attributes.position.count; i++) { pos.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); col.push(c.r, c.g, c.b); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals(); geo.computeBoundingBox();
    const b = geo.boundingBox, k = 0.9 / Math.max(0.01, b.max.y - b.min.y);
    geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(k, k, k);
    cones = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), CONES);
    cones.frustumCulled = false; cones.visible = false; scene.add(cones);
  }).catch(() => { coneLoading = false; });
}

export const roadX = (z, k) => k * ROAD_SP + wig(z, k);

function clear() {
  if (cones) cones.visible = false;
  coneState.length = 0;
  if (!current) return;
  for (const c of current.cars) if (!c.dead) { c.block = false; c.leave = true; c.state = c.out > 0 ? 'wait' : 'chase'; }
  current = null;
}
export function resetRoadblocks() { clear(); timer = 8; }

function place(api, stars) {
  const P = GS.P;
  if (Math.abs(P.vz) < Math.abs(P.vx) || Math.hypot(P.vx, P.vz) < 12) return false;
  const k = Math.round(P.x / ROAD_SP);
  if (Math.abs(roadOffset(P.x, P.z)) > 14) return false;
  const dir = Math.sign(P.vz), z = P.z + dir * AHEAD, x = roadX(z, k);
  if (surfaceAt(x, z) < WATER + 0.5 || GS.CITY.blocked(x, z, 6)) return false;
  const dxdz = (wig(z + 1, k) - wig(z - 1, k)) / 2, len = Math.hypot(dxdz, 1);
  const tx = dxdz / len, tz = 1 / len, nx = tz, nz = -tx;   // t : le long de la route · n : en travers
  const gap = Math.random() < 0.5 ? -1 : 1, cars = [];
  // placement selon l'envergure réelle de chaque véhicule : 4 m de passage (centre de la voiture) à tous les niveaux
  let off = 0, before = 0;
  BLOCK[Math.min(5, stars)].forEach((type, i) => {
    const c = api.addCar(type, x, z, Math.atan2(-nx, -nz));
    const reach = Math.max(...c.circles.map(q => Math.abs(q.z) + q.r));      // demi-envergure une fois en travers
    off = i === 0 ? gap * (1.8 - reach) : off - gap * (before + reach - 0.8);
    before = reach;
    cars.push(c); c.block = true; c.state = 'block'; c.v = 0; c.manned = false;
    c.x = x + nx * off; c.z = z + nz * off; c.y = surfaceAt(c.x, c.z); c.sx = c.x; c.sz = c.z;
  });
  coneState.length = 0;
  for (let i = 0; i < CONES; i++) {
    const back = -dir * (10 + i * 3), off = -gap * (7 - i * 0.8), cz = z + tz * back, cx = roadX(cz, k) + nx * off;
    coneState.push({ x: cx, z: cz, y: surfaceAt(cx, cz), vx: 0, vy: 0, vz: 0, r: 0, hit: false });
  }
  current = { cars, x, z, dir, gap };
  showHint('Barrage droit devant · passe par la ' + ((gap * nx * -dir) > 0 ? 'gauche' : 'droite'), 2800);
  return true;
}

export function updateRoadblocks(dt, api, stars) {
  if (stars >= 3) loadCones();
  timer -= dt;
  if (current) {
    const past = (GS.P.z - current.z) * current.dir > 170, far = Math.hypot(GS.P.x - current.x, GS.P.z - current.z) > 520;
    if (stars < 3 || past || far || current.cars.every(c => c.dead)) { clear(); timer = 22; return; }
    const d = Math.hypot(GS.P.x - current.x, GS.P.z - current.z);
    if (d < 85) for (const c of current.cars) if (!c.dead && !c.manned) { c.manned = true; api.dismount(c, 2); }
    // cônes renversés par la voiture
    for (const n of coneState) {
      if (!n.hit) {
        if (!GS.onFoot && GS.P.alt < 1.5 && Math.hypot(GS.P.x - n.x, GS.P.z - n.z) < 1.9 && Math.hypot(GS.P.vx, GS.P.vz) > 3) {
          n.hit = true; n.vx = GS.P.vx * 1.1 + (Math.random() - 0.5) * 8; n.vz = GS.P.vz * 1.1 + (Math.random() - 0.5) * 8; n.vy = 6 + Math.random() * 5;
        }
      } else {
        n.vy -= 22 * dt; n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; n.r += dt * 9;
        const g = surfaceAt(n.x, n.z); if (n.y < g) { n.y = g; n.vy = 0; n.vx *= 0.9; n.vz *= 0.9; if (Math.hypot(n.vx, n.vz) < 0.5) n.r = Math.PI / 2; }
      }
    }
  } else if (stars >= 3 && timer <= 0 && !GS.onFoot && !GS.gameOver) {
    timer = place(api, stars) ? 0 : 2;
  }
}

export function syncRoadblocks(ox, oz) {
  if (!cones) return;
  cones.visible = coneState.length > 0;
  coneState.forEach((n, i) => cones.setMatrixAt(i, m4.compose(p3.set(n.x - ox, n.y, n.z - oz), q.setFromEuler(e.set(n.r, 0, n.r * 0.4)), s3)));
  cones.count = coneState.length;
  if (cones.visible) cones.instanceMatrix.needsUpdate = true;
}
