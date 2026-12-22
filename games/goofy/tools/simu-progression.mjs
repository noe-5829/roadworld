// Simulateur de progression de Chaos Road : « combien de temps de jeu pour atteindre chaque étape ? »
//   node games/goofy/tools/simu-progression.mjs [gain_par_minute_au_niveau_1 ...]     (défaut : 1500 4000 10000)
// Modèle : on gagne g $/min × rewardK(niveau) (rewardK = 1 + 0,12 × (niveau − 1), comme economy-3.js) ; Bolide X double les gains.
// Les points = tous les gains cumulés (jamais dépensés). Le temps est celui d'un joueur qui ne fait que gagner ; l'argent est dépensé au fur et à mesure
// (cumul des achats = « total à gagner »). Les formules de prix/niveaux sont COPIÉES de economy-3.js / economy-2.js : à garder en phase.
import { listVehicles } from '../../../common/vehicles/index.js';
const LEVEL_AT = [0, 400, 1200, 3000, 7000, 15000, 32000, 70000, 150000, 320000];
const TIERS = [{ id: 'commune', base: 600, lvl: 1 }, { id: 'rare', base: 5000, lvl: 3 }, { id: 'épique', base: 25000, lvl: 5 }, { id: 'mythique', base: 70000, lvl: 7 }, { id: 'légendaire', base: 160000, lvl: 9 }];
const tierOf = f => TIERS[{ common: 0, rare: 1, epic: 2 }[f.rarity] ?? (f.stats.engine + f.stats.protection + f.stats.life >= 12 ? 4 : 3)];
const priceOf = f => Math.round(tierOf(f).base * (0.6 + (f.stats.engine + f.stats.protection + f.stats.life) / 10) / 50) * 50;
const stepCost = n => Math.round(300 * Math.pow(2, n));
const levelOf = p => { let l = 1; for (let i = 1; i < LEVEL_AT.length; i++) if (p >= LEVEL_AT[i]) l = i + 1; return l; };
const rewardK = l => 1 + 0.12 * (l - 1);
const cars = listVehicles();
const sumUp = (steps) => { let s = 0; for (let i = 0; i < steps; i++) s += stepCost(i); return s; };
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const hm = min => min < 90 ? Math.round(min) + ' min' : (min / 60).toFixed(1) + ' h';

// durée pour avoir gagné `cum` $ au total (intégration par paliers de niveau)
function timeFor(cum, g) {
  let t = 0, p = 0;
  while (p < cum) { const l = levelOf(p), next = l < LEVEL_AT.length ? Math.min(cum, LEVEL_AT[l]) : cum, rate = g * rewardK(l); t += (next - p) / rate; p = next; }
  return t;
}
const jalons = [];
const byTier = id => cars.filter(f => tierOf(f).id === id).sort((a, b) => priceOf(a) - priceOf(b));
let cumul = 0;                                                       // ordre d'achat d'un joueur raisonnable : une voiture de chaque rareté + ses améliorations
for (const T of TIERS) {
  const list = byTier(T.id); if (!list.length) continue;
  const f = list[0]; cumul += priceOf(f);
  jalons.push({ nom: '1re voiture ' + T.id + ' (' + f.id + ', ' + fmt(priceOf(f)) + ' $)', cum: cumul, niv: T.lvl });
  cumul += sumUp(4); jalons.push({ nom: '  … améliorée 4 étapes', cum: cumul, niv: 0 });
}
const heli = cars.find(f => f.kind === 'heli' || /heli/.test(f.id));
if (heli) jalons.push({ nom: 'Hélicoptère ' + heli.id + ' (' + fmt(priceOf(heli)) + ' $, niveau ' + tierOf(heli).lvl + ')', cum: cumul + priceOf(heli), niv: tierOf(heli).lvl });
cumul += 3000 + 25000 + 100000; jalons.push({ nom: 'Blindage + moteur + canon (128 000 $)', cum: cumul, niv: 0 });
const totalCars = cars.reduce((s, f) => s + priceOf(f), 0), totalUp = cars.length * sumUp(8), equip = 3000 + 25000 + 100000 + 1000000;
const TOUT = totalCars + totalUp + equip;
const gs = process.argv.slice(2).map(Number).filter(Boolean); if (!gs.length) gs.push(1500, 4000, 10000);
console.log('Catalogue : ' + cars.length + ' voitures = ' + fmt(totalCars) + ' $ ; 8 améliorations chacune = ' + fmt(totalUp) + ' $ ; équipements (dont Bolide X 1 000 000) = ' + fmt(equip) + ' $ ; TOUT = ' + fmt(TOUT) + ' $');
console.log('Niveau 10 = ' + fmt(LEVEL_AT[9]) + ' $ gagnés, soit ' + (100 * LEVEL_AT[9] / TOUT).toFixed(1) + ' % du total : l\'argent, pas le niveau, limite les achats.\n');
for (const g of gs) {
  console.log('=== Gain au niveau 1 : ' + fmt(g) + ' $/min ===');
  for (let l = 2; l <= 10; l += 2) console.log('  niveau ' + l + ' atteint après ' + hm(timeFor(LEVEL_AT[l - 1], g)));
  for (const j of jalons) console.log('  ' + j.nom + ' : ' + hm(timeFor(j.cum, g)) + (j.niv ? ' (niveau ' + j.niv + ' requis : atteint à ' + hm(timeFor(LEVEL_AT[j.niv - 1], g)) + ')' : ''));
  console.log('  TOUT débloquer : ' + hm(timeFor(TOUT, g)) + '\n');
}
