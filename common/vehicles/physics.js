// Physique des véhicules : quatre préréglages (arcade, realistic, explore, goofy) portés de 70-simulation.js / 40-player-car.js (v17), améliorés.
// Conventions : yaw 0 = vers −Z ; steer +1 = à droite (le yaw diminue) ; throttle < 0 = freine puis RECULE (touche S) ; vitesses en m/s.
// Le monde est fourni par le jeu : v.world = { groundAt(x,z), blocked(x,z,r,alt) } (+ facultatif surface(x,z) → 'road'|'dirt'|'grass'|'sand'|'snow'|'ice'|'water').
// `blocked` renvoie faux (libre), vrai (bloqué) ou { nx, nz } (normale de l'obstacle vers le véhicule, plus précis).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const PRESETS = {
  // durability : { hp : multiplicateur de points de vie, dmg : multiplicateur des pertes } ; terrain : force de l'effet du sol (0 = aucun, 1 = plein)
  arcade: { maxRoad: 62, maxOff: 46, accel: 30, nitroAccel: 70, nitroMax: 1.45, revMax: 16, brake: 55, steerRate: 2.5, steerFalloff: 42, yawTau: 0.07, latRoad: 9, latOff: 5, latDrift: 1.1, drag: 0.035, driftYaw: 2.1, restitution: 0.25, jumpV: 9, gravity: 30, nitro: true, slope: 4.4, hpMul: 1.8, dmgMul: 0.6, terrain: 0.6, airSpin: true, airPitch: 4.8, airRoll: 5.6, airYaw: 2.6 },
  realistic: { maxRoad: 76, maxOff: 44, accel: 11, accelTaper: 0.8, nitroAccel: 11, nitroMax: 1, revMax: 11, brake: 17, steerRate: 1.8, steerFalloff: 32, yawTau: 0.18, latRoad: 6.8, latOff: 3.4, latDrift: 0.9, drag: 0.028, driftYaw: 1.5, restitution: 0.12, jumpV: 0, gravity: 14, nitro: false, slope: 6, speedGripLoss: 0.35, inertia: true, hpMul: 2.0, dmgMul: 0.55, terrain: 1, airSpin: false },
  // explore : conduite vive en monde ouvert, sans nitro (docs/requests/5-chef-vitesse-voiture.md)
  explore: { maxRoad: 68, maxOff: 46, accel: 30, accelTaper: 0.9, nitroAccel: 30, nitroMax: 1, revMax: 14, brake: 48, steerRate: 2.0, steerFalloff: 30, yawTau: 0.12, latRoad: 8, latOff: 4.2, latDrift: 1.0, drag: 0.03, driftYaw: 1.7, restitution: 0.15, jumpV: 0, gravity: 14, nitro: false, slope: 6, speedGripLoss: 0.25, inertia: true, hpMul: 2.0, dmgMul: 0.5, terrain: 1, airSpin: false },
  goofy: { maxRoad: 72, maxOff: 46, accel: 38, nitroAccel: 85, nitroMax: 1.5, revMax: 17, brake: 50, steerRate: 2.1, steerFalloff: 38, yawTau: 0.03, latRoad: 7.5, latOff: 3.5, latDrift: 0.8, drag: 0.04, driftYaw: 2.2, restitution: 0.4, jumpV: 11, gravity: 32, nitro: true, slope: 4.4, flyTurn: 2.6, fly: true, dash: true, hpMul: 2.4, dmgMul: 0.5, terrain: 0.35, airSpin: true, airPitch: 5.4, airRoll: 6.6, airYaw: 3.0 },
};
// Sols : [adhérence latérale, adhérence de traction (accélération et freinage), vitesse maximale, traînée]. Valeurs « pleines » (préréglage realistic) ;
// les autres préréglages les atténuent (arcade 0,6 ; goofy 0,35). Le monde fournit world.surface(x, z) → 'road' | 'dirt' | 'grass' | 'sand' | 'snow' | 'ice' | 'water'.
const SURF = {
  road: [1, 1, 1, 1], dirt: [0.8, 0.88, 0.9, 3], grass: [0.7, 0.8, 0.8, 4.5], sand: [0.55, 0.62, 0.66, 7], snow: [0.38, 0.45, 0.74, 4.2], ice: [0.16, 0.2, 0.9, 1.2], water: [0.3, 0.3, 0.3, 24],
};
const ALIAS = { rock: 'dirt', gravel: 'dirt', mud: 'dirt', beach: 'sand', desert: 'sand', savanna: 'dirt', asphalt: 'road', concrete: 'road', city: 'road' };
const mixTo = (v, k) => 1 + (v - 1) * k;      // k = force du terrain du préréglage

/** Réglages effectifs : préréglage × facteurs du modèle × fiche (moteur). */
export function resolvePreset(name, handling, stats) {
  const base = PRESETS[name] || PRESETS.arcade, h = handling || {}, eng = stats ? stats.engine : 3;
  return { ...base, name, kSpeed: (h.speed ?? 1) * (0.94 + 0.03 * eng), kAccel: (h.accel ?? 1) * (0.9 + 0.05 * eng), kSteer: h.steer ?? 1, kGrip: h.grip ?? 1, mass: h.mass ?? 1 };
}

export function initState(s) {
  Object.assign(s, { x: 0, z: 0, y: 0, yaw: 0, speed: 0, vx: 0, vz: 0, vy: 0, steer: 0, yawVel: 0, pitch: 0, roll: 0, alt: 0, nitro: 100, nitroLock: false, nitroOn: false, onGround: true, flying: false, dashing: false,
    braking: false, reversing: false, drifting: false, slip: 0, wheelAng: 0, rotor: 0, targetAlt: 10, hF: 0, hR: 0, hL: 0, hRt: 0, landed: 0, surface: 'road', grip: 1, airTime: 0, rotorSpeed: 0 });
  return s;
}

const tmpHit = { sev: 0, nx: 0, nz: 0, px: 0, py: 0, pz: 0 };

/** Un pas de conduite d'une voiture / moto / blindé. Renvoie un éventuel choc { sev, nx, nz, px, py, pz } (ou null). */
export function stepGround(v, dt, c) {
  const s = v.state, P = v.P, W = v.world, d = v.dims, dead = v.destroyed, tank = v.spec.kind === 'tank';
  const thrIn = dead ? 0 : clamp(c.throttle || 0, -1, 1), brk0 = dead ? 0.35 : clamp(c.brake || 0, 0, 1), st = dead ? 0 : clamp(c.steer || 0, -1, 1);
  const grounded = s.onGround && !s.flying;                                  // en l'air : ni frein, ni frein à main, ni marche arrière, ni poussée des roues
  const hb = !dead && !!c.handbrake && grounded && !tank;
  const brk = (s.onGround && !s.flying) || dead ? brk0 : 0;                   // pas de freinage en l'air
  s.steer += (st - s.steer) * Math.min(1, dt * 7);
  if (!dead && c.fly !== undefined && P.fly) s.flying = !!c.fly;
  if (!P.fly) s.flying = false;
  s.dashing = !dead && P.dash && !!c.dash;
  // sol sous le véhicule : relu au plus tous les 1,2 m (world.surface peut coûter cher), en l'air on garde le dernier
  if (W && W.surface && s.onGround && !s.flying) {
    const dx = s.x - v._sx, dz = s.z - v._sz;
    if (!(dx * dx + dz * dz < 1.44) || v._sn++ > 12) { v._sx = s.x; v._sz = s.z; v._sn = 0; let nm = W.surface(s.x, s.z); nm = ALIAS[nm] || nm; s.surface = SURF[nm] ? nm : 'road'; }
  } else if (!W || !W.surface) s.surface = 'road';
  const base = SURF[s.surface] || SURF.road, K = P.terrain ?? 1, steep = clamp(Math.hypot(v.gx || 0, v.gz || 0) * 0.9, 0, 0.55) * K;
  const surf = [mixTo(base[0], K) * (1 - steep * 0.6), mixTo(base[1], K) * (1 - steep), mixTo(base[2], K), 1 + (base[3] - 1) * K];
  s.grip = surf[0];
  const road = s.surface === 'road', air = !s.onGround || s.flying;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
  let rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
  let vf = s.vx * fx + s.vz * fz, vl = s.vx * rx + s.vz * rz;
  const perf = v.perfK;

  // --- nitro ---
  if (s.nitroLock && s.nitro >= 25) s.nitroLock = false;
  const wantNit = !dead && !!c.nitro && P.nitro && !s.nitroLock && s.nitro > 0 && s.surface !== 'water' && thrIn >= 0;
  let thr = thrIn; if (wantNit && thr === 0) thr = 1;
  if (wantNit) { s.nitro = Math.max(0, s.nitro - 26 * dt); if (s.nitro <= 0) s.nitroLock = true; } else s.nitro = Math.min(100, s.nitro + (c.nitro ? 5 : 14) * dt);
  s.nitroOn = wantNit;

  // --- direction ---
  const sf = clamp(vf / 6, -1, 1), drift = hb && vf > 8; s.drifting = drift;
  let target;
  if (tank) target = -s.steer * 1.05 * (1 - 0.35 * Math.min(1, Math.abs(vf) / 12));
  else {
    const fall = P.inertia ? 1 / (1 + Math.abs(vf) / P.steerFalloff) : 1 / (1 + Math.abs(vf) / (s.dashing ? 160 : P.steerFalloff));
    target = -s.steer * P.steerRate * P.kSteer * sf * fall * (drift ? P.driftYaw : 1) * (0.55 + 0.45 * surf[0]) / (P.inertia ? Math.sqrt(P.mass) : 1) * (s.flying && P.flyTurn ? P.flyTurn : 1);   // moins de prise = moins de braquage utile
  }
  target += v.pull * clamp(vf / 20, -1, 1);                                  // roue perdue : la voiture tire d'un côté
  s.yawVel += (target - s.yawVel) * Math.min(1, dt / P.yawTau);
  s.yaw += s.yawVel * dt * (air ? 0.25 : 1);
  const fx2 = -Math.sin(s.yaw), fz2 = -Math.cos(s.yaw); rx = Math.cos(s.yaw); rz = -Math.sin(s.yaw);
  vf = s.vx * fx2 + s.vz * fz2; vl = s.vx * rx + s.vz * rz;

  // --- moteur, freins, résistances ---
  let maxV = (road ? P.maxRoad : Math.min(P.maxRoad, Math.max(P.maxOff, P.maxRoad * 0.8)) * surf[2]) * P.kSpeed * perf * (wantNit ? P.nitroMax : 1);
  let acc = (wantNit ? P.nitroAccel : P.accel) * P.kAccel * perf * (0.3 + 0.7 * surf[1]) / (P.inertia ? Math.sqrt(P.mass) : 1);   // traction : la roue patine sur la neige et le sable
  if (s.flying) {                                                          // en vol : toujours plus vite que sur la route, quel que soit le véhicule (demande de Noé)
    const roadV = P.maxRoad * P.kSpeed * perf * (wantNit ? P.nitroMax : 1);
    maxV = Math.max(wantNit ? 260 : 120, roadV * 1.6); acc = wantNit ? 90 : 50;
    if (s.speed < roadV * 1.6) acc = Math.max(acc, roadV * 0.7);
  }
  if (s.dashing) { maxV = 190; acc = 160; thr = 1; }
  if (s.surface === 'water') maxV = Math.min(maxV, 14);
  const onWheels = !air;
  s.braking = onWheels && thr < 0 && vf > 0.5; s.reversing = onWheels && thr < 0 && vf < -0.5;
  if (air && !wantNit && !s.dashing && !s.flying) thr = 0;                 // roues dans le vide : aucune poussée, aucun freinage
  if (thr > 0) vf += acc * Math.pow(Math.max(0, 1 - vf / maxV), P.accelTaper || 1) * dt;
  else if (thr < 0) {
    if (vf > 0.5) vf -= P.brake * (0.35 + 0.65 * surf[1]) * dt;
    else vf = Math.max(-P.revMax, vf - 24 * Math.max(0.15, 1 + vf / P.revMax) * dt * perf);
  }
  if (brk > 0) { vf -= Math.sign(vf) * Math.min(Math.abs(vf), P.brake * (0.35 + 0.65 * surf[1]) * brk * dt); s.braking = s.braking || (brk > 0.2 && vf > 0.5); }
  vf -= vf * (air ? 0.03 : P.drag * surf[3]) * dt;
  if (thr === 0 && !brk) { const roll = (air ? 0.3 : 1.2 * surf[3]) * dt; vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll; }
  if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (drift ? 5 : 18) * dt);
  let grip = hb ? P.latDrift * (0.5 + 0.5 * surf[0]) : air ? 1.5 : (road ? P.latRoad : Math.min(P.latRoad, P.latOff + (P.latRoad - P.latOff) * 0.35)) * surf[0];
  grip *= P.kGrip * (tank ? 1.8 : 1);
  if (P.speedGripLoss && !hb) grip *= 1 - P.speedGripLoss * clamp(Math.abs(vf) / 55, 0, 1);
  vl *= Math.exp(-grip * dt);
  s.vx = fx2 * vf + rx * vl; s.vz = fz2 * vf + rz * vl;
  if (s.onGround && !s.flying) { s.vx -= (v.gx || 0) * P.slope * dt; s.vz -= (v.gz || 0) * P.slope * dt; }   // pente : la voiture glisse vers le bas
  s.slip = Math.abs(vl);

  // --- déplacement par pas de 1,5 m au plus (rien n'est traversé), collisions avec le monde ---
  let hit = null, left = dt;
  const alt = s.alt;
  for (let g = 0; g < 12 && left > 1e-5; g++) {
    const sp = Math.hypot(s.vx, s.vz), sub = sp > 1 ? Math.min(left, 1.5 / sp) : left;
    s.x += s.vx * sub; s.z += s.vz * sub; left -= sub;
    if (W && W.blocked) { const h = collide(v, alt); if (h && (!hit || h.sev > hit.sev)) hit = { ...h }; }
  }
  vf = s.vx * fx2 + s.vz * fz2; s.speed = vf;
  s.wheelAng -= vf * dt / (v.spec.wheelR || 0.34);
  vertical(v, dt, c, fx2, fz2, rx, rz, vf);
  return hit;
}

/** Cercles de collision le long du véhicule ; renvoie le choc le plus fort après avoir repoussé le véhicule hors de l'obstacle. */
function collide(v, alt) {
  const s = v.state, W = v.world, d = v.dims, r = Math.max(0.45, d.width * 0.46);
  const n = clamp(Math.ceil(d.length / (1.7 * r)), 2, 5), z0 = d.zFront + r, z1 = d.zBack - r, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  let best = null;
  for (let i = 0; i < n; i++) {
    const zl = z0 + (z1 - z0) * (i / (n - 1));
    let cx = s.x + sn * zl, cz = s.z + cs * zl;
    let b = W.blocked(cx, cz, r, alt); if (!b) continue;
    let nx, nz;
    if (b && typeof b === 'object' && b.nx !== undefined) { nx = b.nx; nz = b.nz; }
    else {
      nx = 0; nz = 0;
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, dx = Math.cos(a), dz = Math.sin(a); if (!W.blocked(cx + dx * (r + 0.5), cz + dz * (r + 0.5), r * 0.5, alt)) { nx += dx; nz += dz; } }
      let l = Math.hypot(nx, nz);
      if (l < 1e-3) { const sp = Math.hypot(s.vx, s.vz) || 1; nx = -s.vx / sp; nz = -s.vz / sp; } else { nx /= l; nz /= l; }
    }
    let l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    for (let k = 0; k < 6; k++) { s.x += nx * 0.25; s.z += nz * 0.25; cx += nx * 0.25; cz += nz * 0.25; if (!W.blocked(cx, cz, r, alt)) break; }
    const vn = s.vx * nx + s.vz * nz;
    if (vn < 0) {
      const e = v.P.restitution; s.vx -= (1 + e) * vn * nx; s.vz -= (1 + e) * vn * nz;
      const tx = -nz, tz = nx, vt = s.vx * tx + s.vz * tz; s.vx -= vt * 0.03 * tx; s.vz -= vt * 0.03 * tz;
      if (!best || -vn > best.sev) { best = tmpHit; best.sev = -vn; best.nx = nx; best.nz = nz; best.px = cx - nx * r; best.py = s.y + 0.6; best.pz = cz - nz * r; }
    }
  }
  return best;
}

// vitesse verticale du sol sous la voiture = pente locale × vitesse, mesurée sur ±0,4 m (pas sur une durée : à grande vitesse une fenêtre
// de temps déborderait sur une falaise ou une rampe voisines)
function groundVy(s, G, dt) {
  const sp = Math.hypot(s.vx, s.vz); if (!G || sp < 0.5) return 0;
  const d = 0.4 / sp; const k = (G(s.x + s.vx * d, s.z + s.vz * d) - G(s.x - s.vx * d, s.z - s.vz * d)) / 0.8;   // pente sur 80 cm
  return Math.abs(k) > 1.5 ? 0 : clamp(k * sp, -40, 40);   // au-delà, c'est une paroi et non une pente : pas de catapulte
}

function vertical(v, dt, c, fx, fz, rx, rz, vf) {
  const s = v.state, P = v.P, W = v.world, d = v.dims, G = W && W.groundAt ? W.groundAt : null;
  const hw = d.track * 0.95, hl = d.wheelBase / 2;
  const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
  let hFL = 0, hFR = 0, hRL = 0, hRR = 0;
  if (G) {                                           // hauteur du sol sous chaque roue (jamais sous l'eau : le jeu le gère dans groundAt)
    const gx = (lx, lz) => G(s.x + rx * lx + sn * lz, s.z + rz * lx + cs * lz);
    hFL = gx(-hw, -hl); hFR = gx(hw, -hl); hRL = gx(-hw, hl); hRR = gx(hw, hl);
  }
  const gh = (hFL + hFR + hRL + hRR) / 4, hF = (hFL + hFR) / 2, hR = (hRL + hRR) / 2, hL = (hFL + hRL) / 2, hRt = (hFR + hRR) / 2;
  v.gx = ((hF - hR) / Math.max(1, d.wheelBase)) * fx + ((hRt - hL) / Math.max(1, hw * 2)) * rx;
  v.gz = ((hF - hR) / Math.max(1, d.wheelBase)) * fz + ((hRt - hL) / Math.max(1, hw * 2)) * rz;
  s.landed = 0;
  if (!s.onGround && !s.flying) s.airTime += dt; else if (s.onGround) s.airTime = 0;
  if (s.flying) {
    const lift = (c.lift !== undefined ? c.lift : (c.jump ? 1 : 0) - (c.throttle < 0 && c.down ? 1 : 0));
    s.vy += (lift * 55 - s.vy) * Math.min(1, dt * 3); s.y = Math.max(s.y + s.vy * dt, gh + 1.5); s.onGround = false;
  } else if (s.dashing) {
    let top = gh; if (G) for (let k = 25; k <= 200; k += 25) top = Math.max(top, G(s.x + fx * k, s.z + fz * k));
    const want = Math.max(top - gh, 0) + 1.8, na = (s.y - gh) + (want - (s.y - gh)) * Math.min(1, dt * 6);
    s.vy = (gh + na - s.y) / dt; s.y = gh + na; s.onGround = false;
  } else if (s.onGround) {
    // Loi unique de décollage / adhérence (référence : common/stunts/AGENT.md). La carrosserie suit sa trajectoire balistique (vraie gravité),
    // les roues suivent le sol ; la suspension tolère un écart de `travel` m entre les deux. L'écart s'ACCUMULE d'un pas à l'autre :
    // rampe, rupture de pente et crête de colline décollent avec la même règle (plus de préréglage `crest` : il comparait en un seul pas),
    // les petites bosses sont absorbées par l'inertie de la carrosserie.
    const yBall = s.y + s.vy * dt - 0.5 * P.gravity * dt * dt, vBall = s.vy - P.gravity * dt, travel = P.travel != null ? P.travel : 0.12;
    if (c.jump && P.jumpV > 0 && !v.destroyed) { s.vy = P.jumpV; s.onGround = false; s.y += s.vy * dt; }
    else if (yBall > gh + travel) { s.onGround = false; s.y = yBall; s.vy = vBall; }                 // l'écart dépasse le débattement : en l'air
    else if (yBall > gh) { s.y = yBall; s.vy = vBall; }                                              // sol qui s'éloigne, roues toujours au contact (suspension détendue)
    else { s.y = gh; s.vy = groundVy(s, G, dt); }                                                    // le sol pousse la carrosserie : on suit le sol
  } else {
    s.vy -= P.gravity * dt; s.y += s.vy * dt;
    if (s.y <= gh) {
      const vg = groundVy(s, G, dt);
      s.landed = Math.max(0, vg - s.vy);                                                              // choc = vitesse d'arrivée RELATIVE au sol (descente douce : rien ne casse)
      s.y = gh; s.vy = vg; s.onGround = true;                                                         // on garde la vitesse le long du sol : pas de rebond parasite
    }
  }
  s.alt = s.y - gh;
  // assiette : suit le sol, ou la trajectoire en l'air
  const k = Math.min(1, dt * 12), ground = clamp(1 - s.alt / 3, 0, 1);
  const wbase = Math.max(1, d.wheelBase);
  const tp = Math.atan2(hF - hR, wbase) * ground + clamp(s.vy / Math.max(30, Math.abs(vf)), -0.6, 0.6) * (1 - ground);
  let tr = Math.atan2(hRt - hL, hw * 2) * ground + s.steer * 0.45 * (1 - ground);
  if (v.spec.bike) tr = -s.steer * 0.5 * clamp(Math.abs(vf) / 15, 0, 1) + tr * 0.3;
  else if (s.flying) tr = -s.steer * 0.5;
  s.pitch += (tp - s.pitch) * k; s.roll += (tr - s.roll) * k;
}

/** Hélicoptère : vol stationnaire, tangage selon la poussée, lacet libre. */
export function stepHeli(v, dt, c) {
  const s = v.state, P = v.P, W = v.world, dead = v.destroyed, G = W && W.groundAt;
  const thr = dead ? 0 : clamp(c.throttle || 0, -1, 1), st = dead ? 0 : clamp(c.steer || 0, -1, 1);
  const lift = dead ? -1 : (c.lift !== undefined ? c.lift : (c.nitro ? 1 : 0) - (c.handbrake ? 1 : 0));
  s.steer += (st - s.steer) * Math.min(1, dt * 5);
  s.yawVel += (-s.steer * 1.6 - s.yawVel) * Math.min(1, dt * 4); s.yaw += s.yawVel * dt;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
  let vf = s.vx * fx + s.vz * fz, vl = s.vx * rx + s.vz * rz;
  s.braking = thr < 0 && vf > 0.5; s.reversing = thr < 0 && vf < -0.5;       // feux de freinage / de recul de l'hélico aussi
  const maxV = 52 * P.kSpeed * v.perfK;
  vf += (thr > 0 ? 26 * Math.max(0, 1 - vf / maxV) : thr < 0 ? -32 : 0) * dt;
  vf -= vf * (thr === 0 ? 0.55 : 0.12) * dt; vl *= Math.exp(-2.2 * dt);
  s.vx = fx * vf + rx * vl; s.vz = fz * vf + rz * vl;
  s.targetAlt = clamp(s.targetAlt + lift * 14 * dt, 1.5, 70);
  let hit = null;
  s.x += s.vx * dt; s.z += s.vz * dt;
  if (W && W.blocked && s.alt < 12) hit = collide(v, s.alt);
  const gh = G ? G(s.x, s.z) : 0, want = gh + (dead ? 0 : s.targetAlt);
  s.vy = clamp((want - s.y) * 1.6, -12, 12); if (dead) s.vy = -10; s.y += s.vy * dt;
  if (s.y < gh + (dead ? 0 : 1)) { s.landed = dead ? Math.max(0, -s.vy) : 0; s.y = gh + (dead ? 0 : 1); }
  s.alt = s.y - gh; s.onGround = s.alt < 1.1; s.speed = vf;
  const k = Math.min(1, dt * 4);
  s.pitch += (-thr * 0.22 - clamp(vf / 200, -0.2, 0.2) - s.pitch) * k; s.roll += (-s.steer * 0.4 - s.roll) * k;
  s.rotorSpeed = (dead ? 4 : 38) * (1 - (dead && s.onGround ? 0.8 : 0)); s.rotor += dt * s.rotorSpeed;
  return hit;
}
