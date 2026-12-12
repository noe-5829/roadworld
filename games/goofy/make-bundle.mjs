// Assemble le graphe de modules de Goofy en UN fichier (bundle.js) : en HTTP/1.1 sur réseau lent, 157 requêtes avant « Jouer » coûtent ≈ 19 s
// (6 connexions par hôte × 562 ms d'aller-retour) ; assemblé : ≈ 21 requêtes et ≈ 6 s. En HTTP/2 le gain est faible (7,5 s → ≈ 6 s).
//
//   node games/goofy/make-bundle.mjs            écrit games/goofy/bundle.js + games/goofy/index.bundle.html (index.html n'est PAS modifié)
//   node games/goofy/make-bundle.mjs --debug    sans minification, avec carte des sources (bundle.js.map)
//
// Nécessite esbuild (outil de développement, pas une dépendance du jeu) : `npm i --no-save esbuild` à la racine, ou ESBUILD_DIR=<dossier contenant node_modules/esbuild>.
// À relancer après toute modification d'un module du graphe (comme make-preload.py) ; bundle.js est un fichier GÉNÉRÉ : ne pas l'éditer.
//
// Piège traité : `import.meta.url` désigne normalement le fichier d'origine ; dans un fichier assemblé il désignerait bundle.js et toutes les URL relatives
// (modèles .glb du monde, feuille de style des cascades…) se chargeraient du mauvais dossier. Chaque occurrence est donc réécrite en
// `new URL('<chemin relatif du module d'origine depuis bundle.js>', import.meta.url).href`.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), debug = process.argv.includes('--debug');
let esbuild;
try { esbuild = await import('esbuild'); } catch (e) {
  const dir = process.env.ESBUILD_DIR;
  if (dir) { try { esbuild = await import(pathToFileURL(path.join(dir, 'node_modules/esbuild/lib/main.js')).href); } catch (e2) { /* message ci-dessous */ } }
}
if (!esbuild) { console.error('esbuild introuvable : `npm i --no-save esbuild` à la racine du dépôt, ou ESBUILD_DIR=<dossier>.'); process.exit(2); }

// point d'entrée = le script module en ligne de index.html (une seule source de vérité)
const html = fs.readFileSync(path.join(here, 'index.html'), 'utf8');
const m = html.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!m) { console.error('script module en ligne introuvable dans index.html'); process.exit(3); }
const entry = m[1];

const rewriteMeta = { name: 'import-meta-url', setup(build) {
  build.onLoad({ filter: /\.js$/ }, (a) => {
    if (a.path.includes('node_modules')) return null;
    const src = fs.readFileSync(a.path, 'utf8'); if (!src.includes('import.meta.url')) return null;
    let rel = path.relative(here, a.path).split(path.sep).join('/'); if (!rel.startsWith('.')) rel = './' + rel;
    return { contents: src.split('import.meta.url').join(`new URL(${JSON.stringify(rel)}, import.meta.url).href`), loader: 'js', resolveDir: path.dirname(a.path) };
  });
} };

const t0 = Date.now(), out = path.join(here, 'bundle.js');
const r = await esbuild.build({ stdin: { contents: entry, resolveDir: here, sourcefile: 'index.html' }, bundle: true, format: 'esm', target: 'es2020', minify: !debug, sourcemap: debug ? 'external' : false,
  outfile: out, plugins: [rewriteMeta], metafile: true, legalComments: 'none', logLevel: 'warning' });
const inputs = Object.keys(r.metafile.inputs).filter((p) => p.endsWith('.js'));
const raw = fs.statSync(out).size, gz = zlib.gzipSync(fs.readFileSync(out), { level: 6 }).length;
console.log(`bundle.js : ${inputs.length} modules assemblés · ${(raw / 1024).toFixed(0)} Ko (${(gz / 1024).toFixed(0)} Ko compressé) · ${Date.now() - t0} ms${debug ? ' · sans minification' : ''}`);

// page alternative : même HTML, un seul script au lieu des liens modulepreload et du module en ligne
let alt = html.replace(/<link rel="modulepreload"[^>]*>\n?/g, '').replace(m[0], '<script type="module" src="bundle.js"></script>');
fs.writeFileSync(path.join(here, 'index.bundle.html'), alt);
console.log('index.bundle.html écrite (index.html inchangé). Pour l\'utiliser : la servir à la place de index.html dans la chaîne de fabrication.');
