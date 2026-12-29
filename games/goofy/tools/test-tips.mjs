// Tests des conseils au nouveau joueur : node games/goofy/tools/test-tips.mjs
import { TIPS, createStuckHint, nextTip } from '../economy/tips.js';
let ok = 0, bad = 0; const t = (n, c) => { if (c) ok++; else { bad++; console.log('ÉCHEC : ' + n); } };
const neuf = { t: 0, money: 100, level: 1, step: 0, upgradeCost: 8000, owned: 0, carPrice: 17000, weapons: 0, weaponPrice: 20000, weaponLevel: 3 };
t('rien à la première seconde', nextTip(neuf, {}) === null);
t('les commandes d’abord', nextTip({ ...neuf, t: 2 }, {}).id === 'commands');
t('à quoi sert l’argent, après 30 s', nextTip({ ...neuf, t: 31 }, { commands: true }).id === 'money');
t('pas avant 30 s', nextTip({ ...neuf, t: 29 }, { commands: true }) === null);
t('amélioration quand on peut la payer', nextTip({ ...neuf, t: 9, money: 8000 }, { commands: true }).id === 'upgrade');
t('pas avant', nextTip({ ...neuf, t: 9, money: 7999 }, { commands: true }) === null);
t('voiture ensuite', nextTip({ ...neuf, t: 9, money: 17000 }, { commands: true, upgrade: true }).id === 'car');
t('arme : niveau requis', nextTip({ ...neuf, money: 25000, level: 2 }, { commands: true, upgrade: true, car: true }) === null);
t('arme au bon niveau', nextTip({ ...neuf, money: 25000, level: 3 }, { commands: true, upgrade: true, car: true }).id === 'weapon');
t('jamais deux fois', nextTip({ ...neuf, t: 99, money: 1e6, level: 10 }, Object.fromEntries(TIPS.map(x => [x.id, true]))) === null);
t('joueur avancé : pas de conseil de débutant', nextTip({ ...neuf, money: 1e6, level: 10, step: 3, owned: 4, weapons: 1 }, { commands: true }) === null);
t('prix lisible', /8.000 \$/.test(TIPS[1].text(neuf)));
// rappel « coincé »
const libre = { free: true, water: false, pushing: true, speed: 0 };
const run = (h, s, sec) => { let m = null; for (let i = 0; i < sec * 10; i++) m = h(s, 0.1) || m; return m; };
t('rien avant 3 s bloqué', run(createStuckHint(), libre, 2.8) === null);
t('bloqué 3 s → rappel', /Coincé/.test(run(createStuckHint(), libre, 3.2)));
t('dans l’eau 4 s → rappel eau', /eau/.test(run(createStuckHint(), { ...libre, water: true, pushing: false, speed: 10 }, 4.2)));
t('qui roule : rien', run(createStuckHint(), { ...libre, speed: 20 }, 20) === null);
t('à pied ou en vol : rien', run(createStuckHint(), { ...libre, free: false, water: true }, 20) === null);
const h = createStuckHint(); run(h, libre, 3.2);
t('pas de répétition avant 45 s', run(h, libre, 40) === null);
t('puis de nouveau', run(h, libre, 8) !== null);
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-tips : OK (' + ok + ' vérifications)'); process.exit(bad ? 1 : 0);
