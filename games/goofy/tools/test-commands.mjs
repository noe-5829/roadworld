// Tests de l'écran Commandes : node games/goofy/tools/test-commands.mjs — chaque action de game.js y figure, sans doublon.
import { readFileSync } from 'node:fs';
import { commandList } from '../player/commands.js';
const src = readFileSync(new URL('../game.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('bindings: {'), src.indexOf('pause: [', src.indexOf('bindings: {')) + 80);
const bindings = {};
for (const m of block.matchAll(/(\w+): \[([^\]]*)\]/g)) bindings[m[1]] = [...m[2].matchAll(/'([^']*)'/g)].map(x => x[1]);
const input = { bindings: () => bindings, keyLabel: k => k };
let ok = 0, bad = 0; const t = (n, c) => { if (c) ok++; else { bad++; console.log('ÉCHEC : ' + n); } };
const list = commandList(input), shown = list.flatMap(r => r.keys);
t('bindings lus', Object.keys(bindings).length > 25);
for (const [action, keys] of Object.entries(bindings)) {
  if (/^shop[2-9]$/.test(action)) continue;                  // résumés par « 1 … 0 »
  t('touche affichée : ' + action + ' (' + keys[0] + ')', shown.includes(keys[0]));
}
t('aucune touche sur deux lignes', new Set(shown).size === shown.length);
t('aucun libellé en double', new Set(list.map(r => r.label)).size === list.length);
t('aucune ligne sans touche', list.every(r => r.keys.length));
console.log(bad ? bad + ' échec(s), ' + ok + ' réussi(s)' : 'test-commands : OK (' + ok + ' vérifications)'); process.exit(bad ? 1 : 0);
