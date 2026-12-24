// Groupe de modules (66-police.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { crunch, gunshot, sirenSet } from '../audio/audio.js';
import { bleed, glow, smoke } from '../fx/fx.js';
import { LOOK_COP, LOOK_SWAT, animatePerson, buildPerson, setPersonLOD } from '../people/people.js';
import { $, save, showHint } from '../player/player-1.js';
import { hurtPlayer } from '../player/player-3.js';
import { scene } from '../render/render-1.js';
import { paint, xform } from '../tools/tools.js';
import { buildTraffic, laneX, makeTrafficCar, wrecks } from '../traffic/traffic.js';
import { CH, ROAD_SP, WATER, clamp, roadOffset, surfaceAt } from '../world/world-1.js';
import { chunks } from '../world/world-2.js';

// ======== police/66-police.js ========
// ================= police : niveau de recherche, voitures, agents à pied =================
// La police ne te cherche pas pour rien : elle intervient quand tu fais trop de dégâts (bêtes tuées, voitures et passants détruits).
// Les voitures éperonnent (ça fait mal), s'arrêtent quand tu descends ou t'arrêtes, les agents en sortent, tirent, puis remontent quand tu t'éloignes.
GS.heat = 0;
GS.copsKilled = save.o | 0;
GS.lastCrime = -99;
let copTimer = 1;
let stoppedT = 0;
let copFlash = 0;
let haloSize = 1;
export const cops = [];
export const officers = [];
const STAR_AT = [18, 50, 100, 170];
const HEAT_MAX = 240;                     // points de recherche pour 1, 2, 3 et 4 étoiles
const WANT = [[], ['patrol'], ['patrol', 'patrol'], ['patrol', 'interceptor', 'patrol'], ['interceptor', 'patrol', 'swat', 'interceptor']];
const COP_TYPES = {
  patrol:      { name: 'Voiture de police', base: 'hatch', hex: 0xeef2f6, v: 37, hp: 70,  pow: 1.0,  crew: 2, rew: 500,  rifle: false },
  interceptor: { name: 'Intercepteur',      base: 'hatch', hex: 0x1c2026, v: 49, hp: 100, pow: 1.35, crew: 2, rew: 1000, rifle: false },
  swat:        { name: 'Fourgon du GIGN',   base: 'van',   hex: 0x1e2126, v: 31, hp: 260, pow: 2.0,  crew: 3, rew: 2800, rifle: true }
};

export function heatStars() { let s = 0; for (let i = 0; i < STAR_AT.length; i++) if (GS.heat >= STAR_AT[i]) s = i + 1; return s; }
// La police t'a perdu : plus de crime depuis 4 s et aucune voiture à moins de 70 m (les étoiles clignotent).
export function searching() {
  return GS.heat > 0 && GS.time - GS.lastCrime > 4 && !cops.some(c => !c.dead && c.state !== 'abandon' && c.dist < 70);
}
function heatAdd(n, why) {
  if (!GOOFY.POLICE_STARS || GS.cheat.nopolice) return;
  n *= GS.heatK || 1;                                    // la difficulté monte avec le niveau                       // interrupteur de Noé : config.js (false = plus d'étoiles, plus de poursuite)
  if (GS.gameOver || !GS.started || n <= 0) return;
  const before = heatStars();
  GS.heat = Math.min(HEAT_MAX, GS.heat + n); GS.lastCrime = GS.time;
  const after = heatStars();
  if (after > before) showHint(before === 0 ? 'Recherché · la police arrive' : 'Recherche : ' + after + ' étoile' + (after > 1 ? 's' : ''), 2600);
}
GS.heatAdd = heatAdd;
function heatClear() { GS.heat = 0; copsReleased(); }
GS.heatClear = heatClear;
function copsReleased() { for (const c of cops) c.leave = true; }

// ---------- le dessin : voitures blanches et bleues, gyrophares, inscription POLICE ----------
const barRed = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.03, 0.02) });
const barBlue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.16, 1) });
// halo des gyrophares : un sprite à dégradé radial par lampe (une boule additive aurait un contour net)
const haloTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.16, 'rgba(255,255,255,0.72)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
})();
const haloMat = c => new THREE.SpriteMaterial({ map: haloTex, color: c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0 });
const haloRed = haloMat(new THREE.Color(1, 0.012, 0.006));
const haloBlue = haloMat(new THREE.Color(0.02, 0.1, 1));
const barBaseMat = new THREE.MeshLambertMaterial({ color: 0x0c0d0f });
const copBarBase = new THREE.BoxGeometry(1.22, 0.07, 0.36);
const copLamp = new THREE.BoxGeometry(0.52, 0.12, 0.3);
const copDecalGeo = new THREE.PlaneGeometry(1.3, 0.32);
const copDecalMat = (() => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#17306e'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#e8edf2'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5);
  g.fillStyle = '#ffffff'; g.font = '40px "RW Pixel", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('POLICE', 128, 34);
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  if (document.fonts && document.fonts.load) document.fonts.load('40px "RW Pixel"').then(() => { g.fillStyle = '#17306e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#e8edf2'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5); g.fillStyle = '#ffffff'; g.fillText('POLICE', 128, 34); tex.needsUpdate = true; });   // redessine quand la police est prête
  return new THREE.MeshBasicMaterial({ map: tex });
})();
const copGeoCache = {};
function copBody(type) {
  if (copGeoCache[type]) return copGeoCache[type];
  const T = COP_TYPES[type], base = buildTraffic(T.base, T.hex).body, extra = [];
  const B = (w, h, d, c, x, y, z) => extra.push(xform(paint(GS.plain(new THREE.BoxGeometry(w, h, d)), c), x, y, z));
  if (T.base === 'hatch') {
    const band = type === 'patrol' ? 0x2a5fd0 : 0xe8edf2;
    for (const s of [-1, 1]) B(0.03, 0.2, 3.1, band, s * 0.905, 0.6, 0);
    B(1.5, 0.12, 0.1, 0x111214, 0, 0.52, -2.05);                                     // pare-buffle
    if (type === 'patrol') B(1.0, 0.02, 0.9, 0x2a5fd0, 0, 0.855, -1.15);             // bande sur le capot
  } else {
    for (const s of [-1, 1]) B(0.03, 0.34, 4.2, 0xe8edf2, s * 0.98, 1.12, 0);
    B(1.9, 0.2, 0.14, 0x111214, 0, 0.52, -2.34);                                     // pare-buffle
    for (const s of [-1, 1]) B(0.2, 0.04, 2.0, 0x2a2d33, s * 0.5, 1.82, 0.3);        // barres de toit
  }
  return (copGeoCache[type] = GS.mergeGeos([base, ...extra]));
}
function makeCopCar(type) {
  const T = COP_TYPES[type], van = T.base === 'van';
  const m = makeTrafficCar(T.base, T.hex);
  m.body.geometry = copBody(type);
  const by = van ? 1.86 : 1.4, bz = van ? -0.9 : 0.5;
  const base = new THREE.Mesh(copBarBase, barBaseMat); base.position.set(0, by, bz); m.g.add(base);
  const l = new THREE.Mesh(copLamp, barRed); l.position.set(-0.3, by + 0.09, bz); m.g.add(l);
  const r = new THREE.Mesh(copLamp, barBlue); r.position.set(0.3, by + 0.09, bz); m.g.add(r);
  const hr = new THREE.Sprite(haloRed), hb = new THREE.Sprite(haloBlue);
  hr.position.set(-0.3, by + 0.2, bz); hb.position.set(0.3, by + 0.2, bz); hr.visible = hb.visible = false;
  m.g.add(hr, hb); m.halo = [hr, hb];
  for (const s of [-1, 1]) {
    const d = new THREE.Mesh(copDecalGeo, copDecalMat);
    d.position.set(s * (van ? 0.99 : 0.918), van ? 1.1 : 0.64, van ? 0.2 : 0.35); d.rotation.y = s * Math.PI / 2; d.scale.setScalar(van ? 1.25 : 1);
    m.g.add(d);
  }
  return m;
}

// ---------- obstacles : troncs et rochers ----------
function solidPush(o, r) {
  let n = null;
  const pcx = Math.floor(o.x / CH), pcz = Math.floor(o.z / CH);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c) continue;
    for (const t of c.solids) {
      if (t.air) continue;
      const ex = o.x - t.x, ez = o.z - t.z, rr = t.r + r, d2 = ex * ex + ez * ez;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; o.x += ex / d * (rr - d); o.z += ez / d * (rr - d); n = { x: ex / d, z: ez / d }; }
    }
  }
  return n;
}
const angDiff = (a, b) => { let d = (a - b) % 6.283185307; if (d > 3.14159265) d -= 6.283185307; if (d < -3.14159265) d += 6.283185307; return d; };

// ---------- traces des balles ----------
const tracerGeo = new THREE.BoxGeometry(0.05, 0.05, 1);
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.95, depthWrite: false });
const tracers = [];
for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(tracerGeo, tracerMat); m.visible = false; m.frustumCulled = false; scene.add(m); tracers.push({ m, t: 0, x1: 0, y1: 0, z1: 0, x2: 0, y2: 0, z2: 0 }); }
let tracerPtr = 0;
export function addTracer(x1, y1, z1, x2, y2, z2) {
  const q = tracers[tracerPtr]; tracerPtr = (tracerPtr + 1) % tracers.length;
  q.t = 0.07; q.x1 = x1; q.y1 = y1; q.z1 = z1; q.x2 = x2; q.y2 = y2; q.z2 = z2; q.m.visible = true;
}

// ---------- apparition ----------
function copSpot() {
  const nearRoad = Math.abs(roadOffset(GS.P.x, GS.P.z)) < 520;
  for (let tries = 0; tries < 6; tries++) {
    const dir = Math.random() < 0.5 ? -1 : 1, dist = 230 + Math.random() * 150;
    let x, z;
    if (nearRoad) { const k = Math.round(GS.P.x / ROAD_SP); z = Math.round(GS.P.z + dir * dist); x = laneX(k, z, -dir); }       // sur la route, vers toi
    else { const a = Math.random() * 6.283; x = GS.P.x + Math.cos(a) * dist; z = GS.P.z + Math.sin(a) * dist; }
    if (surfaceAt(x, z) > WATER + 1 && !GS.CITY.blocked(x, z, 3) && !GS.solidBlocked(x, z, 2.5)) return { x, z };
  }
  return null;
}
export function spawnCop(type) {
  const s = copSpot(); if (!s) return false;
  const T = COP_TYPES[type], m = makeCopCar(type);
  const c = { kind: 'cop', type, T, g: m.g, body: m.body, spins: m.spins, circles: m.circles, x: s.x, z: s.z, y: surfaceAt(s.x, s.z), yaw: Math.atan2(-(GS.P.x - s.x), -(GS.P.z - s.z)), v: 24,
    hp: T.hp, state: 'chase', crewAlive: T.crew, out: 0, pitch: 0, ramCd: 0, leave: false, dead: false, sx: s.x, sz: s.z, stuckT: 0, dist: 999, wOn: true, halo: m.halo };
  cops.push(c); return true;
}

// ---------- dégâts, destruction ----------
const COP_HUD = () => {};
export function hurtCop(c, n) {
  if (c.dead || n <= 0) return;
  c.hp -= n;
  if (c.hp <= 0) destroyCop(c);
}
function destroyCop(c) {
  if (c.dead) return;
  c.dead = true; c.halo[0].visible = c.halo[1].visible = false;
  GS.createExplosion(c.x, c.y, c.z, 1.5, false);
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), sp = 10 + c.v * 0.5;
  wrecks.push({ g: c.g, x: c.x, y: c.y, z: c.z, vx: fx * sp + (Math.random() - 0.5) * 8, vz: fz * sp + (Math.random() - 0.5) * 8, vy: 10 + Math.random() * 6,
    sx: (Math.random() - 0.5) * 7, sy: (Math.random() - 0.5) * 5, sz: (Math.random() - 0.5) * 8, rx: c.pitch || 0, ry: c.yaw, rz: 0, age: 0, pf: 0 });
  GS.copsKilled++; COP_HUD();
  GS.addMoney(c.T.rew, c.T.name);
  heatAdd(26, 'police');
  for (const o of officers) if (o.c === c && o.state === 'board') o.state = 'run';           // ceux qui couraient vers la voiture reprennent le combat
  GS.saveSoon();
}
function killOfficer(o, how) {
  if (o.state === 'dead') return;
  const wasOut = o.state !== 'in';
  o.state = 'dead'; o.t = 0;
  bleed(o.x, o.y + 0.9, o.z, 0.45, GS.P.vx, GS.P.vz);
  if (how === 'car') crunch(10);
  GS.copsKilled++; COP_HUD();
  GS.addMoney(o.rifle ? 220 : 130, o.rifle ? 'Agent du GIGN' : 'Agent');
  heatAdd(10, 'agent');
  if (o.c) { o.c.crewAlive--; if (wasOut) o.c.out--; if (o.c.crewAlive <= 0 && !o.c.dead) o.c.state = 'abandon'; }
  GS.saveSoon();
}
export function hurtOfficer(o, n, how) { if (o.state === 'dead') return; o.hp -= n; if (o.hp <= 0) killOfficer(o, how); }
function copsBlast(x, z, r) {                           // explosions, météores : les véhicules de police et les agents en prennent aussi
  for (const c of cops) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r + 2) hurtCop(c, 70);
  for (const o of officers) if (o.state !== 'dead' && Math.hypot(o.x - x, o.z - z) < r) hurtOfficer(o, 80, 'blast');
}
GS.copsBlast = copsBlast;

// ---------- agents : descendre, courir, tirer, remonter ----------
function makeOfficer(c, x, z) {
  const T = c.T, per = buildPerson(c.type === 'swat' ? LOOK_SWAT : LOOK_COP);
  per.g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  scene.add(per.g);
  const o = { kind: 'officer', c, per, x, z, y: surfaceAt(x, z), yaw: c.yaw, state: 'run', hp: T.rifle ? 70 : 34, rifle: T.rifle, tShoot: 0.6 + Math.random() * 0.8, t: 0, spd: 0, aim: 0, bored: 0 };
  officers.push(o);
  return o;
}
function dismount(c) {
  c.state = 'wait'; c.out = 0;
  const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), bx = Math.sin(c.yaw), bz = Math.cos(c.yaw);
  for (let i = 0; i < c.crewAlive; i++) {
    const side = i % 2 ? 1 : -1, back = i >> 1 ? 2.4 : 0.2;
    makeOfficer(c, c.x + rx * side * 1.25 + bx * back, c.z + rz * side * 1.25 + bz * back);
    c.out++;
  }
}
function officerFire(o, dist) {
  o.tShoot = (o.rifle ? 0.45 : 0.95) * (0.8 + Math.random() * 0.5);
  const mx = o.x - Math.sin(o.yaw) * 0.5, my = o.y + 1.3, mz = o.z - Math.cos(o.yaw) * 0.5;
  const tx = GS.P.x, ty = GS.P.y + (GS.onFoot ? 1.0 : 0.9), tz = GS.P.z;
  const mv = Math.hypot(GS.P.vx, GS.P.vz) * (GS.onFoot ? 1 : 0.55);
  const ph = clamp(0.64 - dist * 0.012 - mv * 0.014, 0.1, 0.6), hit = Math.random() < ph, sp = hit ? 0.1 : 1.3 + Math.random() * 1.8;
  addTracer(mx, my, mz, tx + (Math.random() - 0.5) * sp * 2, ty + (Math.random() - 0.5) * sp, tz + (Math.random() - 0.5) * sp * 2);
  GS.pt(glow, mx, my, mz, 0, 0, 0, 0.42, 0.07, 1, 0.85, 0.4).k = 2;
  gunshot(clamp(1 - dist / 140, 0.08, 1));
  if (hit && !GS.gameOver) {
    if (hurtPlayer((o.rifle ? 7.5 : 5.5) * (GS.onFoot ? 1 : 0.6), 'shot')) {
      for (let i = 0; i < 5; i++) GS.pt(GS.fire, tx, ty, tz, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.07, 0.25, 1, 0.8, 0.3);
      if (GS.onFoot) bleed(tx, ty, tz, 0.15, 0, 0);
    }
  }
}
function officerStep(o, dt) {
  const c = o.c;
  if (o.state === 'dead') { o.t += dt; animatePerson(o.per, dt, 0, 0, 1); return o.t > 7; }
  const dx = GS.P.x - o.x, dz = GS.P.z - o.z, dist = Math.hypot(dx, dz);
  if (dist > 900) { if (c && !c.dead) { c.out--; c.crewAlive--; } return true; }
  // un agent heurté par la voiture du joueur n'y survit pas
  if (!GS.onFoot && !GS.gameOver && GS.P.alt < 2.5 && dist < 2.4 && Math.hypot(GS.P.vx, GS.P.vz) > 4) { killOfficer(o, 'car'); return false; }
  const carOk = c && !c.dead && c.state !== 'abandon';
  const calm = GS.heat <= 0 || GS.gameOver;
  const playerAway = dist > 90 || (!GS.onFoot && Math.hypot(GS.P.vx, GS.P.vz) > 13 && dist > 48);
  if (carOk && (calm || c.leave || playerAway)) o.state = 'board';
  else if (o.state === 'board' && !carOk) o.state = 'run';
  let sp = 0, aim = 0, tx = GS.P.x, tz = GS.P.z;
  if (o.state === 'board') {
    tx = c.x; tz = c.z;
    const bd = Math.hypot(tx - o.x, tz - o.z);
    if (bd < 2.8) {                                                                // il remonte : l'agent disparaît dans la voiture
      c.out--;
      if (c.out <= 0 && c.state === 'wait') c.state = 'chase';
      return true;
    }
    sp = 7.6;
  } else {
    const range = o.rifle ? 34 : 24;
    if (dist > range - 5) sp = o.rifle ? 6.2 : 6.8;
    o.tShoot -= dt;
    if (dist < range + 8) {
      aim = 1;
      if (o.tShoot <= 0 && !GS.gameOver) officerFire(o, dist);
    }
  }
  const ddx = tx - o.x, ddz = tz - o.z, dd = Math.hypot(ddx, ddz) || 1;
  if (sp > 0) { o.x += ddx / dd * sp * dt; o.z += ddz / dd * sp * dt; }
  solidPush(o, 0.5); GS.CITY.push(o, 0.5);
  if (surfaceAt(o.x, o.z) < WATER - 0.3) { o.x -= ddx / dd * sp * dt; o.z -= ddz / dd * sp * dt; sp = 0; }
  o.y = Math.max(surfaceAt(o.x, o.z), WATER);
  const want = Math.atan2(-ddx, -ddz); o.yaw += angDiff(want, o.yaw) * Math.min(1, dt * 10);
  setPersonLOD(o.per, dist > 95);
  if (dist < 95) animatePerson(o.per, dt, sp, aim, 0);
  return false;
}

// ---------- voitures : poursuite, éperonnage, arrêt, abandon ----------
function copStep(c, dt) {
  const T = c.T;
  const dx = GS.P.x - c.x, dz = GS.P.z - c.z, dist = Math.hypot(dx, dz);
  c.dist = dist; c.ramCd -= dt;
  const away = c.leave || GS.gameOver;
  if (c.dead) return true;
  if (dist > 950 || (away && dist > 460 && c.out <= 0) || (away && c.state === 'abandon' && dist > 160)) { scene.remove(c.g); return true; }
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  let vt = 0;
  if (c.state === 'chase') {
    // elle s'arrête et ses agents descendent quand tu es à pied, ou arrêté à côté d'elle
    if (!away && ((GS.onFoot && dist < 42) || (!GS.onFoot && stoppedT > 2.4 && dist < 30))) { c.state = 'dismount'; }
    else {
      const tx = away ? c.x - dx : GS.P.x + GS.P.vx * 0.35, tz = away ? c.z - dz : GS.P.z + GS.P.vz * 0.35;
      const want = Math.atan2(-(tx - c.x), -(tz - c.z)), err = angDiff(want, c.yaw);
      const tr = 2.4 * clamp(1.5 - c.v / 55, 0.45, 1);
      c.yaw += clamp(err, -tr * dt, tr * dt);
      vt = (away ? T.v * 0.7 : T.v) * clamp(1.25 - Math.abs(err) / 2.0, 0.28, 1);
      if (!away && dist < 14 && Math.abs(err) < 0.5) vt = Math.max(vt, 18);               // elle fonce pour te percuter
    }
  }
  if (c.state === 'dismount') { vt = 0; if (c.v < 1.2) dismount(c); }
  if (c.state === 'wait' || c.state === 'abandon') vt = 0;
  c.v += clamp(vt - c.v, -36 * dt, 17 * dt);
  c.x += fx * c.v * dt; c.z += fz * c.v * dt;
  // le décor l'arrête : arbres, rochers, immeubles, eau
  const n1 = solidPush(c, 1.7), n2 = GS.CITY.push(c, 1.9);
  if (n1 || n2) c.v *= Math.pow(0.03, dt);
  if (surfaceAt(c.x + fx * 3, c.z + fz * 3) < WATER + 0.2) { c.v = Math.min(c.v, 7); c.yaw += 1.5 * dt; }
  // relief
  const hf = surfaceAt(c.x + fx * 1.9, c.z + fz * 1.9), hb = surfaceAt(c.x - fx * 1.9, c.z - fz * 1.9);
  c.y = Math.max((hf + hb) / 2, WATER); c.pitch = Math.atan2(hf - hb, 3.8);
  // bloquée loin du joueur : elle réapparaît ailleurs devant lui
  if (c.state === 'chase' && !away && dist > 45) {
    c.stuckT += dt;
    if (c.stuckT > 2.5) { if (Math.hypot(c.x - c.sx, c.z - c.sz) < 4) { const s = copSpot(); if (s) { c.x = s.x; c.z = s.z; c.yaw = Math.atan2(-(GS.P.x - s.x), -(GS.P.z - s.z)); c.v = 18; } } c.sx = c.x; c.sz = c.z; c.stuckT = 0; }
  } else { c.stuckT = 0; c.sx = c.x; c.sz = c.z; }
  // éperonnage de la voiture du joueur
  if (!GS.onFoot && !GS.gameOver && GS.P.alt < 2.5 && c.ramCd <= 0 && c.state !== 'abandon') {
    const tbx = Math.sin(c.yaw), tbz = Math.cos(c.yaw);
    for (const k of c.circles) {
      const cx = c.x + tbx * k.z, cz = c.z + tbz * k.z, ex = GS.P.x - cx, ez = GS.P.z - cz, rr = k.r + 1.7, d2 = ex * ex + ez * ez;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
      const impact = Math.max(0, -((GS.P.vx - fx * c.v) * nx + (GS.P.vz - fz * c.v) * nz));
      GS.P.x += nx * (rr - d) * 0.5; GS.P.z += nz * (rr - d) * 0.5; c.x -= nx * (rr - d) * 0.5; c.z -= nz * (rr - d) * 0.5;
      if (impact > 3) {
        c.ramCd = 0.45;
        GS.P.vx += nx * impact * 0.5; GS.P.vz += nz * impact * 0.5;
        c.v = Math.max(0, c.v - impact * 0.6);
        hurtPlayer(clamp((impact - 5) * 0.5 * T.pow, 0, 28), 'ram');
        for (let i = 0; i < 6; i++) GS.pt(GS.fire, (cx + GS.P.x) / 2, GS.P.y + 0.7, (cz + GS.P.z) / 2, (Math.random() - 0.5) * 8, 1 + Math.random() * 4, (Math.random() - 0.5) * 8, 0.06, 0.3, 1, 0.8, 0.35);
        crunch(impact);
        hurtCop(c, impact * 2.1 * (GS.levOn ? 4 : 1));
        if (c.dead) return true;
      }
      break;
    }
  }
  // roues et fumée d'une voiture abîmée
  const nearC = dist < 150;
  if (nearC) for (const s of c.spins) s.rotation.x -= c.v * dt / 0.4;
  if (nearC !== c.wOn) { c.wOn = nearC; for (const s of c.spins) s.visible = nearC; }
  c.body.castShadow = dist < 125; c.g.visible = dist < 640;
  if (c.hp < c.T.hp * 0.4 && Math.random() < dt * 9) { const p = GS.pt(smoke, c.x + fx * 1.2, c.y + 1.1, c.z + fz * 1.2, 0, 2, 0, 0.5, 1.2, 0.16, 0.16, 0.17); p.gr = 2.4; p.k = 1; }
  // halos des gyrophares : visibles seulement de près (la lumière est surtout un effet de nuit)
  const hv = dist < 260 && c.state !== 'abandon';
  if (c.halo[0].visible !== hv) c.halo[0].visible = c.halo[1].visible = hv;
  if (hv) { const s = haloSize; c.halo[0].scale.set(s, s, 1); c.halo[1].scale.set(s, s, 1); }
  return false;
}

// ---------- une image ----------
export function updateCops(dt) {
  if (!GS.started) return;
  const sp = Math.hypot(GS.P.vx, GS.P.vz);
  stoppedT = GS.onFoot || sp < 3.5 ? stoppedT + dt : 0;
  // le niveau de recherche retombe quand on se tient tranquille, plus lentement avec la police sur le dos
  if (GS.heat > 0) {
    let near = 1e9; for (const c of cops) if (!c.dead && c.state !== 'abandon') near = Math.min(near, c.dist);
    if (GS.time - GS.lastCrime > 12) GS.heat = Math.max(0, GS.heat - dt * (near < 70 ? 0.45 : 1.1));
    if (GS.heat <= 0) { copsReleased(); showHint('Tu n’es plus recherché', 2200); }
  }
  // gyrophares : les deux lampes alternent
  const ph = Math.floor(GS.time * 7) & 1;
  if (ph !== (copFlash & 1)) {
    copFlash++;
    barRed.color.setRGB(ph ? 1 : 0.1, ph ? 0.03 : 0.004, ph ? 0.02 : 0.004);
    barBlue.color.setRGB(ph ? 0.01 : 0.03, ph ? 0.03 : 0.16, ph ? 0.12 : 1);
  }
  const nk = 1 - GS.daylight * 0.8;                                      // halos discrets de jour, francs de nuit
  haloSize = 1.0 + nk * 2.4;
  haloRed.opacity = ph ? 0.3 + 0.65 * nk : 0.04 * nk; haloBlue.opacity = ph ? 0.04 * nk : 0.3 + 0.65 * nk;
  // renforts
  copTimer -= dt;
  const stars = heatStars();
  if (stars > 0 && !GS.gameOver && copTimer <= 0) {
    copTimer = 1.6;
    const want = WANT[stars].slice();
    for (const c of cops) { if (c.leave || c.dead) continue; const i = want.indexOf(c.type); if (i >= 0) want.splice(i, 1); }
    if (want.length && cops.length < 7) spawnCop(want[0]);
  }
  let near = 1e9;
  for (let i = cops.length - 1; i >= 0; i--) {
    const c = cops[i];
    if (copStep(c, dt)) { if (!c.dead) scene.remove(c.g); cops.splice(i, 1); continue; }
    if (c.state !== 'abandon') near = Math.min(near, c.dist);
  }
  // elles se poussent entre elles au lieu de se traverser
  for (let i = 0; i < cops.length; i++) for (let j = i + 1; j < cops.length; j++) {
    const a = cops[i], b = cops[j], ex = b.x - a.x, ez = b.z - a.z, d2 = ex * ex + ez * ez;
    if (d2 < 12 && d2 > 1e-4) { const d = Math.sqrt(d2), k = (3.5 - d) * 0.5; a.x -= ex / d * k; a.z -= ez / d * k; b.x += ex / d * k; b.z += ez / d * k; }
  }
  for (let i = officers.length - 1; i >= 0; i--) if (officerStep(officers[i], dt)) { scene.remove(officers[i].per.g); officers.splice(i, 1); }
  for (const q of tracers) if (q.t > 0 && (q.t -= dt) <= 0) q.m.visible = false;
  sirenSet(near < 520 && !GS.gameOver ? clamp(1 - near / 520, 0, 1) : 0, GS.time);
}

// position des voitures, agents et traces dans la scène (origine flottante)
export function syncCops(ox, oz) {
  for (const c of cops) { c.g.position.set(c.x - ox, c.y, c.z - oz); c.g.rotation.set(c.pitch, c.yaw, 0); }
  for (const o of officers) { o.per.g.position.set(o.x - ox, o.y, o.z - oz); o.per.g.rotation.y = o.yaw; }
  for (const q of tracers) {
    if (q.t <= 0) continue;
    const dx = q.x2 - q.x1, dy = q.y2 - q.y1, dz = q.z2 - q.z1, len = Math.hypot(dx, dy, dz) || 1;
    q.m.position.set((q.x1 + q.x2) / 2 - ox, (q.y1 + q.y2) / 2, (q.z1 + q.z2) / 2 - oz);
    q.m.scale.set(1, 1, len); q.m.lookAt(q.x2 - ox, q.y2, q.z2 - oz);
  }
}
