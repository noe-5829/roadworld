// Contrôle de la documentation : tout fichier ou dossier cité entre `accents graves` dans les références doit exister,
// et docs/CONTRACT.md doit suivre les exports et les événements de common/.
// Usage : node tools/check-docs.mjs   (code de sortie 1 si une référence est cassée)
// Seules les pages de référence sont contrôlées ; les journaux, demandes et consignes datées racontent le passé.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REFERENCES = ['README.md', 'AGENTS.md', 'CLAUDE.md', 'OWNERS.md', 'docs/README.md', 'docs/ARCHITECTURE.md', 'docs/REPRISE.md',
  'docs/GUIDE-CHEF.md', 'docs/STATUS.md', 'docs/PASSATION.md', 'docs/MISE-EN-LIGNE.md', 'tools/README.md', 'chef/README.md'];
// noms qui n'existent pas dans le dépôt, à dessein (fichiers d'un zip d'agent, gabarits, dossiers locaux)
const HORS_DEPOT = /^(LIVRAISON\.md|QUESTIONS\.md|PASSATION\.md|AGENT\.md|manifest\.js|game\.js|index\.js|node_modules|\/tmp\/|passation-agent|livraison-|docs\/reference)/;

// tous les fichiers et dossiers du dépôt : une référence courte (« bosses.js », « economy/wildlife.js ») vaut si un chemin se termine ainsi
const connus = [];
(function parcourir(rel) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const r = rel ? rel + '/' + e.name : e.name;
    connus.push(r);
    if (e.isDirectory()) parcourir(r);
  }
})('');
const existe = (c) => { const n = c.replace(/^(\.\.?\/)+/, '').replace(/\/$/, ''); return connus.some((k) => k === n || k.endsWith('/' + n)); };

const erreurs = [];
for (const doc of REFERENCES) {
  const abs = path.join(ROOT, doc);
  if (!fs.existsSync(abs)) { erreurs.push(`${doc} : page de référence absente`); continue; }
  fs.readFileSync(abs, 'utf8').split('\n').forEach((ligne, i) => {
    for (const m of ligne.matchAll(/`([^`\n]+)`/g)) {
      for (let cible of m[1].split(/\s+/)) {                       // « python3 tools/serve.py » : on contrôle le chemin, pas la commande
        cible = cible.replace(/[.,;:)]+$/, '');
        const chemin = /^[\w.\-]+(\/[\w.\-]+)*\/?$/.test(cible) && (/\/./.test(cible) || /\/$/.test(cible) || /\.(md|py|mjs|js|json|html|css|sh|yml|command|bat)$/.test(cible));
        if (!chemin || HORS_DEPOT.test(cible)) continue;
        if (/-N\./.test(cible) || cible === 'noe-5829/roadworld' || cible.startsWith('chef/lot-')) continue;   // gabarit, nom du dépôt ou de branche
        if (!existe(cible)) erreurs.push(`${doc}:${i + 1} : « ${cible} » n'existe pas`);
      }
    }
  });
}
// Le contrat suit le code : tout export d'un `common/*/index.js` est nommé dans CONTRACT.md ou dans l'AGENT.md du module,
// et tout événement émis par common/ est dans CONTRACT.md.
const contrat = fs.readFileSync(path.join(ROOT, 'docs/CONTRACT.md'), 'utf8');
const nomme = (texte, mot) => new RegExp('(?<![\\w:])' + mot.replace(/\$/g, '\\$') + '(?![\\w:])').test(texte);
for (const m of fs.readdirSync(path.join(ROOT, 'common'))) {
  const index = path.join(ROOT, 'common', m, 'index.js');
  if (!fs.existsSync(index)) continue;
  const notes = path.join(ROOT, 'common', m, 'AGENT.md');
  const textes = contrat + (fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8') : '');
  for (const nom of Object.keys(await import(pathToFileURL(index).href))) if (!nomme(textes, nom)) erreurs.push(`common/${m} : l'export « ${nom} » n'est décrit ni dans docs/CONTRACT.md ni dans common/${m}/AGENT.md`);
}
for (const f of connus.filter((k) => k.startsWith('common/') && k.endsWith('.js') && !k.includes('/demo/'))) {
  for (const e of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\bemit\(\s*'([a-z]+:[A-Za-z]+)'/g)) if (!nomme(contrat, e[1])) erreurs.push(`${f} : l'événement « ${e[1]} » manque dans docs/CONTRACT.md §10`);
}

for (const e of erreurs) console.log(e);
console.log(erreurs.length ? `${erreurs.length} référence(s) cassée(s)` : `documentation : ${REFERENCES.length} pages contrôlées, aucune référence cassée, contrat à jour`);
process.exit(erreurs.length ? 1 : 0);
