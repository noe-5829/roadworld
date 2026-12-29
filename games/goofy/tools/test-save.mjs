// Tests de la sauvegarde de progression : node games/goofy/tools/test-save.mjs   (code de sortie 1 si un test échoue)
import { migrateProgress, SAVE_VERSION } from '../save/migrate.js';
const DEF = { money: 250, armor: false, cannon: false, lev: false, a: 0, c: 0, p: 0, o: 0 };
let ok = 0, bad = 0;
const t = (nom, cond) => { if (cond) ok++; else { bad++; console.log('ÉCHEC : ' + nom); } };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// 1. sauvegarde vide ou absente
for (const [nom, raw] of [['null', null], ['undefined', undefined], ['tableau', []], ['nombre', 42], ['chaîne', 'abc'], ['objet vide', {}]]) {
  const s = migrateProgress(raw, DEF);
  t('vide (' + nom + ') → argent par défaut', s.money === 250);
  t('vide (' + nom + ') → version', s.v === SAVE_VERSION);
  t('vide (' + nom + ') → cars est un tableau', Array.isArray(s.cars) && s.cars.length === 0);
  t('vide (' + nom + ') → carLv est un objet', s.carLv && typeof s.carLv === 'object');
  t('vide (' + nom + ') → voiture « evo »', s.car === 'evo');
}
// 2. ancienne sauvegarde (v0) : échelle d'amélioration unique
const old = migrateProgress({ money: 5000, step: 5, evo: 1, armor: true, a: 12 }, DEF);
t('v0 : step → carLv.evo', old.carLv.evo === 5 && !('step' in old));
t('v0 : le reste est gardé', old.money === 5000 && old.armor === true && old.evo === 1 && old.a === 12);
const mix = migrateProgress({ step: 4, carLv: { evo: 'x', sport: 2 } }, DEF);
t('v0 : step utilisé si carLv.evo est invalide', mix.carLv.evo === 4 && mix.carLv.sport === 2);
t('v0 : carLv.evo valide prime sur step', migrateProgress({ step: 4, carLv: { evo: 6 } }, DEF).carLv.evo === 6);
// 3. sauvegarde déjà à jour : rien ne change, et migrer deux fois = migrer une fois
const cur = { v: SAVE_VERSION, money: 900, points: 1234, playT: 3600, cars: ['sport', 'pickup'], car: 'sport', carLv: { sport: 3, evo: 8 }, biomes: [0, 2, 3], eggs: ['e1'], bestJump: 77, stunts: { jumps: 4, bails: 1, bestTrick: 520, bestAir: 2.4, bestHeight: 22, bestStreak: 5 }, lev: true, evo: 2 };
const once = migrateProgress(cur, DEF), twice = migrateProgress(once, DEF);
t('à jour : valeurs conservées', once.money === 900 && once.points === 1234 && eq(once.cars, ['sport', 'pickup']) && once.carLv.sport === 3 && eq(once.stunts, cur.stunts) && once.lev === true);
t('idempotent', eq(once, twice));
// 4. valeurs abîmées
const dirty = migrateProgress({ money: 'abc', points: NaN, playT: -5, armor: 'oui', evo: 99, cars: 'sport', car: 12, carLv: { sport: 99, x: 'y', z: -3 }, biomes: [1, 1, 'a', 50, -2, 4], eggs: 'x', stunts: 'non', bestJump: Infinity, a: -3 }, DEF);
t('abîmé : argent', dirty.money === 250);
t('abîmé : points NaN → 0', dirty.points === 0);
t('abîmé : temps négatif → 0', dirty.playT === 0);
t('abîmé : booléen texte → faux', dirty.armor === false);
t('abîmé : evo borné à 2', dirty.evo === 2);
t('abîmé : cars non tableau → []', eq(dirty.cars, []));
t('abîmé : car non texte → evo', dirty.car === 'evo');
t('abîmé : niveaux bornés (max 8, min 0, texte → 0)', dirty.carLv.sport === 8 && dirty.carLv.x === 0 && dirty.carLv.z === 0);
t('abîmé : biomes dédoublonnés et valides', eq(dirty.biomes, [1, 4]));
t('abîmé : eggs non tableau → []', eq(dirty.eggs, []));
t('abîmé : stunts non objet → compteurs à 0', dirty.stunts.jumps === 0 && dirty.stunts.bestStreak === 0);
t('abîmé : record infini → 0', dirty.bestJump === 0);
t('abîmé : compteur négatif → 0', dirty.a === 0);
// 5. valeurs numériques en texte (anciennes versions) et limites
const txt = migrateProgress({ money: '1500', playT: '60' }, DEF);
t('nombre écrit en texte accepté', txt.money === 1500 && txt.playT === 60);
t('argent plafonné', migrateProgress({ money: 1e30 }, DEF).money === 1e12);
// 6. clés inconnues conservées, version future : pas de migration en arrière
const fut = migrateProgress({ v: 99, secret: { a: 1 }, money: 10 }, DEF);
t('clé inconnue conservée', eq(fut.secret, { a: 1 }));
t('version future ramenée à la version courante sans casser', fut.v === SAVE_VERSION && fut.money === 10);
// armes
t('armes absentes → inventaire vide', eq(migrateProgress({}, DEF).weapons, { owned: [], cur: '' }));
t('armes abîmées → inventaire vide', eq(migrateProgress({ weapons: 'x' }, DEF).weapons, { owned: [], cur: '' }));
t('arme choisie non possédée → première possédée', migrateProgress({ weapons: { owned: ['mg'], cur: 'rocket' } }, DEF).weapons.cur === 'mg');
t('arme rangée le reste', migrateProgress({ weapons: { owned: ['mg'], cur: '' } }, DEF).weapons.cur === '');
// mesure des gains
t('gains absents → vides', eq(migrateProgress({}, DEF).gains, { sec: 0, total: 0, lv: {}, src: {} }));
const gd = migrateProgress({ gains: { sec: 'x', total: -5, lv: { 1: [100, 60], 2: 'non' }, src: { Saut: 100, b: null } }, cheated: 'oui' }, DEF);
t('gains abîmés nettoyés', gd.gains.sec === 0 && gd.gains.total === 0 && eq(gd.gains.lv, { 1: [100, 60] }) && gd.gains.src.Saut === 100 && gd.gains.src.b === 0 && gd.cheated === false);
// conseils vus
t('conseils absents → aucun', eq(migrateProgress({}, DEF).tips, {}));
t('conseils abîmés nettoyés', eq(migrateProgress({ tips: { car: true, x: 'oui', y: false } }, DEF).tips, { car: true }) && eq(migrateProgress({ tips: 'abc' }, DEF).tips, {}));
// missions
t('missions absentes → 0', migrateProgress({}, DEF).missions.done === 0);
t('missions abîmées → 0', migrateProgress({ missions: 'x' }, DEF).missions.done === 0 && migrateProgress({ missions: { done: 7 } }, DEF).missions.done === 7);
t('caution due absente ou abîmée → 0', migrateProgress({}, DEF).jailDue === 0 && migrateProgress({ jailDue: 'x' }, DEF).jailDue === 0 && migrateProgress({ jailDue: 600 }, DEF).jailDue === 600);
// 7. la source n'est pas modifiée
const src = { money: 10, step: 2 }, copy = JSON.stringify(src); migrateProgress(src, DEF);
t('la source reste intacte', JSON.stringify(src) === copy);
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-save : OK (' + ok + ' vérifications)');
process.exit(bad ? 1 : 0);
