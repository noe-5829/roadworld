#!/usr/bin/env node
// Vérifie les règles d'architecture de Road World (aucune dépendance, Node ≥ 18) :
//   1. un dossier n'importe un AUTRE dossier de common/ que par son index.js (jamais un fichier interne) ;
//   2. les dossiers de jeux (games/*, menu/) ne sont importés par personne (sauf le jeu par sa propre page : ./game.js) ;
//   3. pas de localStorage / sessionStorage hors de common/core/ ;
//   4. aucun fichier .js de plus de 600 lignes (signalé : avertissement) ;
//   5. THREE est la seule globale : pas d'écriture sur window.* (hors lecture de window.THREE) ni de var globale évidente.
// Usage : node tools/check-imports.mjs [dossier-racine]      Code de sortie 1 s'il y a des ERREURS (les avertissements ne comptent pas).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..'));
const SCAN = ['common', 'games', 'menu', 'tools'];
const SKIP_DIRS = new Set(['node_modules', 'vendor', '.git', 'legacy']);
const MAX_LINES = 600;
const errors = [], warnings = [];
const err = (f, n, m) => errors.push(`${f}${n ? ':' + n : ''}  ${m}`);
const warn = (f, n, m) => warnings.push(`${f}${n ? ':' + n : ''}  ${m}`);

function walk(dir, out = []) {
  let names; try { names = readdirSync(dir); } catch { return out; }
  for (const n of names) {
    if (SKIP_DIRS.has(n) || n.startsWith('.')) continue;
    const p = join(dir, n); const st = statSync(p);
    if (st.isDirectory()) walk(p, out); else if (/\.(js|mjs|html)$/.test(n)) out.push(p);
  }
  return out;
}

/** Premier niveau « module » d'un chemin relatif à la racine : common/core, games/libre, menu… */
function moduleOf(rel) {
  const parts = rel.split('/');
  if (parts[0] === 'common' || parts[0] === 'games') return parts.slice(0, 2).join('/');
  return parts[0];
}

const importRe = /(?:^|[\s;])(?:import\s+(?:[^'"()]*?\s+from\s+)?|export\s+[^'"()]*?\s+from\s+|import\s*\()\s*['"]([^'"]+)['"]/gm;

for (const base of SCAN) {
  for (const file of walk(join(ROOT, base))) {
    const rel = relative(ROOT, file).split(sep).join('/');
    let src = readFileSync(file, 'utf8');
    if (file.endsWith('.html')) {   // pages HTML : seuls les <script type="module"> en ligne sont analysés (lignes conservées)
      const keep = []; const re = /<script\b[^>]*type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi; let mm;
      let out = ''; let last = 0;
      while ((mm = re.exec(src))) { out += src.slice(last, mm.index + mm[0].indexOf(mm[1])).replace(/[^\n]/g, ' ') + mm[1]; last = mm.index + mm[0].indexOf(mm[1]) + mm[1].length; }
      src = out + src.slice(last).replace(/[^\n]/g, ' ');
      if (!/\S/.test(src)) continue;
    }
    const lines = src.split('\n');
    const mod = moduleOf(rel);
    if (lines.length > MAX_LINES) warn(rel, 0, `${lines.length} lignes (> ${MAX_LINES}) : découpe ce fichier`);

    // Code sans commentaires de ligne ni blocs, pour ne pas signaler du texte de documentation.
    const code = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
    const codeLines = code.split('\n');

    // 1 & 2 : imports
    let m; importRe.lastIndex = 0;
    while ((m = importRe.exec(code))) {
      const spec = m[1];
      if (!spec.startsWith('.')) continue;                                  // import de paquet : hors sujet ici
      const line = code.slice(0, m.index).split('\n').length + (m[0].startsWith('\n') ? 1 : 0);
      const target = relative(ROOT, resolve(dirname(file), spec)).split(sep).join('/');
      if (target.startsWith('..')) { err(rel, line, `import hors du dépôt : ${spec}`); continue; }
      const tmod = moduleOf(target);
      if (tmod === mod) continue;                                           // même dossier : libre
      if (/^(vendor|assets|docs)\b/.test(target)) continue;
      if (tmod.startsWith('games/')) { err(rel, line, `import d'un dossier de jeu (${tmod}) : personne n'importe un jeu`); continue; }
      if (tmod.startsWith('common/')) {
        if (target !== tmod + '/index.js' && target !== tmod) err(rel, line, `import interne de ${tmod} : passe par ${tmod}/index.js (reçu : ${spec})`);
      } else if (tmod === 'menu' || tmod === 'tools') err(rel, line, `import de ${tmod} : interdit`);
    }

    // 3 : stockage navigateur
    if (!rel.startsWith('common/core/') && !rel.startsWith('tools/')) {
      codeLines.forEach((l, i) => { if (/\b(localStorage|sessionStorage|indexedDB)\b/.test(l)) err(rel, i + 1, 'accès direct au stockage du navigateur : passe par ctx.save / ctx.settings'); });
    }

    // 5 : globales (tolérant : on cherche les écritures évidentes)
    if (!rel.startsWith('tools/') && !/\/demo\//.test(rel)) { // les pages de démo (common/*/demo/) peuvent exposer un crochet de test
      codeLines.forEach((l, i) => {
        if (/\bwindow\.(?!THREE\b)[A-Za-z_$][\w$]*\s*=[^=]/.test(l)) err(rel, i + 1, 'écriture sur window : la seule globale du projet est THREE');
        if (/\bglobalThis\.[A-Za-z_$][\w$]*\s*=[^=]/.test(l)) err(rel, i + 1, 'écriture sur globalThis');
      });
      if (!rel.startsWith('games/') && !rel.startsWith('menu/') && /^\s*(var|let|const|function)\s/m.test(code) && !/\b(import|export)\b/.test(code)) {
        warn(rel, 0, 'ce fichier n\'est pas un module ES (ni import ni export) : ses déclarations seraient globales');
      }
    }
  }
}

const fmt = (t, list) => list.length ? `${t} (${list.length})\n  ` + list.join('\n  ') + '\n' : '';
console.log(fmt('AVERTISSEMENTS', warnings) + fmt('ERREURS', errors) || '');
if (!errors.length) console.log('check-imports : OK' + (warnings.length ? ' (avec avertissements)' : ''));
process.exit(errors.length ? 1 : 0);
