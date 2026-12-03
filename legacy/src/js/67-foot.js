// ================= à pied : sortir de la voiture, marcher, y remonter, la rappeler =================
// En voiture, P est la voiture. À pied, P est le joueur ; la voiture reste garée à l'endroit de PK (même corps pour la police, le canon, les gains).
const PK = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
const FOOT_RUN = 7.6, FOOT_SPRINT = 13.5, FOOT_BACK = 3.4, FOOT_JUMP = 9, FOOT_G = 26, FOOT_R = 0.5;
const avatar = buildPerson(LOOK_PLAYER);
avatar.g.visible = false; scene.add(avatar.g);
avatar.g.traverse(o => { if (o.isMesh) o.castShadow = true; });
let footFalling = false, footJumpHeld = false, footGY = 0, footHitCd = 0, callCd = 0;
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
const spotFree = (x, z, r) => surfaceAt(x, z) > WATER + 1.2 && !solidBlocked(x, z, r) && !CITY.blocked(x, z, r);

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
  for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283; pt(fire, x + Math.cos(a) * 1.8, PK.y + 0.6 + Math.random() * 0.8, z + Math.sin(a) * 1.8, Math.cos(a) * 1.6, 1.5 + Math.random() * 2, Math.sin(a) * 1.6, 0.05 + Math.random() * 0.05, 0.4, 0.75, 0.9, 1); }
  wrench();
}

// ---- descendre ----
function engineMute(m) { if (engGain && actx) { try { engGain.gain.setTargetAtTime(m ? 0 : 0.035, actx.currentTime, 0.08); } catch (e) {} } }
function exitCar() {
  const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  PK.x = P.x; PK.z = P.z; PK.yaw = P.yaw; parkPose();
  // côté conducteur (à gauche) ; si c'est bloqué, côté passager
  let sx = PK.x - rx * 2.6, sz = PK.z - rz * 2.6;
  if (!spotFree(sx, sz, FOOT_R)) { sx = PK.x + rx * 2.6; sz = PK.z + rz * 2.6; if (!spotFree(sx, sz, FOOT_R)) { sx = PK.x - Math.sin(P.yaw) * 3.6; sz = PK.z - Math.cos(P.yaw) * 3.6; } }
  P.x = sx; P.z = sz; P.px = sx; P.pz = sz; P.vx = P.vz = 0; P.alt = 0; P.vy = 0; footKn.x = footKn.z = 0;
  flying = false; dashing = false; cruise = false; nitOn = false; nitK = 0; braking = false; reversing = false; engThr = 0; steerVis = 0;
  onFoot = true; footFalling = false; footJumpHeld = false;
  avatar.ph = 0; avatar.aim = 0; avatar.fall = 0; setPersonLOD(avatar, false);
  footGY = P.y = Math.max(surfaceAt(P.x, P.z), WATER);
  setR(4); engineMute(true); applyCamMode();
  showHint('<kbd>F</kbd> remonter · <kbd>C</kbd> rappeler la voiture', 3400);
}
// ---- remonter (force : on est mort à pied, on repart au volant) ----
function boardCar(force) {
  P.x = PK.x; P.z = PK.z; P.yaw = PK.yaw; P.px = P.x; P.pz = P.z; P.vx = P.vz = 0; P.alt = 0; P.vy = 0; P.y = PK.y;
  pitchV = PK.pitch; rollV = PK.roll; camYaw = P.yaw; footKn.x = footKn.z = 0;
  onFoot = false; footFalling = false; avatar.g.visible = false;
  engineMute(false); applyCamMode();
}
function footFall() { footFalling = true; }

function toggleCar() {
  if (gameOver || !started) return;
  if (onFoot) {
    if (Math.hypot(P.x - PK.x, P.z - PK.z) < 5.2) boardCar(false);
    else showHint('Trop loin de la voiture · <kbd>C</kbd> la rappelle', 2400);
    return;
  }
  if (flying || dashing || P.alt > 1.2) { showHint('Pose-toi pour descendre', 1800); return; }
  if (Math.hypot(P.vx, P.vz) > 7) { showHint('Ralentis pour descendre', 1800); return; }
  if (surfaceAt(P.x, P.z) < WATER + 0.6) { showHint('Impossible de descendre dans l’eau', 2000); return; }
  exitCar();
}

// ---- rappeler la voiture (ou la remettre sur la route quand on est coincé) ----
function towToRoad(x, z, ref) {
  const k = Math.round(x / ROAD_SP), zz = Math.round(z);
  let yaw = Math.atan(roadWd(zz, k));
  if (Math.cos(ref - yaw) < 0) yaw += Math.PI;
  const side = Math.cos(yaw) > 0 ? 3.3 : -3.3;
  return { x: roadX(zz, k) + side, z: zz, yaw };
}
function callCar() {
  if (gameOver || !started || time < callCd) return;
  callCd = time + 2.5;
  if (!onFoot) {                                     // au volant : dépannage, la voiture revient sur la route la plus proche
    const t = towToRoad(P.x, P.z, P.yaw);
    P.x = t.x; P.z = t.z; P.yaw = t.yaw; P.px = P.x; P.pz = P.z; P.vx = P.vz = 0; P.vy = 0; P.alt = 0; camYaw = P.yaw;
    P.y = Math.max(surfaceAt(P.x, P.z), WATER);
    for (let i = 0; i < 8; i++) puff(P.x + (Math.random() - 0.5) * 3, P.y + 0.3, P.z + (Math.random() - 0.5) * 3);
    showHint('Voiture remise sur la route', 1800);
    return;
  }
  if (Math.hypot(P.x - PK.x, P.z - PK.z) < 8) { showHint('La voiture est juste là · <kbd>F</kbd> pour monter', 2000); return; }
  // elle arrive devant toi, sinon à côté
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const tries = [[fx * 8, fz * 8], [fx * 8 + rx * 5, fz * 8 + rz * 5], [fx * 8 - rx * 5, fz * 8 - rz * 5], [rx * 8, rz * 8], [-rx * 8, -rz * 8], [-fx * 9, -fz * 9], [fx * 14, fz * 14]];
  let spot = null;
  for (const [dx, dz] of tries) if (spotFree(P.x + dx, P.z + dz, 2.2)) { spot = [P.x + dx, P.z + dz]; break; }
  if (!spot) spot = [P.x + fx * 8, P.z + fz * 8];
  const nearRoad = Math.abs(roadOffset(spot[0], spot[1])) < 26;
  let yaw = P.yaw + Math.PI / 2;                     // en travers : la portière face au joueur
  if (nearRoad) yaw = towToRoad(spot[0], spot[1], P.yaw).yaw;
  placeCar(spot[0], spot[1], yaw);
  showHint('La voiture est arrivée · <kbd>F</kbd> pour monter', 2200);
}

// ---- obstacles et véhicules ----
function circlesPush(ox, oz, yaw, circles, rad) {    // repousse le joueur hors d'un véhicule ; renvoie la normale touchée ou null
  const bx = Math.sin(yaw), bz = Math.cos(yaw);
  for (const c of circles) {
    const cx = ox + bx * c.z, cz = oz + bz * c.z, ex = P.x - cx, ez = P.z - cz, rr = c.r + FOOT_R, d2 = ex * ex + ez * ez;
    if (d2 < rr * rr) {
      const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
      P.x += nx * (rr - d); P.z += nz * (rr - d);
      return { nx, nz };
    }
  }
  return null;
}
// véhicule (circulation, ville, police) qui roule sur le joueur : dégâts selon la vitesse, projection
function vehicleVsFoot(V, yaw, v) {
  const n = circlesPush(V.x, V.z, yaw, V.circles, 0);
  if (!n) return;
  if (Math.abs(v) > 3 && footHitCd <= 0 && !gameOver) {
    footHitCd = 0.9;
    const k = Math.min(1, Math.abs(v) / 18);
    hurtPlayer(Math.min(75, 14 + Math.abs(v) * 3.2), 'run');
    const fxv = -Math.sin(yaw) * Math.sign(v), fzv = -Math.cos(yaw) * Math.sign(v);
    footKn.x = fxv * (7 + 12 * k) + n.nx * 3; footKn.z = fzv * (7 + 12 * k) + n.nz * 3; P.vy = 6 + 5 * k;
    bleed(P.x, P.y + 0.9, P.z, 0.6, fxv * 8, fzv * 8); crunch(10 + Math.abs(v));
  }
}
function footVehicles(dt) {
  footHitCd -= dt;
  circlesPush(PK.x, PK.z, PK.yaw, PK_CIRCLES, 0);
  for (const T of traffic) { if (Math.abs(T.x - P.x) > 14 || Math.abs(T.z - P.z) > 14) continue; vehicleVsFoot(T, T.yaw, T.v); }
  for (const o of CITY.cars) { if (Math.abs(o.x - P.x) > 14 || Math.abs(o.z - P.z) > 14) continue; vehicleVsFoot(o, o.yaw, o.v); }
  for (const c of cops) { if (!c.dead && Math.abs(c.x - P.x) < 14 && Math.abs(c.z - P.z) < 14) vehicleVsFoot(c, c.yaw, c.v); }
}

// ---- une image à pied ----
function stepFoot(dt) {
  const dead = gameOver;
  P.px = P.x; P.pz = P.z;
  if (!dead) P.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * 2.8 * dt;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const water = surfaceAt(P.x, P.z) < WATER - 0.3;
  let want = 0;
  if (!dead) { if (kk.z || cruise) want = 1; else if (kk.s) want = -1; }
  const sprint = want > 0 && !!keys.Tab && !P.nitLock && P.nit > 0 && !water;
  if (levOn) { P.nit = 100; P.nitLock = false; }
  if (sprint) { P.nit = Math.max(0, P.nit - 20 * dt); if (P.nit <= 0) P.nitLock = true; } else P.nit = Math.min(100, P.nit + 16 * dt);
  if (P.nitLock && P.nit >= 25) P.nitLock = false;
  nitOn = false; steerVis += (0 - steerVis) * Math.min(1, dt * 7);
  const top = (want > 0 ? (sprint ? FOOT_SPRINT : FOOT_RUN) : want < 0 ? -FOOT_BACK : 0) * (water ? 0.45 : 1);
  let vf = P.vx * fx + P.vz * fz;
  vf += clamp(top - vf, -40 * dt, 32 * dt);
  P.vx = fx * vf; P.vz = fz * vf;
  const jump = !dead && !!keys.Space;
  if (jump && !footJumpHeld && P.alt < 0.06 && !water) P.vy = FOOT_JUMP;
  footJumpHeld = jump;
  P.vy -= FOOT_G * dt; P.alt += P.vy * dt;
  if (P.alt <= 0) { P.alt = 0; if (P.vy < 0) P.vy = 0; }
  // déplacement par petits pas : on ne traverse ni tronc ni mur
  const ox = P.x, oz = P.z;
  let tLeft = dt;
  const kx = footKn.x, kz = footKn.z; footKn.x *= Math.exp(-3.2 * dt); footKn.z *= Math.exp(-3.2 * dt);
  for (let g = 0; g < 8 && tLeft > 1e-5; g++) {
    const mx = P.vx + kx, mz = P.vz + kz, sp = Math.hypot(mx, mz), sub = sp > 1 ? Math.min(tLeft, 0.35 / sp) : tLeft;
    P.x += mx * sub; P.z += mz * sub; tLeft -= sub;
    collideSolids();
  }
  footVehicles(dt);
  const gy = water ? WATER - 0.8 : Math.max(surfaceAt(P.x, P.z), WATER);
  if (Math.abs(gy - footGY) > 1.2) footGY = gy; else footGY += (gy - footGY) * Math.min(1, dt * 22);   // adoucit les aspérités du sol
  P.y = footGY + P.alt;
  parkPose();
  updateDamage(dt);
  worldTick(dt);
  const spdH = Math.hypot(P.x - ox, P.z - oz) / Math.max(dt, 1e-4);
  traveled += Math.hypot(P.x - ox, P.z - oz);
  animatePerson(avatar, dt, dead ? 0 : Math.min(spdH, 14) * (vf < -0.5 ? 0.8 : 1) * (water ? 0.6 : 1), 0, footFalling ? 1 : 0);
  if (water && Math.random() < dt * 5 && spdH > 1) puff(P.x, WATER + 0.1, P.z);
}
