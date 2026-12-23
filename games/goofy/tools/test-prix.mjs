// Tests des prix, raretés et récompenses : node games/goofy/tools/test-prix.mjs   (code de sortie 1 si un test échoue)
import { listVehicles } from '../../../common/vehicles/index.js';
import { DINO_REWARD, MYTHIC_IDS, TIER_PRICE, tierIdOf, vehiclePrice } from '../economy/prices.js';
import { readFileSync } from 'node:fs';
let bad = 0, ok = 0; const t = (nom, c) => { if (c) ok++; else { bad++; console.log('ÉCHEC : ' + nom); } };
const cars = listVehicles(), tiers = Object.keys(TIER_PRICE);
for (const f of cars) t(f.id + ' : rareté connue dans le catalogue', !!TIER_PRICE[f.rarity]);
for (const f of cars) t(f.id + ' : prix positif', vehiclePrice(f) > 0);
for (const id of tiers) t('niveau utilisé : ' + id, cars.some(f => tierIdOf(f) === id));
for (const id of MYTHIC_IDS) t('mythique présent au catalogue : ' + id, cars.some(f => f.id === id));
const avg = id => { const l = cars.filter(f => tierIdOf(f) === id); return l.reduce((a, f) => a + vehiclePrice(f), 0) / l.length; };
for (let i = 1; i < tiers.length; i++) t('prix moyen croissant : ' + tiers[i], avg(tiers[i]) > avg(tiers[i - 1]));
const glb = readFileSync(new URL('../../../common/creatures/glb.js', import.meta.url), 'utf8');
for (const m of glb.matchAll(/^ {2}(lib_\w+): S\([^\n]*(?:'dino'|DINO \+)[^\n]*/gm)) t('récompense pour ' + m[1], DINO_REWARD[m[1]] > 0);
for (const id in DINO_REWARD) t('dinosaure existant : ' + id, glb.includes('  ' + id + ':'));
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-prix : OK (' + ok + ' vérifications)'); process.exit(bad ? 1 : 0);
