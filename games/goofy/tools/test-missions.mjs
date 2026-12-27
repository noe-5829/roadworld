// Tests des missions : node games/goofy/tools/test-missions.mjs
import { TYPES, createMission, describe, landMission, pickType, stepMission } from '../economy/missions.js';
let ok = 0, bad = 0; const t = (n, c) => { if (c) ok++; else { bad++; console.log('ÉCHEC : ' + n); } };
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const c = { z: 0, dir: -1, road: () => 0, k: 1 }, s = { x: 0, z: 0, moved: 0, kmh: 0, driving: true };
for (const type of Object.keys(TYPES)) for (let i = 0; i < 20; i++) {
  const m = createMission(type, rnd, c);
  t(type + ' : récompense raisonnable', m.reward >= 400 && m.reward <= 3000);
  t(type + ' : texte sans « undefined » ni NaN', !/undefined|NaN/.test(describe(m)));
}
const l = createMission('livraison', rnd, c);
t('livraison : devant, sur la route', l.z < 0 && l.x === 0);
t('livraison : pas finie au départ', stepMission(l, s, 1) === null);
t('livraison : arrivée en volant ne compte pas', stepMission(l, { ...s, z: l.z, driving: false }, 1) === null);
t('livraison : réussie au repère', stepMission(l, { ...s, z: l.z }, 1) === 'done');
t('livraison : temps écoulé', stepMission(createMission('livraison', rnd, c), s, 999) === 'failed');
const tr = createMission('trajet', rnd, c);
stepMission(tr, { ...s, moved: tr.goal, driving: false }, 1);
t('trajet : le vol ne compte pas', tr.have === 0);
t('trajet : réussi en roulant', stepMission(tr, { ...s, moved: tr.goal }, 1) === 'done');
const v = createMission('vitesse', rnd, c);
t('vitesse : trop lent', stepMission(v, { ...s, kmh: v.kmh - 1 }, v.goal + 1) === null);
t('vitesse : tenue assez longtemps', stepMission(v, { ...s, kmh: v.kmh + 5 }, v.goal) === 'done');
const ca = createMission('cascadeur', rnd, c);
landMission(ca, { counted: true, bail: true }); t('cascadeur : un raté ne compte pas', ca.have === 0);
for (let i = 0; i < ca.goal; i++) landMission(ca, { counted: true });
t('cascadeur : réussi', stepMission(ca, s, 1) === 'done');
const en = createMission('envol', rnd, c);
landMission(en, { counted: true, distance: en.goal - 5 }); t('grand saut : trop court', stepMission(en, s, 1) === null);
landMission(en, { counted: true, distance: en.goal + 1 }); t('grand saut : réussi', stepMission(en, s, 1) === 'done');
t('jamais deux fois le même type de suite', Array.from({ length: 50 }, () => pickType(rnd, 'trajet')).every(x => x !== 'trajet'));
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-missions : OK (' + ok + ' vérifications)'); process.exit(bad ? 1 : 0);
