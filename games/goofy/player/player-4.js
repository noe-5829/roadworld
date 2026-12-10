// Groupe de modules (70-simulation.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { updateAnimals } from '../animals/animals.js';
import { updateBlasts, updateEnts } from '../bosses/bosses.js';
import { updateCannon } from '../cannon/cannon.js';
import { updateEggs } from '../economy/economy-1.js';
import { stepFoot } from '../foot/foot.js';
import { puff, updateFx } from '../fx/fx.js';
import { driveStep, fx, keys, kk } from './player-1.js';
import { updateRepair } from './player-2.js';
import { crashHurt, updateSurvival } from './player-3.js';
import { updateCops } from '../police/police.js';
import { collideTraffic, updateTraffic } from '../traffic/traffic.js';
import { CH, ROAD_HALF, WATER, biomeAt, clamp, dominantBiome, heightAt, roadOffset, surfaceAt } from '../world/world.js';

// ======== player/70-simulation.js ========
// ================= simulation =================
// ================= obstacles solides : arbres, rochers, bâtiments, train =================
// Chaque obstacle est un cylindre vertical : tronc (rayon r) de 0 à cb, houppier (rayon cr) de cb à ct, au-dessus du pied h.
// Au sol on ne touche que le tronc (comme avant) ; en l'air (vol, turbo, saut) le houppier compte aussi, on peut passer au-dessus.
function collideSolids() {
  const p = host.world.push(GS.P.x, GS.P.z, GS.P.y, 1.3);
  return p.hit ? { nx: p.nx, nz: p.nz, sev: 0 } : null;
}
GS.collideSolids = collideSolids;
// altitude (au-dessus du sol sous la voiture) qu'il faut au turbo pour passer par-dessus ce qui se trouve droit devant
function obstacleClearance(fx, fz, shh) {
  // regarde devant : un obstacle (arbre, rocher, bâtiment) sur la route → il faut monter de 20 m ; un toit → juste au-dessus
  const reach = clamp(Math.hypot(GS.P.vx, GS.P.vz) * 0.6 + 30, 40, 130);
  let need = 0;
  for (let d = 8; d <= reach; d += 10) {
    const x = GS.P.x + fx * d, z = GS.P.z + fz * d;
    if (host.world.push(x, z, shh + 1, 2.6).hit) need = Math.max(need, 20);
    need = Math.max(need, host.world.groundAt(x, z, shh + 400) - shh + 3);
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
