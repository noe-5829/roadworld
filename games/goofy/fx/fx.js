// Groupe de modules (51-particles.js, goofy-stuff.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { scene } from '../render/render-1.js';
import { wrecks } from '../traffic/traffic.js';
import { ss, surfaceAt } from '../world/world-1.js';

// ======== fx/51-particles.js ========
// ================= particules : explosions, sang, fumée =================
// Tout est instancié et préparé à l'avance : une explosion ne crée plus ni objet, ni matériau, ni lumière (plus de saccade).
function Pool(geo, mat, N, tinted) {
  const m = new THREE.InstancedMesh(geo, mat, N);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (tinted) { m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }   // avant count = 0 : sinon le tableau de couleurs est vide
  m.count = 0;
  scene.add(m);
  const a = [];
  for (let i = 0; i < N; i++) a.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, s: 1, sc: 0, r: 1, g: 1, b: 1, br: 1, bg: 1, bb: 1, k: 0, gr: 0, gy: 0 });
  return { m, a, N, ptr: 0, tinted };
}
function pt(pool, x, y, z, vx, vy, vz, s, life, r, g, b) {
  const p = pool.a[pool.ptr]; pool.ptr = (pool.ptr + 1) % pool.N;
  p.on = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.sc = s; p.age = 0; p.life = life;
  p.r = p.br = r; p.g = p.bg = g; p.b = p.bb = b; p.k = 0; p.gr = 0;
  return p;
}
GS.pt = pt;
function flush(pool, ox, oz) {
  const arr = pool.m.instanceMatrix.array, ca = pool.tinted ? pool.m.instanceColor.array : null;
  let n = 0;
  for (let i = 0; i < pool.N; i++) {
    const p = pool.a[i]; if (!p.on) continue;
    const o = n * 16, s = p.sc;
    arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
    arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0;
    arr[o + 12] = p.x - ox; arr[o + 13] = p.y; arr[o + 14] = p.z - oz; arr[o + 15] = 1;
    if (ca) { ca[n * 3] = p.r; ca[n * 3 + 1] = p.g; ca[n * 3 + 2] = p.b; }
    n++;
  }
  pool.m.count = n;
  if (n) { pool.m.instanceMatrix.needsUpdate = true; if (ca) pool.m.instanceColor.needsUpdate = true; }
}

const chipG = new THREE.SphereGeometry(1, 5, 4);
const fire = Pool(chipG, new THREE.MeshBasicMaterial(), 420, true);
GS.fire = fire;
export const glow = Pool(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 96, true);
export const smoke = Pool(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), 260, true);
// « blood » garde son nom de la v17 mais Goofy n'est pas un jeu de sang : ce sont des confettis (couleurs vives, taches colorées au sol).
export const blood = Pool(chipG, new THREE.MeshLambertMaterial({ color: 0xffffff }), 450, false);
const splatG = new THREE.CircleGeometry(1, 12); splatG.rotateX(-Math.PI / 2);
export const splat = Pool(splatG, new THREE.MeshLambertMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 140, true);
const FIRE_COLS = [[1, 0.82, 0.4], [1, 0.48, 0.14], [0.9, 0.28, 0.1], [0.22, 0.22, 0.22], [0.72, 0.72, 0.72]];
const CONFETTI = [[1, 0.35, 0.4], [1, 0.8, 0.2], [0.3, 0.85, 0.5], [0.35, 0.6, 1], [0.85, 0.45, 1], [1, 0.95, 0.9]];
const confetti = () => CONFETTI[Math.floor(Math.random() * CONFETTI.length)];
const SCORCH_COL = [0.06, 0.05, 0.045];

export function addSplat(x, z, s, c) {
  const p = splat.a[splat.ptr]; splat.ptr = (splat.ptr + 1) % splat.N;
  const col = c || confetti();
  p.on = true; p.x = x; p.z = z; p.y = surfaceAt(x, z) + 0.12; p.sc = s; p.r = col[0]; p.g = col[1]; p.b = col[2];
}
export function puff(x, y, z) { const p = pt(smoke, x, y, z, 0, 1.5, 0, 0.5, 1.1, 0.82, 0.82, 0.82); p.gr = 4.4; p.k = 1; }

function createExplosion(x, y, z, power = 1, lite = false) {
  const rnd = Math.random, pw = Math.max(0.8, power), life = 1.55 / pw;
  y += 1.1;
  pt(glow, x, y, z, 0, 0, 0, lite ? 1 : 1.5, lite ? 0.42 : 0.6, 1, 0.72, 0.38).k = 1;
  const nb = lite ? 3 : 7;
  for (let i = 0; i < nb; i++) pt(glow, x + (rnd() - 0.5) * 1.4, y + (rnd() - 0.3) * 1.2, z + (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 4, 1 + rnd() * 4, (rnd() - 0.5) * 4, 0.7 + rnd() * 1.2, (0.55 + rnd() * 0.5) / pw, 1, 0.38 + rnd() * 0.25, 0.08).k = 2;
  const nc = lite ? 12 : 44;
  for (let i = 0; i < nc; i++) {
    const c = FIRE_COLS[i % 5];
    pt(fire, x + (rnd() - 0.5) * 1.2, y + (rnd() - 0.5), z + (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 19, 4 + rnd() * 17, (rnd() - 0.5) * 19, (lite ? 0.09 : 0.2) + rnd() * (lite ? 0.25 : 0.55), life * (0.7 + rnd() * 0.4), c[0], c[1], c[2]);
  }
  const ns = lite ? 4 : 9;
  for (let i = 0; i < ns; i++) { const k = 0.18 + rnd() * 0.12; const p = pt(smoke, x + (rnd() - 0.5) * 1.4, y + rnd() * 0.6, z + (rnd() - 0.5) * 1.4, (rnd() - 0.5) * 4, 1 + rnd() * 4, (rnd() - 0.5) * 4, 0.45 + rnd() * 0.55, life * (0.9 + rnd() * 0.5), k, k * 0.97, k * 0.94); p.gr = 0.9; }
  addSplat(x, z, 2.2 * Math.min(pw, 1.8), SCORCH_COL);
}
GS.createExplosion = createExplosion;
export function bleed(x, y, z, power, vx, vz) {
  const n = Math.floor(70 * power), gy = surfaceAt(x, z);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, sp = 2 + Math.random() * 11 * power;
    const p = pt(blood, x, y, z, Math.cos(a) * sp + vx * 0.35, 3 + Math.random() * 13 * power, Math.sin(a) * sp + vz * 0.35, 0.07 + Math.random() * 0.2, 9, ...confetti());
    p.gy = gy;
  }
  const ns = Math.floor(5 + 8 * power);
  for (let k = 0; k < ns; k++) addSplat(x + (Math.random() - 0.5) * 5 * power, z + (Math.random() - 0.5) * 5 * power, 0.6 + Math.random() * 2.2 * power);
}
function updateExplosions() { }
function updateWrecks(dt) {
  for (let i = wrecks.length - 1; i >= 0; i--) {
    const w = wrecks[i];
    w.age += dt; w.vy -= 22 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
    w.rx += w.sx * dt; w.ry += w.sy * dt; w.rz += w.sz * dt;
    if ((w.pf -= dt) < 0) { w.pf = 0.07; puff(w.x, w.y + 0.8, w.z); pt(fire, w.x, w.y + 0.6, w.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.25 + Math.random() * 0.3, 0.5, 1, 0.55, 0.15); }
    if (w.age > 0.5 && w.y <= surfaceAt(w.x, w.z) + 0.4 || w.age > 2.2) {
      createExplosion(w.x, Math.max(w.y, surfaceAt(w.x, w.z)), w.z, 1, true);
      scene.remove(w.g); wrecks.splice(i, 1);
    }
  }
}
export function updateFx(dt) {
  updateWrecks(dt);
  for (const p of fire.a) {
    if (!p.on) continue;
    p.age += dt; const u = p.age / p.life;
    if (u >= 1) { p.on = false; continue; }
    p.vy -= 19 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.sc = p.s * (1 - ss(0.65, 1, u));
  }
  for (const p of glow.a) {
    if (!p.on) continue;
    p.age += dt; const u = p.age / p.life;
    if (u >= 1) { p.on = false; continue; }
    let f;
    if (p.k === 1) { p.sc = p.s * (1.2 + (p.s > 1.2 ? 2.6 : 6.5) * u); f = (1 - u) * (1 - u); }
    else { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.sc = p.s * (0.5 + 1.1 * u); f = 1 - u; }
    p.r = p.br * f; p.g = p.bg * f; p.b = p.bb * f;
  }
  for (const p of smoke.a) {
    if (!p.on) continue;
    p.age += dt; const u = p.age / p.life;
    if (u >= 1) { p.on = false; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.sc = p.s * (1 + p.age * p.gr) * (u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1);
  }
  for (const p of blood.a) {
    if (!p.on) continue;
    p.vy -= 24 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y <= p.gy) { p.on = false; if (Math.random() < 0.3) addSplat(p.x, p.z, 0.25 + Math.random() * 0.6); }
  }
}
export function flushParticles(ox, oz) { flush(fire, ox, oz); flush(glow, ox, oz); flush(smoke, ox, oz); flush(blood, ox, oz); flush(splat, ox, oz); }
export function clearParticles() { for (const pl of [fire, glow, smoke, blood, splat]) for (const p of pl.a) p.on = false; }


// ======== fx/goofy-stuff.js ========
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let discoT = 0;
export const GOOFY_STUFF = [{ id: 'disco', label: 'Mode disco', fn: () => { if (!reduced()) discoT = 8; } }];
export function spawnGoofy(id) { const it = GOOFY_STUFF.find(s => s.id === id); if (it && GS.started) it.fn(); }
GS.spawnGoofy = spawnGoofy;
export function updateGoofy(dt) {
  if (discoT <= 0) return;
  discoT -= dt;
  host.ctx.canvas.style.filter = discoT > 0 ? 'hue-rotate(' + (((8 - discoT) * 220) % 360).toFixed(0) + 'deg) saturate(1.6)' : '';
}
