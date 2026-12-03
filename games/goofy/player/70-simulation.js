// ================= simulation =================
// ================= obstacles solides : arbres, rochers, bâtiments, train =================
// Chaque obstacle est un cylindre vertical : tronc (rayon r) de 0 à cb, houppier (rayon cr) de cb à ct, au-dessus du pied h.
// Au sol on ne touche que le tronc (comme avant) ; en l'air (vol, turbo, saut) le houppier compte aussi, on peut passer au-dessus.
function collideSolids() {
  let best = null;
  const pcx = Math.floor(P.x / CH), pcz = Math.floor(P.z / CH);
  const air = flying || P.alt > 1.5, yb = P.y;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c) continue;
    for (const t of c.solids) {
      let rad = t.r;
      if (t.air && !air) continue;               // parties hautes (réservoir d'un château d'eau, panneau) : on passe dessous au sol
      if (air) {
        const rel = yb - t.h;
        if (rel > t.ct) continue;
        if (rel + 1.3 > t.cb && t.cr > rad) rad = t.cr;
      }
      const ex = P.x - t.x, ez = P.z - t.z, rr = rad + (onFoot ? 0.5 : 1.3), d2 = ex * ex + ez * ez;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
      P.x += nx * (rr - d); P.z += nz * (rr - d);
      const vn_ = P.vx * nx + P.vz * nz;
      if (vn_ < 0) {
        P.vx -= 1.25 * vn_ * nx; P.vz -= 1.25 * vn_ * nz;
        if (!best || -vn_ > best.sev) best = { sev: -vn_, nx, nz, t };
      }
    }
  }
  return best;
}
// altitude (au-dessus du sol sous la voiture) qu'il faut au turbo pour passer par-dessus ce qui se trouve droit devant
function obstacleClearance(fx, fz, shh) {
  const reach = clamp(Math.hypot(P.vx, P.vz) * 0.6 + 30, 40, 130);
  const pcx = Math.floor(P.x / CH), pcz = Math.floor(P.z / CH);
  let need = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c) continue;
    for (const t of c.solids) {
      const ax = t.x - P.x, az = t.z - P.z, along = ax * fx + az * fz;
      if (along < -t.cr - 3 || along > reach + t.cr) continue;
      if (Math.abs(ax * fz - az * fx) > t.cr + 2.4) continue;
      need = Math.max(need, t.h + t.ct + 1.6 - shh);
    }
  }
  return need;
}

const REV_MAX = 17;                                  // vitesse maximale en marche arrière (m/s)
let reversing = false, engThr = 0;
function step(dt) {
  time += dt;
  if (onFoot) stepFoot(dt); else stepCar(dt);

  // annonce du biome
  biomeTimer -= dt;
  if (biomeTimer <= 0) {
    biomeTimer = 0.5;
    biomeAt(P.x, P.z);
    const b = dominantBiome();
    if (b !== curBiome) { curBiome = b; applyTheme(b); }
  }

  CITY.step(dt);     // dernier appel qui touche à la position (collisions de la ville, passants, voitures)

  if (osc) osc.frequency.setTargetAtTime(onFoot ? 40 : 48 + Math.hypot(P.vx, P.vz) * 2.4 + engThr * 14, actx.currentTime, 0.08);
}
// tout ce qui vit autour du joueur, qu'il soit en voiture ou à pied
function worldTick(dt) {
  updateTraffic(dt);
  updateStructAnims(dt);
  updateAnimals(dt);
  updateEnts(dt);
  updateBlasts(dt);
  updateFx(dt);
  updateCops(dt);
  updateCannon(dt);
  updateEggs(dt);
  updateSurvival(dt);
}
function stepCar(dt) {
  const dead = gameOver;                                   // voiture détruite : plus aucune commande, elle finit de glisser
  const L = keys.ArrowLeft, Rr = keys.ArrowRight;
  let thr = dead ? 0 : ((kk.z || cruise || dashing) ? 1 : 0);
  if (!dead && kk.s && !flying && !dashing) thr = -1;      // S : freine, puis recule une fois à l'arrêt (pas en vol : S descend alors)
  engThr = thr;
  const st = dead ? 0 : (L ? 1 : 0) - (Rr ? 1 : 0);
  const hb = !dead && !!keys.Space && !flying && !dashing, wantNit = !dead && !!keys.Tab;
  steerVis += (st - steerVis) * Math.min(1, dt * 7);

  let fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  let vf = P.vx * fx + P.vz * fz;
  const onRoad = Math.abs(roadOffset(P.x, P.z)) < ROAD_HALF + 1.5;
  const inWater = surfaceAt(P.x, P.z) < WATER && P.alt < 1;
  const airb = flying || dashing || P.alt > 1;

  const sf = clamp(vf / 6, -1, 1);
  const drift = hb && vf > 8;
  P.yaw += steerVis * 2.1 * sf / (1 + Math.abs(vf) / (dashing ? 160 : 38)) * (drift ? 2.2 : 1) * dt;

  fx = -Math.sin(P.yaw); fz = -Math.cos(P.yaw);
  const rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  vf = P.vx * fx + P.vz * fz;
  let vl = P.vx * rx + P.vz * rz;

  if (levOn) { P.nit = 100; P.nitLock = false; }
  if (P.nitLock && P.nit >= 25) P.nitLock = false;
  const nit = wantNit && !P.nitLock && P.nit > 0 && !inWater && thr >= 0;
  if (nit && thr === 0) thr = 1;
  if (nit) { P.nit = Math.max(0, P.nit - 26 * dt); if (P.nit <= 0) P.nitLock = true; }
  else P.nit = Math.min(100, P.nit + (wantNit ? 5 : 14) * dt);
  nitOn = nit;
  let maxV = (onRoad ? 72 : 46) * (nit ? 1.5 : 1) * (levOn ? 1.2 : 1) * (engineOn ? 1.12 : 1);
  if (flying) maxV = nit ? 260 : 120;
  if (dashing) maxV = 190;
  if (inWater) maxV = 14;
  const accel = flying ? (nit ? 90 : 50) : dashing ? 160 : (nit ? 85 : 38) * (engineOn ? 1.25 : 1);

  braking = thr < 0 && vf > 0.5;
  reversing = thr < 0 && vf < -0.5;
  if (thr > 0) vf += accel * Math.max(0, 1 - vf / maxV) * dt;
  else if (thr < 0) {
    if (vf > 0.5) vf -= 50 * dt;
    else vf = Math.max(-REV_MAX, vf - 24 * Math.max(0.15, 1 + vf / REV_MAX) * dt);   // marche arrière : ~60 km/h au plus
  }
  vf -= vf * (inWater ? 1.2 : (airb ? 0.03 : (onRoad ? 0.04 : 0.35))) * dt;
  if (thr === 0) { const roll = (airb ? 0.3 : (onRoad ? 1.2 : 4)) * dt; vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll; }
  if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (drift ? 5 : 18) * dt);
  vl *= Math.exp(-(hb ? 0.8 : (airb ? 1.5 : (inWater ? 1.5 : (onRoad ? 7.5 : 3.5)))) * dt);

  P.vx = fx * vf + rx * vl; P.vz = fz * vf + rz * vl;

  const gx = (heightAt(P.x + 1.5, P.z) - heightAt(P.x - 1.5, P.z)) / 3;
  const gz = (heightAt(P.x, P.z + 1.5) - heightAt(P.x, P.z - 1.5)) / 3;
  const gk = airb ? 0 : 4.4; P.vx -= gx * gk * dt; P.vz -= gz * gk * dt;

  const ox = P.x, oz = P.z;
  P.px = P.x; P.pz = P.z;
  // On avance par pas de 2 m au plus : même à grande vitesse (vol, nitro), rien n'est traversé (arbres, rochers, bâtiments, train).
  let hit = null, tLeft = dt;
  for (let g = 0; g < 12 && tLeft > 1e-5; g++) {
    const sp = Math.hypot(P.vx, P.vz), sub = sp > 1 ? Math.min(tLeft, 2 / sp) : tLeft;
    P.x += P.vx * sub; P.z += P.vz * sub; tLeft -= sub;
    const hq = collideSolids();
    if (hq && (!hit || hq.sev > hit.sev)) hit = hq;
  }
  if (hit && hit.sev > 2.5) { carCrash(hit); crashHurt(hit.sev); }

  // altitude : turbo (G) = rase le sol et saute les montagnes, vol libre (F), sinon gravité
  const shh = surfaceAt(P.x, P.z);
  if (dashing) {
    let top = shh;
    for (let d = 25; d <= 200; d += 25) top = Math.max(top, surfaceAt(P.x + fx * d, P.z + fz * d));
    const want = Math.max(Math.max(top - shh, 0) + 1.8, obstacleClearance(fx, fz, shh));   // le turbo passe par-dessus les arbres et les bâtiments
    const na = P.alt + (want - P.alt) * Math.min(1, dt * 6);
    P.vy = (na - P.alt) / dt; P.alt = na;
  } else if (flying) {
    P.vy += (((keys.Space ? 1 : 0) - (kk.s ? 1 : 0)) * 55 - P.vy) * Math.min(1, dt * 3);
    P.ay = Math.min(Math.max(P.ay + P.vy * dt, shh + 1.5), 1000);
    P.alt = P.ay - shh;
  } else {
    P.vy -= 32 * dt; P.alt += P.vy * dt;
    if (P.alt <= 0) { P.alt = 0; P.vy = 0; }
  }

  updateDamage(dt);
  updateRepair(dt);
  worldTick(dt);
  if (P.alt < 2.5 && !dead) collideTraffic();

  traveled += Math.hypot(P.x - ox, P.z - oz);

  // la voiture épouse le terrain : hauteur sous chaque roue (jamais sous l'eau)
  const bx_ = Math.sin(P.yaw), bz_ = Math.cos(P.yaw);
  const wh = (lx, lz) => Math.max(surfaceAt(P.x + rx * lx + bx_ * lz, P.z + rz * lx + bz_ * lz), WATER);
  const hFL = wh(-0.95, -1.4), hFR = wh(0.95, -1.4), hRL = wh(-0.95, 1.4), hRR = wh(0.95, 1.4);
  P.y = (hFL + hFR + hRL + hRR) / 4 + P.alt;
  const gg = clamp(1 - P.alt / 3, 0, 1), spd2 = Math.hypot(P.vx, P.vz);
  pitchV = Math.atan2((hFL + hFR) / 2 - (hRL + hRR) / 2, 2.8) * gg + clamp(P.vy / Math.max(30, spd2), -0.6, 0.6) * (1 - gg);
  rollV = Math.atan2((hFR + hRR) / 2 - (hFL + hRL) / 2, 1.9) * gg + steerVis * 0.45 * (1 - gg);
  const slip = Math.abs(P.vx * rx + P.vz * rz);
  if (P.alt < 0.6 && slip > 3.5 && vf > 10) {
    const sgn = Math.random() < 0.5 ? -0.95 : 0.95;
    puff(P.x + bx_ * 1.5 + rx * sgn, P.y + 0.3, P.z + bz_ * 1.5 + rz * sgn);
  }

  wheelAng -= vf * dt / 0.36;
}
