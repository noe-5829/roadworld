// Groupe de modules (64-survival.js) : moins de requêtes au chargement. Voir AGENT.md.
import { placeHoodFire, updateHoodFire } from '../fx/hood-fire.js';
import { GS, host } from '../engine/shared.js';
import { crunch, wrench } from '../audio/audio.js';
import { shopMsg } from '../economy/economy-2.js';
import { bleed, smoke } from '../fx/fx.js';
import { $, applyCamMode, paintCar as paintVeh, save, showHint, veh } from './player-1.js';
import { resetDamage } from './player-2.js';
import { xform } from '../tools/tools.js';
import { ROAD_SP, WATER, surfaceAt } from '../world/world-1.js';
import { roadWd, roadX } from '../world/world-4.js';

// ======== player/64-survival.js ========
// ================= survie : points de vie, explosion de la voiture, mort, réparations payantes =================
// Seuls la police, les tirs et les gros chocs contre le décor font mal. Casser des voitures, des passants ou des bêtes ne coûte rien à la voiture.
const HP_BASE = 100;
const HP_ARMOR = 50;
const FOOT_HP = 100;
const REPAIR_SHOP = 10;
GS.REPAIR_SHOP = REPAIR_SHOP;
const REPAIR_STATION = 5;
GS.REPAIR_STATION = REPAIR_STATION;      // dollars par point de vie : sur place (instantané) ou sous l'auvent d'une station-service
const CRASH_MIN = 18;
const CRASH_K = 0.7;             // un choc contre le décor n'abîme qu'au-delà de 18 m/s (65 km/h) ; 0,7 PV par m/s en plus
GS.footHp = FOOT_HP;
GS.armorOn = !!save.armor;
GS.engineOn = !!save.engine;
GS.deathT = 0;
let deathKind = '';
GS.hurtFlash = 0;
let hurtAt = -9;
GS.shopDirty = true;
GS.carBurnt = false;
// points de vie : le modèle (fiche « vie » de 1 à 5), le blindage et les étapes d'amélioration (touche U) comptent
const maxCarHp = () => Math.round(46 + 18 * (GS.carLife || 3) + (GS.armorOn ? HP_ARMOR : 0) + 15 * (GS.carStep || 0));
GS.maxCarHp = maxCarHp;
GS.carHp = maxCarHp();
const godMode = () => GS.levOn || GS.cheat.god;                     // Bolide X : indestructible

let overUi = null;                                  // écran de fin de l'interface commune (ctx.ui.gameOver)
export const hurtEl = $('hurt');
let camBeforeDeath = 1;
// la peinture : rouge, or (Bolide X) ou noircie (épave) ; l'aile de vol a son propre matériau
export function paintCar() { paintVeh(); }

// ---- dégâts ----
export function hurtPlayer(n, kind) {
  if (GS.gameOver || n <= 0 || godMode()) return false;
  hurtAt = GS.time; GS.shopDirty = true;
  GS.hurtFlash = Math.min(1, GS.hurtFlash + Math.min(0.75, n / 36));
  if (GS.onFoot) { GS.footHp = Math.max(0, GS.footHp - n); if (GS.footHp <= 0) killPlayer(kind); }
  else { GS.carHp = Math.max(0, GS.carHp - n); if (GS.carHp <= 0) killPlayer(kind); }
  return true;
}
export function crashHurt(sev) { if (!GS.flying && !GS.dashing && !GS.onFoot && sev > CRASH_MIN) hurtPlayer((sev - CRASH_MIN) * CRASH_K, 'crash'); }
export const hpFrac = () => GS.onFoot ? GS.footHp / FOOT_HP : GS.carHp / maxCarHp();

// ---- mort : la voiture explose (ou le piéton s'effondre), l'écran « Voiture détruite » attend Entrée ----
const DEATH_TXT = { monster: ['Dévorée par un monstre', 'Dévoré par un monstre'], ram: ['Percutée par la police', 'Renversé par la police'], shot: ['Criblée de balles', 'Abattu par la police'], crash: ['Écrasée contre le décor', 'Écrasé'], run: ['Écrasée par un véhicule', 'Renversé'], fire: ['Brûlée', 'Brûlé'] };   // [voiture, à pied]
export function killPlayer(kind) {
  if (GS.gameOver) return;
  GS.gameOver = true; GS.deathT = 0; deathKind = kind; GS.shopDirty = true;
  host.ctx.noPause = true;                            // Échap ne doit pas ouvrir la pause par-dessus l'écran de fin
  window.dispatchEvent(new Event('goofy:mort'));       // ferme les panneaux ouverts : l'écran de fin reste seul devant
  if (GS.onFoot) {
    bleed(GS.P.x, GS.P.y + 0.9, GS.P.z, 0.45, GS.P.vx, GS.P.vz);
    GS.footFall();
  } else {
    GS.carBurnt = true; paintCar();
    if (GS.camMode === 0) { camBeforeDeath = 0; GS.camMode = 1; applyCamMode(); }       // pas de vue intérieure dans une épave
    GS.createExplosion(GS.P.x, GS.P.y, GS.P.z, 2.6, false);
    GS.createExplosion(GS.P.x - 1.2, GS.P.y + 0.3, GS.P.z + 1.0, 1.3, true);
    for (let i = 0; i < 9; i++) { const p = GS.pt(smoke, GS.P.x + (Math.random() - 0.5) * 2, GS.P.y + 1 + Math.random(), GS.P.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9 + Math.random() * 0.8, 3 + Math.random() * 2, 0.12, 0.12, 0.12); p.gr = 1.6; }
    GS.P.vx *= 0.2; GS.P.vz *= 0.2; GS.nitK = 0; GS.nitOn = false;
    crunch(40);
  }
  if (overUi) overUi.close();
  fee = deathFee(); GS.money -= fee; GS.setMoney();       // débité tout de suite : recharger sur cet écran ne l'évite plus
  overUi = host.ctx.ui.gameOver({
    title: GS.onFoot ? 'Tu es mort' : 'Voiture détruite',
    rows: [{ label: (DEATH_TXT[kind] || ['', ''])[GS.onFoot ? 1 : 0] || 'Oups', value: '' }, { label: GS.onFoot ? 'Frais d’hôpital' : 'Remorquage', value: GS.fmtMoney(fee) + ' $' }],
    actions: [{ label: 'Repartir (Entrée)', kind: 'primary', onPress: () => GS.respawn() }],
  });
}
let fee = 0;                                                  // frais de la mort en cours (déjà débités)
// Remorquage / hôpital : proportionnel à l'argent possédé, au coût de la réparation et au niveau d'amélioration de la voiture. Pas de hasard.
const deathFee = () => Math.min(GS.money, Math.round(GS.money * 0.03 + 0.5 * GS.repairCost() + 30 * (GS.carStep || 0)));
function respawn() {
  if (!GS.gameOver || GS.deathT < 1) return;
  GS.gameOver = false; GS.carBurnt = false; paintCar(); host.ctx.noPause = false;   // frais déjà débités à la mort
  GS.carHp = maxCarHp(); GS.footHp = FOOT_HP; GS.hurtFlash = 0;
  GS.heatClear();
  if (GS.onFoot) GS.boardCar(true);                       // mort à pied : on repart au volant de la voiture, là où elle était garée
  resetDamage();
  GS.P.vx = GS.P.vz = 0; GS.P.alt = 0; GS.P.vy = 0; GS.P.nit = 100; GS.P.nitLock = false;
  // à l'eau : remorquée sur la route la plus proche ; sinon sur place
  if (surfaceAt(GS.P.x, GS.P.z) < WATER + 1) { const k = Math.round(GS.P.x / ROAD_SP); GS.P.z = Math.round(GS.P.z); GS.P.x = roadX(GS.P.z, k) + 3.3; GS.P.yaw = Math.atan(roadWd(GS.P.z, k)); }
  GS.P.px = GS.P.x; GS.P.pz = GS.P.z;
  if (camBeforeDeath === 0) { GS.camMode = 0; camBeforeDeath = 1; }
  GS.onFoot = false; applyCamMode();
  if (overUi) { overUi.close(); overUi = null; }
  showHint('Remorquée · ' + GS.fmtMoney(fee) + ' $', 2600);
}
GS.respawn = respawn;

// ---- fumée et flammes selon l'état de la caisse ----
let fireT = 0;
function updateCarFire(dt) {
  const B = GS.onFoot ? GS.PK : GS.P;
  const f = GS.carHp / maxCarHp();
  // flammes de capot (fx/hood-fire.js) : dès 40 % de vie, de plus en plus fortes ; brasier sur une épave
  GS.hoodFireLevel = GS.carBurnt ? 1 : f > 0.4 ? 0 : Math.min(1, 0.3 + (0.4 - f) / 0.4 * 0.7);
  updateHoodFire(dt, GS.onFoot && !GS.carBurnt ? 0 : GS.hoodFireLevel, GS.camMode === 0);
  if (!GS.carBurnt) return;
  fireT -= dt;
  if (fireT > 0) return;
  const fx = -Math.sin(B.yaw), fz = -Math.cos(B.yaw);
  fireT = 0.06;                                         // épave : colonne de fumée noire (la vue intérieure est coupée dans une épave)
  const p = GS.pt(smoke, B.x + fx * 0.4, B.y + 1.2, B.z + fz * 0.4, (Math.random() - 0.5) * 1.5, 3 + Math.random() * 2, (Math.random() - 0.5) * 1.5, 0.7, 2.6, 0.1, 0.1, 0.1); p.gr = 1.4;
}

// ---- boutique : réparer, blindage ----
function repairCost() { return Math.max(0, Math.ceil(maxCarHp() - GS.carHp)) * REPAIR_SHOP; }
GS.repairCost = repairCost;
function buyRepair() {
  const miss = Math.ceil(maxCarHp() - GS.carHp);
  if (miss <= 0) { shopMsg('La voiture est en parfait état', false); return false; }
  const pts = Math.min(miss, Math.floor(GS.money / REPAIR_SHOP));
  if (pts <= 0) { shopMsg('Il manque ' + GS.fmtMoney(REPAIR_SHOP - GS.money) + ' $', true); return false; }
  GS.money -= pts * REPAIR_SHOP; GS.setMoney();
  GS.carHp = Math.min(maxCarHp(), GS.carHp + pts); GS.shopDirty = true;
  const B = GS.onFoot ? GS.PK : GS.P;
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; GS.pt(GS.fire, B.x + Math.cos(a) * 1.4, B.y + 0.8, B.z + Math.sin(a) * 1.4, Math.cos(a) * 1.5, 1.5 + Math.random() * 2, Math.sin(a) * 1.5, 0.05 + Math.random() * 0.05, 0.35, 0.75, 0.9, 1); }
  wrench();
  shopMsg(pts >= miss ? 'Voiture réparée · −' + GS.fmtMoney(pts * REPAIR_SHOP) + ' $' : 'Réparation partielle · +' + pts + ' PV', false);
  return true;
}
GS.buyRepair = buyRepair;
GS.carAttachments.push(v => placeHoodFire(v.group, v.dims)); placeHoodFire(GS.veh.group, GS.veh.dims);
// moteur renforcé : une prise d'air sur le capot ; +12 % de vitesse de pointe et +25 % d'accélération au sol
const scoop = new THREE.Mesh(GS.mergeGeos([xform(GS.plain(new THREE.BoxGeometry(0.5, 0.11, 0.66)), 0, 0.055, 0), xform(GS.plain(new THREE.BoxGeometry(0.4, 0.06, 0.04)), 0, 0.075, -0.34)]),
  new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.4, metalness: 0.7 }));
scoop.castShadow = true; scoop.visible = GS.engineOn;
GS.carAttachments.push(v => { v.group.add(scoop); scoop.position.set(0, v.dims.height * 0.5, v.dims.zFront * 0.5); }); GS.carAttachments[GS.carAttachments.length - 1](GS.veh);
function buyEngine() { GS.engineOn = true; scoop.visible = true; GS.shopDirty = true; GS.saveSoon(); shopMsg('Moteur renforcé · plus nerveux', false); }
GS.buyEngine = buyEngine;
function buyArmor() {
  GS.armorOn = true; GS.carHp = Math.min(maxCarHp(), GS.carHp + HP_ARMOR); GS.shopDirty = true; GS.saveSoon();
  shopMsg('Blindage monté · ' + maxCarHp() + ' PV', false);
}
GS.buyArmor = buyArmor;

// ---- étape par image : récupération des dégâts, effets ----
export function updateSurvival(dt) {
  if (GS.hurtFlash > 0) GS.hurtFlash = Math.max(0, GS.hurtFlash - dt * 1.6);
  if (GS.gameOver) GS.deathT += dt;
  else if (GS.onFoot && GS.footHp < FOOT_HP && GS.time - hurtAt > 7 && GS.heat <= 0) { GS.footHp = Math.min(FOOT_HP, GS.footHp + 6 * dt); GS.shopDirty = true; }
  updateCarFire(dt);
}

// les chocs que le module détecte lui-même (arbres, rochers, bâtiments) blessent aussi la voiture (les chocs du jeu sont comptés à part)
host.ctx.events.on('vehicle:crash', e => { if (e.vehicle === veh && !GS.inLegacyCrash) crashHurt(e.impulse); });

GS.hurtPlayer = hurtPlayer;
