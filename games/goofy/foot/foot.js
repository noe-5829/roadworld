// Groupe de modules (67-foot.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { crunch, wrench } from '../audio/audio.js';
import { bleed, puff } from '../fx/fx.js';
import { LOOK_PLAYER, animatePerson, buildPerson, setPersonLOD } from '../people/people.js';
import { applyCamMode, keys, kk, setR, showHint } from '../player/player-1.js';
import { updateDamage } from '../player/player-2.js';
import { hurtPlayer } from '../player/player-3.js';
import { cops } from '../police/police.js';
import { scene } from '../render/render-1.js';
import { traffic } from '../traffic/traffic.js';
import { CH, ROAD_SP, WATER, clamp, roadOffset, surfaceAt } from '../world/world-1.js';
import { chunks } from '../world/world-2.js';
import { roadWd, roadX } from '../world/world-4.js';

// ======== foot/67-foot.js ========
// ================= à pied : sortir de la voiture, marcher, y remonter, la rappeler =================
// En voiture, P est la voiture. À pied, P est le joueur ; la voiture reste garée à l'endroit de PK (même corps pour la police, le canon, les gains).
const PK = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
GS.PK = PK;
const FOOT_RUN = 7.6;
export const FOOT_SPRINT = 13.5;
const FOOT_BACK = 3.4;
const FOOT_JUMP = 9;
const FOOT_G = 26;
const FOOT_R = 0.5;
export const avatar = buildPerson(LOOK_PLAYER);
avatar.g.visible = false; scene.add(avatar.g);
avatar.g.traverse(o => { if (o.isMesh) o.castShadow = true; });
let footFalling = false;
let footJumpHeld = false;
let footGY = 0;
let footHitCd = 0;
let callCd = 0;
const footKn = { x: 0, z: 0 };                       // projection (renversé par un véhicule, souffle d'une explosion)
const PK_CIRCLES = [{ z: -1.35, r: 1.05 }, { z: 0, r: 1.1 }, { z: 1.35, r: 1.05 }];

// ---- ce qui bloque un emplacement : eau, troncs et rochers, immeubles et lampadaires de la ville ----
function solidBlocked(x, z, r) {
  const pcx = Math.floor(x / CH), pcz = Math.floor(z / CH);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c) continue;
    for (const t of c.solids) { if (t.air) continue; const ex = x - t.x, ez = z - t.z, rr = t.r + r; if (ex * ex + ez * ez < rr * rr) return true; }
  }
  return false;
}
GS.solidBlocked = solidBlocked;
const spotFree = (x, z, r) => surfaceAt(x, z) > WATER + 1.2 && !solidBlocked(x, z, r) && !GS.CITY.blocked(x, z, r);

// la voiture garée épouse le terrain comme en roulant
function parkPose() {
  const rx = Math.cos(PK.yaw), rz = -Math.sin(PK.yaw), bx = Math.sin(PK.yaw), bz = Math.cos(PK.yaw);
  const wh = (lx, lz) => Math.max(surfaceAt(PK.x + rx * lx + bx * lz, PK.z + rz * lx + bz * lz), WATER);
  const hFL = wh(-0.95, -1.4), hFR = wh(0.95, -1.4), hRL = wh(-0.95, 1.4), hRR = wh(0.95, 1.4);
  PK.y = (hFL + hFR + hRL + hRR) / 4;
  PK.pitch = Math.atan2((hFL + hFR) / 2 - (hRL + hRR) / 2, 2.8);
  PK.roll = Math.atan2((hFR + hRR) / 2 - (hFL + hRL) / 2, 1.9);
}
function placeCar(x, z, yaw) {
  PK.x = x; PK.z = z; PK.yaw = yaw; parkPose();
  for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283; GS.pt(GS.fire, x + Math.cos(a) * 1.8, PK.y + 0.6 + Math.random() * 0.8, z + Math.sin(a) * 1.8, Math.cos(a) * 1.6, 1.5 + Math.random() * 2, Math.sin(a) * 1.6, 0.05 + Math.random() * 0.05, 0.4, 0.75, 0.9, 1); }
  wrench();
}

// ---- descendre ----
function engineMute(m) { if (GS.engGain && GS.actx) { try { GS.engGain.gain.setTargetAtTime(m ? 0 : 0.035, GS.actx.currentTime, 0.08); } catch (e) {} } }
function exitCar() {
  const rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
  PK.x = GS.P.x; PK.z = GS.P.z; PK.yaw = GS.P.yaw; parkPose();
  // côté conducteur (à gauche) ; si c'est bloqué, côté passager
  let sx = PK.x - rx * 2.6, sz = PK.z - rz * 2.6;
  if (!spotFree(sx, sz, FOOT_R)) { sx = PK.x + rx * 2.6; sz = PK.z + rz * 2.6; if (!spotFree(sx, sz, FOOT_R)) { sx = PK.x - Math.sin(GS.P.yaw) * 3.6; sz = PK.z - Math.cos(GS.P.yaw) * 3.6; } }
  GS.P.x = sx; GS.P.z = sz; GS.P.px = sx; GS.P.pz = sz; GS.P.vx = GS.P.vz = 0; GS.P.alt = 0; GS.P.vy = 0; footKn.x = footKn.z = 0;
  GS.flying = false; GS.dashing = false; GS.cruise = false; GS.nitOn = false; GS.nitK = 0; GS.braking = false; GS.reversing = false; GS.engThr = 0; GS.steerVis = 0;
  GS.onFoot = true; footFalling = false; footJumpHeld = false;
  avatar.ph = 0; avatar.aim = 0; avatar.fall = 0; setPersonLOD(avatar, false);
  footGY = GS.P.y = Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
  setR(GS.viewR()); engineMute(true); applyCamMode();
  showHint('<kbd>F</kbd> remonter · <kbd>C</kbd> rappeler la voiture', 3400);
}
// ---- remonter (force : on est mort à pied, on repart au volant) ----
function boardCar(force) {
  GS.P.x = PK.x; GS.P.z = PK.z; GS.P.yaw = PK.yaw; GS.P.px = GS.P.x; GS.P.pz = GS.P.z; GS.P.vx = GS.P.vz = 0; GS.P.alt = 0; GS.P.vy = 0; GS.P.y = PK.y;
  GS.pitchV = PK.pitch; GS.rollV = PK.roll; GS.camYaw = GS.P.yaw; footKn.x = footKn.z = 0;
  GS.onFoot = false; footFalling = false; avatar.g.visible = false;
  engineMute(false); applyCamMode();
}
GS.boardCar = boardCar;
function footFall() { footFalling = true; }
GS.footFall = footFall;

function toggleCar() {
  if (GS.gameOver || !GS.started) return;
  if (GS.onFoot) {
    if (Math.hypot(GS.P.x - PK.x, GS.P.z - PK.z) < 5.2) boardCar(false);
    else showHint('Trop loin de la voiture · <kbd>C</kbd> la rappelle', 2400);
    return;
  }
  if (GS.flying || GS.dashing || GS.P.alt > 1.2) { showHint('Pose-toi pour descendre', 1800); return; }
  if (Math.hypot(GS.P.vx, GS.P.vz) > 7) { showHint('Ralentis pour descendre', 1800); return; }
  if (surfaceAt(GS.P.x, GS.P.z) < WATER + 0.6) { showHint('Impossible de descendre dans l’eau', 2000); return; }
  exitCar();
}
GS.toggleCar = toggleCar;

// ---- rappeler la voiture (ou la remettre sur la route quand on est coincé) ----
function towToRoad(x, z, ref) {
  const k = Math.round(x / ROAD_SP), zz = Math.round(z);
  let yaw = Math.atan(roadWd(zz, k));
  if (Math.cos(ref - yaw) < 0) yaw += Math.PI;
  const side = Math.cos(yaw) > 0 ? 3.3 : -3.3;
  return { x: roadX(zz, k) + side, z: zz, yaw };
}
function callCar() {
  if (GS.gameOver || !GS.started || GS.time < callCd) return;
  callCd = GS.time + 2.5;
  if (!GS.onFoot) {                                     // au volant : dépannage, la voiture revient sur la route la plus proche
    const t = towToRoad(GS.P.x, GS.P.z, GS.P.yaw);
    GS.P.x = t.x; GS.P.z = t.z; GS.P.yaw = t.yaw; GS.P.px = GS.P.x; GS.P.pz = GS.P.z; GS.P.vx = GS.P.vz = 0; GS.P.vy = 0; GS.P.alt = 0; GS.camYaw = GS.P.yaw;
    GS.P.y = Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
    for (let i = 0; i < 8; i++) puff(GS.P.x + (Math.random() - 0.5) * 3, GS.P.y + 0.3, GS.P.z + (Math.random() - 0.5) * 3);
    showHint('Voiture remise sur la route', 1800);
    return;
  }
  if (Math.hypot(GS.P.x - PK.x, GS.P.z - PK.z) < 8) { showHint('La voiture est juste là · <kbd>F</kbd> pour monter', 2000); return; }
  // elle arrive devant toi, sinon à côté
  const fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
  const tries = [[fx * 8, fz * 8], [fx * 8 + rx * 5, fz * 8 + rz * 5], [fx * 8 - rx * 5, fz * 8 - rz * 5], [rx * 8, rz * 8], [-rx * 8, -rz * 8], [-fx * 9, -fz * 9], [fx * 14, fz * 14]];
  let spot = null;
  for (const [dx, dz] of tries) if (spotFree(GS.P.x + dx, GS.P.z + dz, 2.2)) { spot = [GS.P.x + dx, GS.P.z + dz]; break; }
  if (!spot) spot = [GS.P.x + fx * 8, GS.P.z + fz * 8];
  const nearRoad = Math.abs(roadOffset(spot[0], spot[1])) < 26;
  let yaw = GS.P.yaw + Math.PI / 2;                     // en travers : la portière face au joueur
  if (nearRoad) yaw = towToRoad(spot[0], spot[1], GS.P.yaw).yaw;
  placeCar(spot[0], spot[1], yaw);
  showHint('La voiture est arrivée · <kbd>F</kbd> pour monter', 2200);
}
GS.callCar = callCar;

// ---- obstacles et véhicules ----
function circlesPush(ox, oz, yaw, circles, rad) {    // repousse le joueur hors d'un véhicule ; renvoie la normale touchée ou null
  const bx = Math.sin(yaw), bz = Math.cos(yaw);
  for (const c of circles) {
    const cx = ox + bx * c.z, cz = oz + bz * c.z, ex = GS.P.x - cx, ez = GS.P.z - cz, rr = c.r + FOOT_R, d2 = ex * ex + ez * ez;
    if (d2 < rr * rr) {
      const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
      GS.P.x += nx * (rr - d); GS.P.z += nz * (rr - d);
      return { nx, nz };
    }
  }
  return null;
}
// véhicule (circulation, ville, police) qui roule sur le joueur : dégâts selon la vitesse, projection
function vehicleVsFoot(V, yaw, v) {
  const n = circlesPush(V.x, V.z, yaw, V.circles, 0);
  if (!n) return;
  if (Math.abs(v) > 3 && footHitCd <= 0 && !GS.gameOver) {
    footHitCd = 0.9;
    const k = Math.min(1, Math.abs(v) / 18);
    hurtPlayer(Math.min(75, 14 + Math.abs(v) * 3.2), 'run');
    const fxv = -Math.sin(yaw) * Math.sign(v), fzv = -Math.cos(yaw) * Math.sign(v);
    footKn.x = fxv * (7 + 12 * k) + n.nx * 3; footKn.z = fzv * (7 + 12 * k) + n.nz * 3; GS.P.vy = 6 + 5 * k;
    bleed(GS.P.x, GS.P.y + 0.9, GS.P.z, 0.6, fxv * 8, fzv * 8); crunch(10 + Math.abs(v));
  }
}
function footVehicles(dt) {
  footHitCd -= dt;
  circlesPush(PK.x, PK.z, PK.yaw, PK_CIRCLES, 0);
  for (const T of traffic) { if (Math.abs(T.x - GS.P.x) > 14 || Math.abs(T.z - GS.P.z) > 14) continue; vehicleVsFoot(T, T.yaw, T.v); }
  for (const o of GS.CITY.cars) { if (Math.abs(o.x - GS.P.x) > 14 || Math.abs(o.z - GS.P.z) > 14) continue; vehicleVsFoot(o, o.yaw, o.v); }
  for (const c of cops) { if (!c.dead && Math.abs(c.x - GS.P.x) < 14 && Math.abs(c.z - GS.P.z) < 14) vehicleVsFoot(c, c.yaw, c.v); }
}

// ---- une image à pied ----
export function stepFoot(dt) {
  const dead = GS.gameOver;
  GS.P.px = GS.P.x; GS.P.pz = GS.P.z;
  if (!dead) GS.P.yaw += ((GS.isLeft() ? 1 : 0) - (GS.isRight() ? 1 : 0)) * 2.8 * dt;
  const fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
  const water = surfaceAt(GS.P.x, GS.P.z) < WATER - 0.3;
  let want = 0;
  if (!dead) { if (GS.isFwd() || GS.cruise) want = 1; else if (GS.isBack()) want = -1; }
  const sprint = want > 0 && !!keys.Tab && !GS.P.nitLock && GS.P.nit > 0 && !water;
  if (GS.levOn) { GS.P.nit = 100; GS.P.nitLock = false; }
  if (sprint) { GS.P.nit = Math.max(0, GS.P.nit - 20 * dt); if (GS.P.nit <= 0) GS.P.nitLock = true; } else GS.P.nit = Math.min(100, GS.P.nit + 16 * dt);
  if (GS.P.nitLock && GS.P.nit >= 25) GS.P.nitLock = false;
  GS.nitOn = false; GS.steerVis += (0 - GS.steerVis) * Math.min(1, dt * 7);
  const top = (want > 0 ? (sprint ? FOOT_SPRINT : FOOT_RUN) : want < 0 ? -FOOT_BACK : 0) * (water ? 0.45 : 1);
  let vf = GS.P.vx * fx + GS.P.vz * fz;
  vf += clamp(top - vf, -40 * dt, 32 * dt);
  GS.P.vx = fx * vf; GS.P.vz = fz * vf;
  const jump = !dead && !!keys.Space;
  if (jump && !footJumpHeld && GS.P.alt < 0.06 && !water) GS.P.vy = FOOT_JUMP;
  footJumpHeld = jump;
  GS.P.vy -= FOOT_G * dt; GS.P.alt += GS.P.vy * dt;
  if (GS.P.alt <= 0) { GS.P.alt = 0; if (GS.P.vy < 0) GS.P.vy = 0; }
  // déplacement par petits pas : on ne traverse ni tronc ni mur
  const ox = GS.P.x, oz = GS.P.z;
  let tLeft = dt;
  const kx = footKn.x, kz = footKn.z; footKn.x *= Math.exp(-3.2 * dt); footKn.z *= Math.exp(-3.2 * dt);
  for (let g = 0; g < 8 && tLeft > 1e-5; g++) {
    const mx = GS.P.vx + kx, mz = GS.P.vz + kz, sp = Math.hypot(mx, mz), sub = sp > 1 ? Math.min(tLeft, 0.35 / sp) : tLeft;
    GS.P.x += mx * sub; GS.P.z += mz * sub; tLeft -= sub;
    GS.collideSolids();
  }
  footVehicles(dt);
  const gy = water ? WATER - 0.8 : Math.max(surfaceAt(GS.P.x, GS.P.z), WATER);
  if (Math.abs(gy - footGY) > 1.2) footGY = gy; else footGY += (gy - footGY) * Math.min(1, dt * 22);   // adoucit les aspérités du sol
  GS.P.y = footGY + GS.P.alt;
  parkPose();
  updateDamage(dt);
  GS.worldTick(dt);
  const spdH = Math.hypot(GS.P.x - ox, GS.P.z - oz) / Math.max(dt, 1e-4);
  GS.traveled += Math.hypot(GS.P.x - ox, GS.P.z - oz);
  animatePerson(avatar, dt, dead ? 0 : Math.min(spdH, 14) * (vf < -0.5 ? 0.8 : 1) * (water ? 0.6 : 1), 0, footFalling ? 1 : 0);
  if (water && Math.random() < dt * 5 && spdH > 1) puff(GS.P.x, WATER + 0.1, GS.P.z);
}
