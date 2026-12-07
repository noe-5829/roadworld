// Porté de legacy/src/js/60-economy.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { $, save, showHint } from '../player/30-state.js';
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
  const free = GOOFY.ALWAYS_LEVIATHAN || GS.cheat.lev;                  // Léviathan offert : on ne l'écrit pas dans la progression
  Object.assign(save, { money: GS.money, armor: GS.armorOn, engine: GS.engineOn, cannon: free ? !!save.cannon : GS.cannonOn, lev: free ? !!save.lev : GS.levOn, a: GS.animalsKilled, c: GS.carsDestroyed, p: GS.CITY.pedKills(), o: GS.copsKilled });
  host.ctx.save.set('progress', { ...save });
}
export const hasProgress = () => save.money > 100 || save.armor || save.engine || save.cannon || save.lev || save.a > 0 || save.c > 0 || save.p > 0 || save.o > 0;

const fmtMoney = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
GS.fmtMoney = fmtMoney;
function setMoney() {
  host.ctx.ui.hud.set('cash', GS.money);
  GS.refreshShop();
}
GS.setMoney = setMoney;

// Gain : le compteur d'argent du HUD défile et un billet animé (ui.banknote) s'envole vers lui.
function addMoney(n, label) {
  if (GS.levOn) n *= 2;                                         // Léviathan : gains doublés
  GS.money += n; GS.addPoints(n); setMoney(); saveSoon();
  host.ctx.ui.banknote({ x: innerWidth * 0.5, y: innerHeight * 0.42 }, n);
  if (label) showHint(label + ' · +' + fmtMoney(n) + ' $', 1200);
}
GS.addMoney = addMoney;
function rewardAnimal(a) {
  const t = a.tier || 0;
  addMoney((RARITY[a.name] || 20) * TIER_MUL[t], (NAME_FR[a.name] || '') + TIER_TXT[t]);
}
GS.rewardAnimal = rewardAnimal;
