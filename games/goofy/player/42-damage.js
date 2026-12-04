// Porté de legacy/src/js/42-damage.js (v17). Voir games/goofy/AGENT.md.
import { GS } from '../engine/shared.js';
import { crunch, wrench } from '../audio/41-audio.js';
import { showHint } from './30-state.js';
import { DENT_N, dentB } from '../tools/31-tools.js';
import { updateHoodFire } from '../fx/hood-fire.js';
import { CH, clamp } from '../world/00-core.js';
import { chunks } from '../world/22-chunks.js';
// ================= dégâts de carrosserie =================
// DÉFORMATION DÉSACTIVÉE (demande de Noé : celle de la v17 était laide) : la carrosserie ne se froisse plus du tout.
// Restent les étincelles, les éclats et le choc ressenti. En attendant common/vehicles (mission 4), `dents` reste toujours vide :
// le shader de déformation de tools/31-tools.js ne reçoit que des profondeurs nulles.
export const dents = [];
let lastCrash = -9;
export function resetDamage() { for (let i = 0; i < DENT_N; i++) dentB[i].set(0, 0, 0, 0); }
resetDamage();

// hit = { sev : vitesse d'impact (m/s), nx, nz : normale de l'obstacle vers la voiture, t : obstacle }
export function carCrash(hit) {
  if (GS.time - lastCrash < 0.12) return;
  lastCrash = GS.time;
  const sev = hit.sev;
  const wx = -hit.nx, wz = -hit.nz;                     // direction de l'obstacle (la tôle ne se déforme plus : voir en-tête)

  // étincelles, éclats (feuilles ou terre selon l'obstacle), fumée
  const px = GS.P.x + wx * 1.15, py = GS.P.y + 0.75, pz = GS.P.z + wz * 1.15;
  const tree = hit.t && hit.t.cb > 0.5, nS = Math.min(26, 4 + Math.floor(sev * 0.8));
  for (let i = 0; i < nS; i++) {
    const sp = 2 + Math.random() * 7, a = Math.random() * 6.283;
    GS.pt(GS.fire, px, py, pz, hit.nx * sp + Math.cos(a) * 3, 1 + Math.random() * 5, hit.nz * sp + Math.sin(a) * 3, 0.05 + Math.random() * 0.07, 0.3 + Math.random() * 0.35, 1, 0.78 + Math.random() * 0.2, 0.3);
  }
  if (tree) for (let i = 0; i < Math.min(14, 3 + Math.floor(sev * 0.5)); i++) {
    const sp = 1 + Math.random() * 5, a = Math.random() * 6.283, g = Math.random() < 0.7;
    GS.pt(GS.fire, px, py + 1 + Math.random() * 2, pz, hit.nx * sp + Math.cos(a) * 2, 2 + Math.random() * 4, hit.nz * sp + Math.sin(a) * 2, 0.1 + Math.random() * 0.12, 0.9 + Math.random() * 0.6, g ? 0.2 : 0.42, g ? 0.5 : 0.3, g ? 0.12 : 0.18);
  }
  if (sev > 9) for (let i = 0; i < 3; i++) GS.pt(GS.fire, px, py, pz, hit.nx * 2, 1 + Math.random() * 2, hit.nz * 2, 0.12, 0.25, 1, 0.55, 0.15);
  crunch(sev);
}

// ---- atelier : sous l'auvent d'une station-service, la tôle se redresse (voiture presque à l'arrêt) et le nitro se recharge ----
let repairT = 0;
let repairNote = false;
function inRepairZone() {
  const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = chunks.get((pcx + dx) + ',' + (pcz + dz));
    if (!c || !c.svc) continue;
    for (const s of c.svc) {
      if (s.type !== 'repair') continue;
      const ex = GS.P.x - s.x, ez = GS.P.z - s.z;
      if (ex * ex + ez * ez < s.r * s.r && GS.P.y - s.y < 6) return true;
    }
  }
  return false;
}
let stFrac = 0;
let stPaid = 0;
let stBroke = false;                       // réparation payante sous l'auvent : points de vie en cours, dollars versés, plus d'argent
export function updateRepair(dt) {
  if (GS.onFoot) { repairT = 0; repairNote = false; stFrac = stPaid = 0; stBroke = false; return; }
  const slow = Math.hypot(GS.P.vx, GS.P.vz) < 9 && !GS.flying && !GS.dashing && GS.P.alt < 1;
  if (!slow || !inRepairZone()) { repairT = 0; repairNote = false; stFrac = stPaid = 0; stBroke = false; return; }
  repairT += dt;
  if (GS.P.nit < 100) GS.P.nit = Math.min(100, GS.P.nit + 40 * dt);
  if (repairT < 0.8) return;
  // tôle : les points de vie reviennent à 12 PV/s, facturés REPAIR_STATION $ chacun (deux fois moins cher que la boutique, mais il faut aller à la station)
  if (!GS.gameOver && GS.carHp < GS.maxCarHp()) {
    stFrac += dt * 12;
    const pts = Math.floor(stFrac);
    if (pts > 0) {
      stFrac -= pts;
      const can = Math.min(pts, Math.ceil(GS.maxCarHp() - GS.carHp), Math.floor(GS.money / GS.REPAIR_STATION));
      if (can <= 0) { if (!stBroke) { stBroke = true; showHint('Station-service · il te manque ' + GS.fmtMoney(GS.REPAIR_STATION - GS.money) + ' $ pour continuer la réparation', 3400); } }
      else {
        GS.carHp = Math.min(GS.maxCarHp(), GS.carHp + can); GS.money -= can * GS.REPAIR_STATION; stPaid += can * GS.REPAIR_STATION; GS.setMoney(); GS.shopDirty = true; GS.saveSoon();
        if (Math.random() < 0.5) wrench();
        if (GS.carHp >= GS.maxCarHp()) { showHint('Station-service · voiture réparée · −' + GS.fmtMoney(stPaid) + ' $', 3400); stPaid = 0; }
      }
    }
  }
  if (GS.carHp < GS.maxCarHp() && !GS.gameOver && !stBroke) {          // réparation en cours : étincelles de soudure
    if (Math.random() < dt * 9) {                       // étincelles de soudure, pas de ton rouge : ça répare
      const a = Math.random() * 6.283, r = 0.9 + Math.random() * 0.8;
      GS.pt(GS.fire, GS.P.x + Math.cos(a) * r, GS.P.y + 0.7 + Math.random() * 0.5, GS.P.z + Math.sin(a) * r, Math.cos(a) * 1.5, 1.5 + Math.random() * 2, Math.sin(a) * 1.5, 0.05 + Math.random() * 0.05, 0.3 + Math.random() * 0.3, 0.75, 0.9, 1);
    }
    if (repairT - dt < 0.8 + 1e-6 || Math.random() < dt * 2.5) wrench();
    repairNote = true;
  } else if (repairNote) { repairNote = false; showHint('Station-service · carrosserie remise à neuf, nitro rechargé', 3200); }
}

// Les flammes de capot sont un objet fixé à la voiture (fx/hood-fire.js) : elles suivent le capot exactement.
// `GS.hoodFireLevel` (0..1) est posé par la survie (player/64-survival.js) ; ici on ne fait qu'animer.
export function updateDamage(dt) { updateHoodFire(dt, GS.hoodFireLevel || 0, GS.camMode === 0 && !GS.onFoot); }
