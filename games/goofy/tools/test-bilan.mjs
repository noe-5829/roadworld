// Tests de l'écran « Progression » : node games/goofy/tools/test-bilan.mjs
import { collection, nextGoal, records } from '../economy/bilan.js';
let ok = 0, bad = 0; const t = (n, c) => { if (c) ok++; else { bad++; console.log('ÉCHEC : ' + n); } };
const st = { money: 5000, level: 1, step: 0, stepCost: 8000, stepMax: 8, perMin: 1500, save: {},
  tiers: [{ id: 'common', nom: 'Commune' }, { id: 'rare', nom: 'Rare' }],
  cars: [{ name: 'Kart', tier: 'common', price: 17000, level: 1, owned: false }, { name: 'SUV', tier: 'rare', price: 6000, level: 3, owned: false }],
  weapons: [{ name: 'Mitrailleuse', price: 20000, level: 3, owned: false }] };
let g = nextGoal(st);
t('objectif : le moins cher accessible à son niveau', /Améliorer/.test(g.name) && g.missing === 3000);
t('objectif : durée estimée', g.minutes === 2);
t('objectif : barre entre 0 et 1', g.ratio > 0.6 && g.ratio < 0.7);
t('objectif : payable maintenant', nextGoal({ ...st, money: 9000 }).missing === 0 && nextGoal({ ...st, money: 9000 }).minutes === 0);
t('objectif : niveau 3, le SUV devient le moins cher', /SUV/.test(nextGoal({ ...st, level: 3 }).name));
t('objectif : sans mesure, pas de durée', nextGoal({ ...st, perMin: 0 }).minutes === 0);
t('objectif : rien à acheter', nextGoal({ ...st, step: 8, cars: [], weapons: [] }) === null);
t('collection par rareté', collection({ ...st, cars: [{ ...st.cars[0], owned: true }, st.cars[1]] }).map(c => c.owned + '/' + c.total).join() === '1/1,0/1');
const vide = records(st), plein = records({ ...st, save: { playT: 3900, bestJump: 42, stunts: { jumps: 10, bails: 3, bestStreak: 5 }, missions: { done: 4 }, mk: 2 } });
t('records d’une partie neuve : ni NaN ni undefined', !/NaN|undefined/.test(JSON.stringify(vide)));
t('records remplis', JSON.stringify(plein).includes('1 h 05') && JSON.stringify(plein).includes('7 sur 10') && JSON.stringify(plein).includes('42 m'));
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-bilan : OK (' + ok + ' vérifications)'); process.exit(bad ? 1 : 0);
