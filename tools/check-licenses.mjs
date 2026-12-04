#!/usr/bin/env node
// Vérifie que chaque fichier de assets/ est couvert par assets/licenses/SOURCES-ET-LICENCES.md.
// Règle de couverture : le chemin du fichier (ou un dossier parent, ou son nom de fichier) apparaît dans le tableau,
// dans la colonne « Utilisée dans » ou « Ressource » — par exemple « assets/models/vehicles/ » ou « sedan.glb ».
// Les fichiers générés (README, .gitkeep, dossiers licenses/) sont ignorés. Aucune dépendance (Node ≥ 18).
// Usage : node tools/check-licenses.mjs [dossier-racine]      Code de sortie 1 s'il manque une licence.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..'));
const ASSETS = join(ROOT, 'assets');
const FILE = join(ASSETS, 'licenses', 'SOURCES-ET-LICENCES.md');
if (!existsSync(FILE)) { console.error('check-licenses : assets/licenses/SOURCES-ET-LICENCES.md introuvable'); process.exit(1); }

const doc = readFileSync(FILE, 'utf8');
const rows = doc.split('\n').filter((l) => l.trim().startsWith('|') && !/^\|\s*-/.test(l.trim()) && !/^\|\s*Ressource\s*\|/i.test(l.trim()));
const text = rows.join('\n').toLowerCase();
const IGNORE = (n) => n.startsWith('.') || /^readme(\.md)?$/i.test(n) || n === 'licenses';

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const n of readdirSync(dir)) {
    if (IGNORE(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

const missing = [];
for (const f of walk(ASSETS)) {
  const rel = relative(ROOT, f).split(sep).join('/');
  const parts = rel.split('/');
  const candidates = [rel, basename(rel), basename(rel, rel.slice(rel.lastIndexOf('.')))];
  for (let i = parts.length - 1; i >= 2; i--) candidates.push(parts.slice(0, i).join('/') + '/', parts.slice(0, i).join('/'));
  if (!candidates.some((c) => c && text.includes(c.toLowerCase()))) missing.push(rel);
}
if (missing.length) {
  console.log(`Fichiers sans licence inscrite (${missing.length}) :\n  ` + missing.join('\n  '));
  console.log('\nAjoute une ligne par ressource dans assets/licenses/SOURCES-ET-LICENCES.md (nom, auteur, licence, URL, « Utilisée dans » avec le chemin du dossier ou du fichier).');
  process.exit(1);
}
console.log('check-licenses : OK (' + walk(ASSETS).length + ' fichier(s) vérifié(s))');
