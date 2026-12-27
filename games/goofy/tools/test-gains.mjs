// Tests de la mesure des gains : node games/goofy/tools/test-gains.mjs
import { addGain, addTime, createPlayClock, emptyGains, report, summary } from '../economy/gains.js';
let ok = 0, bad = 0; const t = (n, c) => { if (c) ok++; else { bad++; console.log('ÉCHEC : ' + n); } };
const g = emptyGains();
t('vide : 0 $/min, pas de division par zéro', report(g).perMin === 0 && /encore 5 min/.test(summary(g)));
addTime(g, 300, 1); addGain(g, 5000, 1, 'Saut'); addGain(g, 3000, 1, 'Œuf de Pâques 3/12'); addGain(g, 2000, 1);
addTime(g, 300, 2); addGain(g, 15000, 2, 'Saut');
const r = report(g);
t('total par minute', r.perMin === 2500 && r.minutes === 10);
t('par niveau', r.byLevel[0].perMin === 2000 && r.byLevel[1].perMin === 3000);
t('source principale', r.top[0].name === 'Saut' && r.top[0].share === 80);
t('les chiffres sont retirés des noms', 'Œuf de Pâques' in g.src && 'Divers' in g.src);
addGain(g, -5, 1, 'x'); addGain(g, NaN, 1, 'x'); addTime(g, -1, 1);
t('valeurs invalides ignorées', g.total === 25000 && g.sec === 600);
for (let i = 0; i < 60; i++) addGain(g, 1, 1, 'source ' + 'abcdefghij'[i % 10] + 'klmnop'[Math.floor(i / 10)]);
t('nombre de sources borné', Object.keys(g.src).length <= 31);
t('résumé lisible', /\$\/min sur 10 min/.test(summary(g)));
// horloge de jeu : temps réel, pauses exclues
const c = createPlayClock();
t('première image : 0', c(100, 0.016) === 0);
t('jeu lent (4 images/s) : temps réel, pas le temps simulé', c(100.25, 0.083) === 0.25);
t('pause de 30 s : 1 s au plus', c(130.25, 0.016) === 1);
t('jeu figé (dt 0) : rien', c(131, 0) === 0);
t('reprise sans rattrapage', Math.abs(c(131.1, 0.016) - 0.1) < 1e-9);
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-gains : OK (' + ok + ' vérifications)'); process.exit(bad ? 1 : 0);
