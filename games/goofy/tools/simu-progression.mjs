// Simulateur de progression de Chaos Road.   node games/goofy/tools/simu-progression.mjs [gain_par_minute_au_niveau_1 ...]   (défaut : 2000 1000 4000)
// Les prix viennent d'economy/prices.js (les mêmes que le jeu). Modèle : on gagne g $/min × rewardK(niveau) ; les points = tous les gains cumulés.
// « Parcours de référence » : un joueur normal qui achète au fil de l'eau, dans l'ordre ci-dessous (pas tout le catalogue).
import { listVehicles } from '../../../common/vehicles/index.js';
import { EQUIP_PRICE as E, LEVEL_AT, TIER_LEVEL, rewardK, stepCost, tierIdOf, vehiclePrice } from '../economy/prices.js';
const levelOf = p => { let l = 1; for (let i = 1; i < LEVEL_AT.length; i++) if (p >= LEVEL_AT[i]) l = i + 1; return l; };
const fmt = n => Math.round(n).toLocaleString('fr-FR');
// Le bonus de niveau ne s'applique qu'aux monstres, dinosaures et missions (≈ 20 % des gains mesurés par le robot), pas à la route ni à la police.
const K_SHARE = 0.2;
const hm = m => m < 90 ? Math.round(m) + ' min' : Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0');
function timeFor(cum, g) {                                   // minutes pour avoir gagné `cum` $ au total
  let t = 0, p = 0;
  while (p < cum) { const l = levelOf(p), next = l < LEVEL_AT.length ? Math.min(cum, LEVEL_AT[l]) : cum; t += (next - p) / (g * (1 + K_SHARE * (rewardK(l) - 1))); p = next; }
  return t;
}
const cars = listVehicles().filter(f => f.id !== 'evolution');
const tier = id => cars.filter(f => tierIdOf(f) === id).sort((a, b) => vehiclePrice(a) - vehiclePrice(b));
const pick = (id, n) => { const l = tier(id); return Array.from({ length: Math.min(n, l.length) }, (_, i) => l[Math.round(i * (l.length - 1) / Math.max(1, n - 1))]); };
const car = f => ({ nom: f.id + ' (' + tierIdOf(f) + ')', prix: vehiclePrice(f), veh: true, niv: TIER_LEVEL[tierIdOf(f)] });
const up = n => ({ nom: 'amélioration ' + (n + 1), prix: stepCost(n) });
const eq = (nom, k) => ({ nom, prix: E[k] });
const C = pick('common', 4), R = pick('rare', 4), P = pick('epic', 4), M = pick('mythic', 2), L = pick('legendary', 2);
const PATH = [up(0), car(C[0]), eq('blindage', 'armor'), car(C[1]), up(1), car(C[2]), car(C[3]), eq('mitrailleuse', 'mg'), car(R[0]), car(R[1]), up(2), car(R[2]), car(R[3]),
  eq('moteur renforcé', 'engine'), car(P[0]), car(P[1]), car(P[2]), car(P[3]), eq('lance-roquettes', 'rocket'), car(M[0]), car(M[M.length - 1]), car(L[0]), car(L[L.length - 1]), eq('canon automatique', 'cannon'), eq('Bolide X', 'lev')];
const gs = process.argv.slice(2).map(Number).filter(Boolean); if (!gs.length) gs.push(1900, 1400, 2800);           // robot joueur du 28 déc. : moyenne, partie basse, partie haute
for (const g of gs) {
  console.log('=== Gain au niveau 1 : ' + fmt(g) + ' $/min ===');
  let cum = 0, lastCar = 0; const gaps = [];
  for (const it of PATH) {
    cum += it.prix; let t = timeFor(cum, g); if (it.niv > 1) t = Math.max(t, timeFor(LEVEL_AT[it.niv - 1], g));
    let gap = ''; if (it.veh) { gaps.push(t - lastCar); gap = '   (+' + Math.round(t - lastCar) + ' min depuis le véhicule précédent)'; lastCar = t; }
    console.log('  ' + hm(t).padStart(8) + '  ' + it.nom.padEnd(36) + (fmt(it.prix) + ' $').padStart(11) + gap);
  }
  const s = gaps.slice().sort((a, b) => a - b);
  console.log('  → 1re amélioration : ' + hm(timeFor(stepCost(0), g)) + ' · véhicules : écart médian ' + Math.round(s[s.length >> 1]) + ' min (de ' + Math.round(s[0]) + ' à ' + Math.round(s[s.length - 1]) + ') · véhicule le plus cher à ' + hm(lastCar) + '\n');
}
const all = cars.reduce((a, f) => a + vehiclePrice(f), 0);
console.log('Catalogue complet : ' + cars.length + ' véhicules = ' + fmt(all) + ' $ (hors parcours : le reste s\'achète après ou à la place).');
