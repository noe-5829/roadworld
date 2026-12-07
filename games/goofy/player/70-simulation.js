// Porté de legacy/src/js/70-simulation.js (v17). Voir games/goofy/AGENT.md.
import { GS } from '../engine/shared.js';
import { updateAnimals } from '../animals/52-animals.js';
import { updateBlasts, updateEnts } from '../bosses/61-entities.js';
import { updateCannon } from '../cannon/68-cannon.js';
import { updateEggs } from '../economy/69-easter-eggs.js';
import { stepFoot } from '../foot/67-foot.js';
import { puff, updateFx } from '../fx/51-particles.js';
import { keys, kk } from './30-state.js';
import { updateRepair } from './42-damage.js';
import { driveStep, fx } from './vehicle.js';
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

GS.obstacleClearance = obstacleClearance;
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
  fx.update(dt);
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
  const ox = GS.P.x, oz = GS.P.z;
  driveStep(dt);                         // conduite, vol, turbo, nitro, collisions avec le décor : common/vehicles (physique « goofy »)
  updateRepair(dt);
  worldTick(dt);
  if (GS.P.alt < 2.5 && !GS.gameOver) collideTraffic();
  GS.traveled += Math.hypot(GS.P.x - ox, GS.P.z - oz);
}
