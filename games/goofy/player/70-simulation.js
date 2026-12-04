// Porté de legacy/src/js/70-simulation.js (v17). Voir games/goofy/AGENT.md.
import { GS } from '../engine/shared.js';
import { updateAnimals } from '../animals/52-animals.js';
import { updateBlasts, updateEnts } from '../bosses/61-entities.js';
import { updateCannon } from '../cannon/68-cannon.js';
import { updateEggs } from '../economy/69-easter-eggs.js';
import { stepFoot } from '../foot/67-foot.js';
import { puff, updateFx } from '../fx/51-particles.js';
import { keys, kk } from './30-state.js';
import { carCrash, updateDamage, updateRepair } from './42-damage.js';
import { crashHurt, updateSurvival } from './64-survival.js';
import { updateCops } from '../police/66-police.js';
import { collideTraffic, updateTraffic } from '../traffic/50-traffic.js';
import { CH, ROAD_HALF, WATER, biomeAt, clamp, dominantBiome, heightAt, roadOffset, surfaceAt } from '../world/00-core.js';
import { chunks } from '../world/22-chunks.js';
import { updateStructAnims } from '../world/24-sites.js';
// ================= simulation =================
// ================= obstacles solides : arbres, rochers, bâtiments, train =================
// Chaque obstacle est un cylindre vertical : tronc (rayon r) de 0 à cb, houppier (rayon cr) de cb à ct, au-dessus du pied h.
// Au sol on ne touche que le tronc (comme avant) ; en l'air (vol, turbo, saut) le houppier compte aussi, on peut passer au-dessus.
function collideSolids() {
  let best = null;
  const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
  const air = GS.flying || GS.P.alt > 1.5, yb = GS.P.y;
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
      const ex = GS.P.x - t.x, ez = GS.P.z - t.z, rr = rad + (GS.onFoot ? 0.5 : 1.3), d2 = ex * ex + ez * ez;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
      GS.P.x += nx * (rr - d); GS.P.z += nz * (rr - d);
      const vn_ = GS.P.vx * nx + GS.P.vz * nz;
      if (vn_ < 0) {
        GS.P.vx -= 1.25 * vn_ * nx; GS.P.vz -= 1.25 * vn_ * nz;
        if (!best || -vn_ > best.sev) best = { sev: -vn_, nx, nz, t };
      }
    }
  }
  return best;
}
GS.collideSolids = collideSolids;
// altitude (au-dessus du sol sous la voiture) qu'il faut au turbo pour passer par-dessus ce qui se trouve droit devant
function obstacleClearance(fx, fz, shh) {
  const reach = clamp(Math.hypot(GS.P.vx, GS.P.vz) * 0.6 + 30, 40, 130);
  const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
  let need = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c) continue;
    for (const t of c.solids) {
      const ax = t.x - GS.P.x, az = t.z - GS.P.z, along = ax * fx + az * fz;
      if (along < -t.cr - 3 || along > reach + t.cr) continue;
      if (Math.abs(ax * fz - az * fx) > t.cr + 2.4) continue;
      need = Math.max(need, t.h + t.ct + 1.6 - shh);
    }
  }
  return need;
}

const REV_MAX = 17;                                  // vitesse maximale en marche arrière (m/s)
GS.reversing = false;
GS.engThr = 0;
export function step(dt) {
  GS.time += dt;
  if (GS.onFoot) stepFoot(dt); else stepCar(dt);

  // annonce du biome
  GS.biomeTimer -= dt;
  if (GS.biomeTimer <= 0) {
    GS.biomeTimer = 0.5;
    biomeAt(GS.P.x, GS.P.z);
    const b = dominantBiome();
    if (b !== GS.curBiome) { GS.curBiome = b; GS.applyTheme(b); }
  }

  GS.CITY.step(dt);     // dernier appel qui touche à la position (collisions de la ville, passants, voitures)

  if (GS.osc) GS.osc.frequency.setTargetAtTime(GS.onFoot ? 40 : 48 + Math.hypot(GS.P.vx, GS.P.vz) * 2.4 + GS.engThr * 14, GS.actx.currentTime, 0.08);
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
GS.worldTick = worldTick;
function stepCar(dt) {
  const dead = GS.gameOver;                                   // voiture détruite : plus aucune commande, elle finit de glisser
  const L = keys.ArrowLeft, Rr = keys.ArrowRight;
  let thr = dead ? 0 : ((kk.z || GS.cruise || GS.dashing) ? 1 : 0);
  if (!dead && kk.s && !GS.flying && !GS.dashing) thr = -1;      // S : freine, puis recule une fois à l'arrêt (pas en vol : S descend alors)
  GS.engThr = thr;
  const st = dead ? 0 : (L ? 1 : 0) - (Rr ? 1 : 0);
  const hb = !dead && !!keys.Space && !GS.flying && !GS.dashing, wantNit = !dead && !!keys.Tab;
  GS.steerVis += (st - GS.steerVis) * Math.min(1, dt * 7);

  let fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);
  let vf = GS.P.vx * fx + GS.P.vz * fz;
  const onRoad = Math.abs(roadOffset(GS.P.x, GS.P.z)) < ROAD_HALF + 1.5;
  const inWater = surfaceAt(GS.P.x, GS.P.z) < WATER && GS.P.alt < 1;
  const airb = GS.flying || GS.dashing || GS.P.alt > 1;

  const sf = clamp(vf / 6, -1, 1);
  const drift = hb && vf > 8;
  GS.P.yaw += GS.steerVis * 2.1 * sf / (1 + Math.abs(vf) / (GS.dashing ? 160 : 38)) * (drift ? 2.2 : 1) * dt;

  fx = -Math.sin(GS.P.yaw); fz = -Math.cos(GS.P.yaw);
  const rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
  vf = GS.P.vx * fx + GS.P.vz * fz;
  let vl = GS.P.vx * rx + GS.P.vz * rz;

  if (GS.levOn || GS.cheat.nitro) { GS.P.nit = 100; GS.P.nitLock = false; }
  if (GS.P.nitLock && GS.P.nit >= 25) GS.P.nitLock = false;
  const nit = wantNit && !GS.P.nitLock && GS.P.nit > 0 && !inWater && thr >= 0;
  if (nit && thr === 0) thr = 1;
  if (nit) { GS.P.nit = Math.max(0, GS.P.nit - 26 * dt); if (GS.P.nit <= 0) GS.P.nitLock = true; }
  else GS.P.nit = Math.min(100, GS.P.nit + (wantNit ? 5 : 14) * dt);
  GS.nitOn = nit;
  let maxV = (onRoad ? 72 : 46) * (nit ? 1.5 : 1) * (GS.levOn ? 1.2 : 1) * (GS.engineOn ? 1.12 : 1);
  if (GS.flying) maxV = nit ? 260 : 120;
  if (GS.dashing) maxV = 190;
  if (inWater) maxV = 14;
  if (GS.cheat.vmax && !inWater) maxV = GS.cheat.vmax / 3.6;            // triche : vitesse maximale choisie (cheats.html)
  const accel0 = GS.flying ? (nit ? 90 : 50) : GS.dashing ? 160 : (nit ? 85 : 38) * (GS.engineOn ? 1.25 : 1);

  const accel = GS.cheat.vmax && !inWater ? accel0 * Math.max(1, maxV / 60) : accel0;     // et on y arrive vite

  GS.braking = thr < 0 && vf > 0.5;
  GS.reversing = thr < 0 && vf < -0.5;
  if (thr > 0) vf += accel * Math.max(0, 1 - vf / maxV) * dt;
  else if (thr < 0) {
    if (vf > 0.5) vf -= 50 * dt;
    else vf = Math.max(-REV_MAX, vf - 24 * Math.max(0.15, 1 + vf / REV_MAX) * dt);   // marche arrière : ~60 km/h au plus
  }
  vf -= vf * (inWater ? 1.2 : (airb ? 0.03 : (onRoad ? 0.04 : 0.35))) * dt;
  if (thr === 0) { const roll = (airb ? 0.3 : (onRoad ? 1.2 : 4)) * dt; vf = Math.abs(vf) < roll ? 0 : vf - Math.sign(vf) * roll; }
  if (hb) vf -= Math.sign(vf) * Math.min(Math.abs(vf), (drift ? 5 : 18) * dt);
  vl *= Math.exp(-(hb ? 0.8 : (airb ? 1.5 : (inWater ? 1.5 : (onRoad ? 7.5 : 3.5)))) * dt);

  GS.P.vx = fx * vf + rx * vl; GS.P.vz = fz * vf + rz * vl;

  const gx = (heightAt(GS.P.x + 1.5, GS.P.z) - heightAt(GS.P.x - 1.5, GS.P.z)) / 3;
  const gz = (heightAt(GS.P.x, GS.P.z + 1.5) - heightAt(GS.P.x, GS.P.z - 1.5)) / 3;
  const gk = airb ? 0 : 4.4; GS.P.vx -= gx * gk * dt; GS.P.vz -= gz * gk * dt;

  const ox = GS.P.x, oz = GS.P.z;
  GS.P.px = GS.P.x; GS.P.pz = GS.P.z;
  // On avance par pas de 2 m au plus : même à grande vitesse (vol, nitro), rien n'est traversé (arbres, rochers, bâtiments, train).
  let hit = null, tLeft = dt;
  for (let g = 0; g < 12 && tLeft > 1e-5; g++) {
    const sp = Math.hypot(GS.P.vx, GS.P.vz), sub = sp > 1 ? Math.min(tLeft, 2 / sp) : tLeft;
    GS.P.x += GS.P.vx * sub; GS.P.z += GS.P.vz * sub; tLeft -= sub;
    const hq = collideSolids();
    if (hq && (!hit || hq.sev > hit.sev)) hit = hq;
  }
  if (hit && hit.sev > 2.5) { carCrash(hit); crashHurt(hit.sev); }

  // altitude : turbo (G) = rase le sol et saute les montagnes, vol libre (F), sinon gravité
  const shh = surfaceAt(GS.P.x, GS.P.z);
  if (GS.dashing) {
    let top = shh;
    for (let d = 25; d <= 200; d += 25) top = Math.max(top, surfaceAt(GS.P.x + fx * d, GS.P.z + fz * d));
    const want = Math.max(Math.max(top - shh, 0) + 1.8, obstacleClearance(fx, fz, shh));   // le turbo passe par-dessus les arbres et les bâtiments
    const na = GS.P.alt + (want - GS.P.alt) * Math.min(1, dt * 6);
    GS.P.vy = (na - GS.P.alt) / dt; GS.P.alt = na;
  } else if (GS.flying) {
    GS.P.vy += (((keys.Space ? 1 : 0) - (kk.s ? 1 : 0)) * 55 - GS.P.vy) * Math.min(1, dt * 3);
    GS.P.ay = Math.min(Math.max(GS.P.ay + GS.P.vy * dt, shh + 1.5), 1000);
    GS.P.alt = GS.P.ay - shh;
  } else {
    GS.P.vy -= 32 * dt; GS.P.alt += GS.P.vy * dt;
    if (GS.P.alt <= 0) { GS.P.alt = 0; GS.P.vy = 0; }
  }

  updateDamage(dt);
  updateRepair(dt);
  worldTick(dt);
  if (GS.P.alt < 2.5 && !dead) collideTraffic();

  GS.traveled += Math.hypot(GS.P.x - ox, GS.P.z - oz);

  // la voiture épouse le terrain : hauteur sous chaque roue (jamais sous l'eau)
  const bx_ = Math.sin(GS.P.yaw), bz_ = Math.cos(GS.P.yaw);
  const wh = (lx, lz) => Math.max(surfaceAt(GS.P.x + rx * lx + bx_ * lz, GS.P.z + rz * lx + bz_ * lz), WATER);
  const hFL = wh(-0.95, -1.4), hFR = wh(0.95, -1.4), hRL = wh(-0.95, 1.4), hRR = wh(0.95, 1.4);
  GS.P.y = (hFL + hFR + hRL + hRR) / 4 + GS.P.alt;
  const gg = clamp(1 - GS.P.alt / 3, 0, 1), spd2 = Math.hypot(GS.P.vx, GS.P.vz);
  GS.pitchV = Math.atan2((hFL + hFR) / 2 - (hRL + hRR) / 2, 2.8) * gg + clamp(GS.P.vy / Math.max(30, spd2), -0.6, 0.6) * (1 - gg);
  GS.rollV = Math.atan2((hFR + hRR) / 2 - (hFL + hRL) / 2, 1.9) * gg + GS.steerVis * 0.45 * (1 - gg);
  const slip = Math.abs(GS.P.vx * rx + GS.P.vz * rz);
  if (GS.P.alt < 0.6 && slip > 3.5 && vf > 10) {
    const sgn = Math.random() < 0.5 ? -0.95 : 0.95;
    puff(GS.P.x + bx_ * 1.5 + rx * sgn, GS.P.y + 0.3, GS.P.z + bz_ * 1.5 + rz * sgn);
  }

  GS.wheelAng -= vf * dt / 0.36;
}
