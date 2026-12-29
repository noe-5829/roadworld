// Groupe de modules (66-police.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { crunch, gunshot, sirenSet } from '../audio/audio.js';
import { bleed, glow, smoke } from '../fx/fx.js';
import { animatePerson, buildPerson, setPersonLOD } from '../people/people.js';
import { $, save, showHint } from '../player/player-1.js';
import { hurtPlayer } from '../player/player-3.js';
import { scene } from '../render/render-1.js';
import { laneX, traffic, wrecks } from '../traffic/traffic.js';
import { CH, ROAD_SP, WATER, clamp, roadOffset, surfaceAt } from '../world/world-1.js';
import { chunks } from '../world/world-2.js';
import { updateArrest } from './arrest.js';
import { heliStep, shellStep, syncShell, tankStep } from './heavy.js';
import { drawCrowd } from './crowd.js';
import { carLod, flashBar, haloBlue, haloRed, makeCar, prepareModels } from './models.js';
import { backingUp, steer, streetAim } from './steer.js';
import { assignSlots, separate } from './swarm.js';
import { resetRoadblocks, syncRoadblocks, updateRoadblocks } from './roadblock.js';
import { ESCAPE_BONUS, HEAT_MAX, MAX_CARS, MAX_OFFICERS, STAR_AT, TYPES, WANT } from './units.js';

// ======== police/66-police.js ========
// ================= police : niveau de recherche, voitures, agents à pied =================
// Niveaux 1 à 5 : blanche et bleue → SWAT → BRI → armée (units.js) · barrages (roadblock.js) · hélico et char (heavy.js).
// La police ne te cherche pas pour rien : elle intervient quand tu fais trop de dégâts (bêtes tuées, voitures et passants détruits).
// Les voitures éperonnent (ça fait mal), s'arrêtent quand tu descends ou t'arrêtes, les agents en sortent, tirent, puis remontent quand tu t'éloignes.
GS.heat = 0;
GS.copsKilled = save.o | 0;
GS.lastCrime = -99;
let copTimer = 1;
let stoppedT = 0;
let copFlash = 0;
let haloSize = 1;
let lit = 0;              // halo allumé : 0 rouge, 1 bleu (l'autre n'est pas dessiné)
let worst = 0;            // pire niveau de la poursuite en cours (prime à la fuite)
let heliWait = 0;
let modelsAsked = false;
export const cops = [];
export const officers = [];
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
  worst = Math.max(worst, after);
  if (after > before) showHint(before === 0 ? 'Recherché · la police arrive' : 'Recherche : ' + after + ' étoile' + (after > 1 ? 's' : ''), 2600);
}
GS.heatAdd = heatAdd;
function heatClear() { GS.heat = 0; worst = 0; copsReleased(); resetRoadblocks(); }
GS.heatClear = heatClear;
function copsReleased() { for (const c of cops) c.leave = true; }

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
    // pas sous les yeux du joueur : devant lui, seulement très loin
    const d = Math.hypot(x - GS.P.x, z - GS.P.z) || 1;
    if (d < 320 && (-(x - GS.P.x) * Math.sin(GS.P.yaw) - (z - GS.P.z) * Math.cos(GS.P.yaw)) / d > 0.55 && tries < 5) continue;
    if (surfaceAt(x, z) > WATER + 1 && !GS.CITY.blocked(x, z, 3) && !GS.solidBlocked(x, z, 2.5)) return { x, z };
  }
  return null;
}
export function addCar(type, x, z, yaw) {
  const T = TYPES[type], m = makeCar(type);
  const c = { kind: 'cop', type, T, car: m, g: m.g, body: m.body, circles: m.circles, x, z, y: surfaceAt(x, z) + (T.air ? 45 : 0), yaw, v: T.air ? 0 : 24,
    vx: 0, vz: 0, orbit: Math.random() * 6.283, shoot: 3, burst: 0, burstT: 0, air: !!T.air, block: false,
    hp: T.hp, state: 'chase', crewAlive: T.crew, out: 0, pitch: 0, ramCd: 0, leave: false, dead: false, sx: x, sz: z, stuckT: 0, dist: 999, halo: m.halo };
  cops.push(c); return c;
}
export function spawnCop(type) {
  const s = copSpot(); if (!s) return false;
  addCar(type, s.x, s.z, Math.atan2(-(GS.P.x - s.x), -(GS.P.z - s.z)));
  return true;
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
  c.dead = true; for (const h of c.halo) h.visible = false;
  c.car.near.visible = true; c.car.far.visible = false;
  if (c.air) heliWait = 40;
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
  GS.addMoney(o.rifle ? 220 : 130, o.c ? o.c.T.agent : 'Agent');
  heatAdd(10, 'agent');
  if (o.c) { o.c.crewAlive--; if (wasOut) o.c.out--; if (o.c.crewAlive <= 0 && !o.c.dead) o.c.state = 'abandon'; }
  GS.saveSoon();
}
export function hurtOfficer(o, n, how) { if (o.state === 'dead') return; o.hp -= n; if (o.hp <= 0) killOfficer(o, how); }
function copsBlast(x, z, r) {                           // explosions, météores : les véhicules de police et les agents en prennent aussi
  for (const c of cops) if (!c.dead && !c.air && Math.hypot(c.x - x, c.z - z) < r + 2) hurtCop(c, 70);
  for (const o of officers) if (o.state !== 'dead' && Math.hypot(o.x - x, o.z - z) < r) hurtOfficer(o, 80, 'blast');
}
GS.copsBlast = copsBlast;

// ---------- agents : descendre, courir, tirer, remonter ----------
function makeOfficer(c, x, z) {
  const T = c.T, per = buildPerson(T.look);
  per.g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  scene.add(per.g);
  const o = { kind: 'officer', c, per, x, z, y: surfaceAt(x, z), yaw: c.yaw, state: 'run', hp: T.rifle ? 70 : 34, rifle: T.rifle, tShoot: 0.6 + Math.random() * 0.8, t: 0, spd: 0, aim: 0, bored: 0 };
  officers.push(o);
  return o;
}
function dismount(c, limit = 9) {
  let alive = 0; for (const o of officers) if (o.state !== 'dead') alive++;
  const n = Math.max(0, Math.min(c.crewAlive - c.out, limit, MAX_OFFICERS - alive));
  if (!c.block) c.state = n || c.out ? 'wait' : 'chase';
  c.full = !n && !c.out;                         // plafond d'agents atteint : on reste en place, on réessaiera
  const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), bx = Math.sin(c.yaw), bz = Math.cos(c.yaw), half = c.car.bake.width / 2 + 0.4;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, back = i >> 1 ? 2.4 : 0.2;
    makeOfficer(c, c.x + rx * side * half + bx * back, c.z + rz * side * half + bz * back);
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
// portière du conducteur : à gauche de la voiture
const driverDoor = () => ({ x: GS.P.x - Math.cos(GS.P.yaw) * 2.0, z: GS.P.z + Math.sin(GS.P.yaw) * 2.0 });

function officerStep(o, dt) {
  const c = o.c;
  if (o.state === 'dead') { o.t += dt; animatePerson(o.per, dt, 0, 0, 1); return o.t > 7; }
  const dx = GS.P.x - o.x, dz = GS.P.z - o.z, dist = Math.hypot(dx, dz);
  if (dist > 900) { if (c && !c.dead) { c.out--; c.crewAlive--; } return true; }
  // un agent heurté par l'avant de la voiture du joueur n'y survit pas (celui qui se tient à la portière est épargné)
  const pv = Math.hypot(GS.P.vx, GS.P.vz);
  if (!GS.onFoot && !GS.gameOver && GS.P.alt < 2.5 && dist < 2.4 && pv > 4 && -(dx * GS.P.vx + dz * GS.P.vz) > pv * 0.7) { killOfficer(o, 'car'); return false; }
  const carOk = c && !c.dead && c.state !== 'abandon';
  const calm = GS.heat <= 0 || GS.gameOver;
  const playerAway = dist > 45 || (!GS.onFoot && pv > 13 && dist > 28);
  if (carOk && (calm || c.leave || (playerAway && !c.block))) o.state = 'board';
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
  } else if (heatStars() <= 2) {
    // recherche légère : on ne tire jamais, on vient te menotter (arrest.js), à pied comme à la portière
    if (!GS.onFoot) { const d = driverDoor(); tx = d.x; tz = d.z; }
    if (Math.hypot(tx - o.x, tz - o.z) > (GS.onFoot ? 1.4 : 0.35)) sp = 8.5;
    aim = dist < 12 ? 1 : 0;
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
  if (!GS.onFoot && heatStars() <= 2) {                  // il contourne la voiture au lieu de la traverser
    const ex = o.x - GS.P.x, ez = o.z - GS.P.z, e = Math.hypot(ex, ez);
    if (e < 1.9 && e > 0.01) { o.x = GS.P.x + ex / e * 1.9; o.z = GS.P.z + ez / e * 1.9; }
  }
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
  if (c.air) { if (heliStep(c, dt, heatStars(), addTracer)) { scene.remove(c.g); return true; } return false; }
  // les voitures relevées disparaissent dès qu'on ne les voit plus
  if (c.leave && !c.block && c.out <= 0 && dist > 90 && dx * Math.sin(GS.P.yaw) + dz * Math.cos(GS.P.yaw) < 0) { scene.remove(c.g); return true; }
  if (dist > 950 || (away && dist > 460 && c.out <= 0) || (away && c.state === 'abandon' && dist > 160)) { scene.remove(c.g); return true; }
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  let vt = 0;
  if (c.state === 'wait' && c.out <= 0) c.state = 'chase';
  if (c.T.gun) tankStep(c, dt, away);
  if (c.state === 'chase') {
    // elle s'arrête et ses agents descendent quand tu es à pied, ou arrêté à côté d'elle
    // joueur à pied ou arrêté : elle va à sa place autour de lui, puis ses agents descendent
    const calm = !away && (GS.onFoot || stoppedT > 1.2), slot = calm && dist < 60 ? c.slot : null;
    const gap = slot ? Math.hypot(slot.x - c.x, slot.z - c.z) : 1e9;
    if (slot && gap < 4 && c.crewAlive > 0 && c.full !== true) { c.state = 'dismount'; }
    else if (slot && gap < 4) vt = 0;
    else {
      const tx = away ? c.x - dx : slot ? slot.x : GS.P.x + GS.P.vx * 0.35, tz = away ? c.z - dz : slot ? slot.z : GS.P.z + GS.P.vz * 0.35;
      const way = away ? null : streetAim(c, tx, tz, dt), ax = way ? way[0] : tx, az = way ? way[1] : tz;
      const want = steer(c, Math.atan2(-(ax - c.x), -(az - c.z)), way || slot ? Math.hypot(ax - c.x, az - c.z) : dist, dt), err = angDiff(want, c.yaw);
      const tr = 2.4 * clamp(1.5 - c.v / 55, 0.45, 1);
      c.yaw += clamp(err, -tr * dt, tr * dt);
      vt = (away ? T.v * 0.7 : T.v) * clamp(1.25 - Math.abs(err) / 2.0, 0.28, 1);
      if (way) vt = Math.min(vt, 24);                                                     // en ville, assez lentement pour tourner
      if (T.gun && !away && dist < 36) vt = 0;                                            // le char s'arrête à distance de tir
      if (slot) vt = Math.min(vt, 3 + gap * 1.3);                                         // elle freine en arrivant à sa place
      if (!away && !calm && dist < 14 && Math.abs(err) < 0.5) vt = Math.max(vt, 18);               // elle fonce pour te percuter
      if (!(slot && gap < 9) && backingUp(c, dist, dt)) { vt = -9; c.yaw += (c.side || 1) * 1.6 * dt; }         // coincée : elle recule en braquant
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
  // détail selon la distance, puis fumée d'une voiture abîmée
  carLod(c.car, dist, c.v, dt);
  if (c.hp < c.T.hp * 0.4 && Math.random() < dt * 9) { const p = GS.pt(smoke, c.x + fx * 1.2, c.y + 1.1, c.z + fz * 1.2, 0, 2, 0, 0.5, 1.2, 0.16, 0.16, 0.17); p.gr = 2.4; p.k = 1; }
  // halos des gyrophares : visibles seulement de près (la lumière est surtout un effet de nuit)
  const hv = dist < 260 && c.state !== 'abandon';
  c.halo.forEach((h, i) => { h.visible = hv && i === lit; if (h.visible) h.scale.set(haloSize, haloSize, 1); });
  return false;
}

// ---------- une image ----------
// à l'arrestation, la police s'en va d'un coup (l'écran de prison la cache) : rien à heurter à la sortie
function removeAll() {
  for (const c of cops) scene.remove(c.g);
  for (const o of officers) scene.remove(o.per.g);
  cops.length = 0; officers.length = 0;
}

export function updateCops(dt) {
  if (!GS.started) return;
  if (updateArrest(dt, officers, heatStars())) removeAll();
  // les modèles de police ne se téléchargent qu'au premier délit : rien de plus au démarrage du jeu
  if (GS.heat > 0 && !modelsAsked) { modelsAsked = true; prepareModels(); }
  const sp = Math.hypot(GS.P.vx, GS.P.vz);
  stoppedT = GS.onFoot || sp < 3.5 ? stoppedT + dt : 0;
  // le niveau de recherche retombe quand on se tient tranquille, plus lentement avec la police sur le dos
  if (GS.heat > 0) {
    let near = 1e9; for (const c of cops) if (!c.dead && !c.block && c.state !== 'abandon') near = Math.min(near, c.dist);
    if (GS.time - GS.lastCrime > 12) GS.heat = Math.max(0, GS.heat - dt * (near < 70 ? 0.45 : 1.1));
    if (GS.heat <= 0) {
      copsReleased();
      const bonus = GS.gameOver || GS.cheat.nopolice ? 0 : ESCAPE_BONUS[worst];
      if (bonus) GS.addMoney(bonus, 'Police semée');
      worst = 0;
      showHint('Tu n’es plus recherché', 2200);
    }
  }
  // gyrophares : les deux lampes alternent
  const ph = Math.floor(GS.time * 7) & 1;
  if (ph !== (copFlash & 1)) {
    copFlash++;
    flashBar(ph);
  }
  lit = ph ? 0 : 1;
  const nk = 1 - GS.daylight * 0.8;                                      // halos discrets de jour, francs de nuit
  haloSize = 1.0 + nk * 2.4;
  haloRed.opacity = ph ? 0.3 + 0.65 * nk : 0.04 * nk; haloBlue.opacity = ph ? 0.04 * nk : 0.3 + 0.65 * nk;
  // renforts
  copTimer -= dt;
  const stars = heatStars();
  if (stars > 0 && !GS.gameOver && copTimer <= 0) {
    copTimer = 1.6;
    const want = WANT[stars].slice();
    let chasing = 0, total = 0;
    for (const c of cops) {
      if (c.dead || c.block || c.air) continue;
      total++;
      if (c.leave) continue;
      const i = want.indexOf(c.type);
      if (i >= 0) { want.splice(i, 1); chasing++; } else if (c.state !== 'abandon') c.leave = true;   // relève : un niveau au-dessus remplace l'ancien
    }
    if (want.length && chasing < MAX_CARS && total < MAX_CARS + 3) spawnCop(want[0]);
    for (const c of cops) c.full = false;
  }
  if (GS.onFoot || stoppedT > 1.2) assignSlots(cops);
  heliWait -= dt;
  if (stars >= 4 && !GS.gameOver && heliWait <= 0 && !cops.some(c => c.air && !c.leave && !c.dead)) { spawnCop('heli'); heliWait = 3; }
  updateRoadblocks(dt, ROADBLOCK_API, GS.gameOver ? 0 : stars);
  shellStep(dt);
  let near = 1e9;
  for (let i = cops.length - 1; i >= 0; i--) {
    const c = cops[i];
    if (copStep(c, dt)) { if (!c.dead) scene.remove(c.g); cops.splice(i, 1); continue; }
    if (c.state !== 'abandon') near = Math.min(near, c.dist);
  }
  separate(cops);                       // elles ne se traversent pas et ne s'empilent pas (swarm.js)
  for (let i = officers.length - 1; i >= 0; i--) if (officerStep(officers[i], dt)) { scene.remove(officers[i].per.g); officers.splice(i, 1); }
  for (const q of tracers) if (q.t > 0 && (q.t -= dt) <= 0) q.m.visible = false;
  sirenSet(near < 520 && !GS.gameOver ? clamp(1 - near / 520, 0, 1) : 0, GS.time);
}

const ROADBLOCK_API = { addCar, dismount };

// position des voitures, agents et traces dans la scène (origine flottante)
export function syncCops(ox, oz) {
  syncRoadblocks(ox, oz); syncShell(ox, oz);
  for (const c of cops) { c.g.position.set(c.x - ox, c.y, c.z - oz); c.g.rotation.set(c.pitch, c.yaw, 0); }
  for (const o of officers) { o.per.g.position.set(o.x - ox, o.y, o.z - oz); o.per.g.rotation.y = o.yaw; }
  drawCrowd(officers, GS.CITY.peds, traffic, GS.CITY.cars);   // membres et roues identiques regroupés (crowd.js)
  for (const q of tracers) {
    if (q.t <= 0) continue;
    const dx = q.x2 - q.x1, dy = q.y2 - q.y1, dz = q.z2 - q.z1, len = Math.hypot(dx, dy, dz) || 1;
    q.m.position.set((q.x1 + q.x2) / 2 - ox, (q.y1 + q.y2) / 2, (q.z1 + q.z2) / 2 - oz);
    q.m.scale.set(1, 1, len); q.m.lookAt(q.x2 - ox, q.y2, q.z2 - oz);
  }
}
