// Groupe de modules (60-economy.js, 69-easter-eggs.js) : moins de requêtes au chargement. Voir AGENT.md.
import { addGain, emptyGains } from './gains.js';
import { LIBRARY } from '../../../common/creatures/index.js';
import { DINO_REWARD } from './prices.js';
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { $, save, showHint } from '../player/player-1.js';
import { scene } from '../render/render-1.js';
import { WATER, surfaceAt } from '../world/world-1.js';
import { roadX } from '../world/world-4.js';

// ======== economy/60-economy.js ========
// ================= argent : gains, billets, récompenses =================
GS.money = Number.isFinite(save.money) ? Math.max(0, Math.floor(save.money)) : 100;
const CAR_REW = { hatch: 30, taxi: 40, sport: 70, pickup: 45, van: 60, ambulance: 90, bus: 130, truck: 100 };
GS.CAR_REW = CAR_REW;
// plus l'animal est rare, plus il rapporte (×3 s'il est « rare », ×10 s'il est « légendaire »)
const RARITY = { rabbit: 5, sheep: 10, cow: 10, deer: 15, horse: 20, boar: 20, fox: 25, wolf: 30, zebra: 40, camel: 45, bison: 55, bear: 80, panther: 100 };
const NAME_FR = { rabbit: 'Lapin', sheep: 'Mouton', cow: 'Vache', deer: 'Cerf', horse: 'Cheval', boar: 'Sanglier', fox: 'Renard', wolf: 'Loup', zebra: 'Zèbre', camel: 'Chameau', bison: 'Bison', bear: 'Ours polaire', panther: 'Panthère' };
export const TIER_TXT = ['', ' · rare ×3', ' · légendaire ×10'];
export const TIER_MUL = [1, 3, 10];

let saveDirty = false;
GS.wiping = false;
// Les gains et les compteurs sont copiés dans ctx.save à chaque changement ; le noyau écrit sur le disque 2 s plus tard,
// à la pause, quand l'onglet se cache et à la fermeture de la page (plus de minuterie ni d'écouteur ici).
function saveSoon() { saveDirty = true; saveNow(); }
GS.saveSoon = saveSoon;
function saveNow() {
  if (!saveDirty || GS.wiping) return;
  saveDirty = false;
  Object.assign(save, { money: GS.money, armor: GS.armorOn, engine: GS.engineOn, cannon: GS.cannonOn, lev: GS.levOn, a: GS.animalsKilled, c: GS.carsDestroyed, p: GS.CITY.pedKills(), o: GS.copsKilled });
  host.ctx.save.set('progress', { ...save });
}
export const hasProgress = () => save.money > 100 || save.armor || save.engine || save.cannon || save.lev || save.a > 0 || save.c > 0 || save.p > 0 || save.o > 0;

const fmtMoney = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
GS.fmtMoney = fmtMoney;
function setMoney() {
  host.ctx.ui.hud.set('cash', GS.money);
  if (GS.started) saveSoon();                                   // tout changement d'argent est enregistré (remorquage, caution, station : sinon un rechargement les annulait)
  GS.refreshShop();
}
GS.setMoney = setMoney;

// Gain : le compteur d'argent du HUD défile et un billet animé (ui.banknote) s'envole vers lui.
let lastNote = -9;
function addMoney(n, label) {
  if (GS.levOn) n *= 2;                                         // Bolide X : gains doublés
  GS.money += n; GS.addPoints(n); setMoney(); saveSoon();
  if (!GS.cheating()) addGain(save.gains || (save.gains = emptyGains()), n, GS.level, label);      // mesure des gains réels (touche J)
  // billets discrets : un seul à la fois, seulement pour un gain notable, près du compteur d'argent (en haut à droite), jamais au milieu de l'écran
  if (n >= 150 && performance.now() / 1000 - lastNote > 2.5) { lastNote = performance.now() / 1000; host.ctx.ui.banknote({ x: innerWidth * 0.9, y: innerHeight * 0.16 }, n); }
  if (label) showHint(label + ' · +' + fmtMoney(n) + ' $', 1200);
}
GS.addMoney = addMoney;
function rewardAnimal(a) {
  const t = a.tier || 0, dino = a.glb && DINO_REWARD[a.glb.id];
  // gros dinosaures herbivores des troupeaux : leur vrai nom, et le quart de la prime du même dinosaure chassé (il suffit ici de foncer)
  addMoney((dino ? Math.round(dino / 4) : RARITY[a.name] || 20) * TIER_MUL[t], (dino ? LIBRARY[a.glb.id].name : NAME_FR[a.name] || '') + TIER_TXT[t]);
}
GS.rewardAnimal = rewardAnimal;

// ======== economy/69-easter-eggs.js ========
// ================= easter eggs : 18 œufs cachés qui rapportent de l'argent =================
// Petites gemmes dorées posées hors de la route, à des distances fixes (9 vers l'avant, 9 vers l'arrière). Aucune indication à l'écran :
// on les repère par leur scintillement. Les œufs trouvés sont gardés dans la sauvegarde (save.eggs).
const EGG_N = 18;
const eggGeo = new THREE.OctahedronGeometry(0.42, 0);
const eggMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8a410).convertSRGBToLinear ? new THREE.Color(0xe8a410).convertSRGBToLinear() : 0xe8a410 });
const eggDefs = [];
for (let i = 0; i < EGG_N; i++) {
  const dir = i % 2 ? 1 : -1, n = (i >> 1) + 1;
  const z = dir * (500 + n * 1250 + (i * 137) % 400);
  const side = (i % 4 < 2 ? 1 : -1) * (18 + (i * 29) % 46);
  eggDefs.push({ id: i, x: (typeof roadX === 'function' ? roadX(z, 0) : 0) + side, z, reward: 200 + i * 150 });
}
if (!Array.isArray(save.eggs)) save.eggs = [];
const eggFound = new Set(save.eggs);
const eggMesh = [];
for (const e of eggDefs) {
  const m = new THREE.Mesh(eggGeo, eggMat); m.visible = false; scene.add(m);
  eggMesh.push(m);
}
function paintEggs() { GS.eggsTxt = eggFound.size + '/' + EGG_N; }
paintEggs();
export function updateEggs(dt) {
  const ox = Math.round(GS.P.x / 1000) * 1000, oz = Math.round(GS.P.z / 1000) * 1000;
  for (const e of eggDefs) {
    const m = eggMesh[e.id];
    if (eggFound.has(e.id)) { m.visible = false; continue; }
    const dx = e.x - GS.P.x, dz = e.z - GS.P.z, d2 = dx * dx + dz * dz;
    m.visible = d2 < 220 * 220;
    if (!m.visible) continue;
    m.position.set(e.x - ox, Math.max(surfaceAt(e.x, e.z), WATER) + 1.4 + Math.sin(GS.time * 2 + e.id) * 0.18, e.z - oz);
    m.rotation.y = GS.time * 1.6 + e.id;
    if (d2 < 4.5 * 4.5) {
      eggFound.add(e.id); save.eggs = Array.from(eggFound); GS.saveSoon(); paintEggs();
      GS.addMoney(e.reward, 'Œuf de Pâques ' + eggFound.size + '/' + EGG_N);
      m.visible = false;
    }
  }
}
