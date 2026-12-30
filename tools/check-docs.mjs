// Contrôle de la documentation : tout fichier ou dossier cité entre `accents graves` dans les références doit exister.
// Usage : node tools/check-docs.mjs   (code de sortie 1 si une référence est cassée)
// Seules les pages de référence sont contrôlées ; les journaux, demandes et consignes datées racontent le passé.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
for (const e of erreurs) console.log(e);
console.log(erreurs.length ? `${erreurs.length} référence(s) cassée(s)` : `documentation : ${REFERENCES.length} pages contrôlées, aucune référence cassée`);
process.exit(erreurs.length ? 1 : 0);
