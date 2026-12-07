// Porté de legacy/src/js/42-damage.js (v17), puis branché sur common/vehicles (mission 4).
import { GS } from '../engine/shared.js';
import { wrench } from '../audio/41-audio.js';
import { showHint } from './30-state.js';
import { CH, clamp } from '../world/00-core.js';
import { chunks } from '../world/22-chunks.js';
import { fx, resetVehicle, veh } from './vehicle.js';

// ================= dégâts de carrosserie =================
// Le module fait tout : creux nets, pièces qui partent, étincelles, débris, flammes de capot, épave. Ici : seulement le pont avec le jeu.
// un choc compté par le jeu (ville, véhicules, police, boss) : hit = { sev : vitesse d'impact (m/s), nx, nz : normale de l'obstacle vers la voiture }
export function carCrash(hit) {
  const s = veh.state;
  GS.inLegacyCrash = true;                               // (la liaison « vehicle:crash » de player/64-survival.js ignore ce choc : le jeu le compte déjà)
  veh.damage({ point: { x: s.x - hit.nx * 1.1, y: s.y + 0.6, z: s.z - hit.nz * 1.1 }, normal: { x: hit.nx, y: 0, z: hit.nz }, impulse: hit.sev });
  GS.inLegacyCrash = false;
  if (hit.t && hit.t.cb > 0.5 && hit.sev > 4) fx.debris({ x: s.x - hit.nx * 1.1, y: s.y + 1.2, z: s.z - hit.nz * 1.1 }, [0x2f7a2c, 0x4a9a3a, 0x6b4a2a], Math.min(14, 3 + Math.floor(hit.sev * 0.5)), { style: 'shards', speed: 5 });
}
export const dents = [];
export function resetDamage() { resetVehicle(); }
export function updateDamage() {}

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
      fx.sparks({ x: GS.P.x + Math.cos(a) * r, y: GS.P.y + 0.7 + Math.random() * 0.5, z: GS.P.z + Math.sin(a) * r }, null, 3);
    }
    if (repairT - dt < 0.8 + 1e-6 || Math.random() < dt * 2.5) wrench();
    repairNote = true;
  } else if (repairNote) { repairNote = false; showHint('Station-service · carrosserie remise à neuf, nitro rechargé', 3200); }
}

