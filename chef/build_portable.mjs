// Version « double-clic » : dossier portable/ qui marche en ouvrant index.html depuis le disque (file://), sans serveur, sans internet.
// Chrome interdit les modules ES, fetch/XHR et les textures WebGL sur file:// ; on contourne :
//  1) chaque page est empaquetée par esbuild en un script classique (IIFE) ;
//  2) les modèles .glb, textures et .json sont embarqués en base64 (rw-pack.js) et servis par un petit shim (rw-shim.js) ;
//  3) import.meta.url est remplacé par l'adresse d'origine du fichier sous la racine portable.
// Usage : node chef/build_portable.mjs   (après chef/build_root.py)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let esbuild; for (const p of ['esbuild', '/opt/npm-tools/node_modules/esbuild']) { try { esbuild = require(p); break; } catch (e) { /* suivant */ } }
if (!esbuild) { console.error('esbuild introuvable (npm i -g esbuild)'); process.exit(1); }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'portable');
const pre = JSON.parse(fs.readFileSync(path.join(ROOT, 'precache.json'), 'utf8'));
fs.rmSync(OUT, { recursive: true, force: true });
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const put = (r, data) => { const d = path.join(OUT, r); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, data); };

// 1) fichiers statiques : tout sauf .js (empaquetés), .html (réécrits), .glb/.json/.txt (dans le pack)
const PACK_EXT = new Set(['.glb', '.json', '.bin']);
const pack = {};
const KEEP_JS_DIRS = ['vendor/'];                       // scripts classiques servis tels quels
for (const f of pre.files) {
  if (f.endsWith('/') || f.endsWith('.html') || f === 'manifest.webmanifest' || f === 'offline.js' || f.endsWith('.webmanifest')) continue;
  const ext = path.extname(f).toLowerCase(); const abs = path.join(ROOT, f); if (!fs.existsSync(abs)) continue;
  if (PACK_EXT.has(ext)) { pack[f] = fs.readFileSync(abs).toString('base64'); continue; }
  if (ext === '.js') { if (KEEP_JS_DIRS.some((d) => f.startsWith(d))) put(f, fs.readFileSync(abs)); continue; }
  put(f, fs.readFileSync(abs));
  if (ext === '.png') pack[f] = fs.readFileSync(abs).toString('base64');   // textures WebGL : data: URL (sinon « tainted » sur file://)
}
// vendor/three (GLTFLoader…) : chargé par balise <script> à l'exécution
for (const f of fs.readdirSync(path.join(ROOT, 'vendor/three'))) put('vendor/three/' + f, fs.readFileSync(path.join(ROOT, 'vendor/three', f)));

// 2) pack + shim
const names = Object.keys(pack).sort();
put('rw-pack.js', 'window.__RW_PACK={' + names.map((n) => JSON.stringify(n) + ':' + JSON.stringify(pack[n])).join(',\n') + '};\n');
put('rw-shim.js', fs.readFileSync(path.join(ROOT, 'chef', 'portable-shim.js'), 'utf8'));

// 3) import.meta.url → adresse d'origine sous la racine portable
const metaPlugin = { name: 'meta-url', setup(b) { b.onLoad({ filter: /\.js$/ }, (a) => {
  let s = fs.readFileSync(a.path, 'utf8');
  if (s.includes('import.meta.url')) s = s.replaceAll('import.meta.url', '(window.__RW_BASE+' + JSON.stringify(rel(a.path)) + ')');
  return { contents: s, loader: 'js', resolveDir: path.dirname(a.path) };
}); } };

// 4) pages
const pages = pre.files.filter((f) => f.endsWith('.html') && !f.startsWith('menu/index-racine'));
let n = 0, withPack = 0;
for (const page of pages) {
  const dir = path.dirname(page) === '.' ? '' : path.dirname(page);
  const depth = dir ? dir.split('/').length : 0, up = '../'.repeat(depth);
  let html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const bundles = [];
  const bundleOf = async (entryText, label) => {
    const name = `rw-${label}.${(n++).toString(36)}.js`;
    const entry = path.join(ROOT, dir, '.portable-entry.js'); fs.writeFileSync(entry, entryText);
    try { await esbuild.build({ entryPoints: [entry], bundle: true, format: 'iife', target: 'es2020', outfile: path.join(OUT, dir, name), plugins: [metaPlugin], logLevel: 'error', legalComments: 'none' }); }
    finally { fs.rmSync(entry, { force: true }); }
    return name;
  };
  const jobs = [];
  html = html.replace(/<script\s+type="module"(?:\s+src="([^"]+)")?\s*>([\s\S]*?)<\/script>/g, (m, src, body) => { const i = jobs.length; jobs.push({ src, body }); return `@@MOD${i}@@`; });
  for (let i = 0; i < jobs.length; i++) {
    const { src, body } = jobs[i];
    const text = src ? `import ${JSON.stringify(src.startsWith('.') || src.startsWith('/') ? src : './' + src)};` : body;
    const name = await bundleOf(text, path.basename(page, '.html'));
    html = html.replace(`@@MOD${i}@@`, `<script src="${name}"></script>`);
  }
  const needsPack = jobs.length > 0 && page.startsWith('games/');
  if (needsPack) withPack++;
  // adresses : dossiers → index.html (file:// ne le fait pas seul), pas de service worker / manifeste / offline
  html = html.replace(/href="((?:\.\.?\/)*(?:menu|games\/[a-z_]+)?\/?)"/g, (m, h) => /^(\.\.?\/|games\/|menu\/)/.test(h) || h === '' ? `href="${h}${h.endsWith('/') || h === '' ? 'index.html' : ''}"` : m);
  html = html.replace(/<link rel="(?:manifest|preload|modulepreload)"[^>]*>\s*/g, '');
  html = html.replace(/<script[^>]*offline\.js[^>]*><\/script>\s*/g, '');
  html = html.replace(/<button[^>]*id="(?:offline|zip|cancel)-btn"[\s\S]*?<\/button>\s*/g, '');   // boutons de téléchargement : sans objet dans la copie locale
  const head = `<script>window.__RW_BASE=new URL(${JSON.stringify(up || './')},location.href).href;</script>\n<script src="${up}rw-shim.js"></script>\n` + (needsPack ? `<script src="${up}rw-pack.js"></script>\n` : '');
  html = html.replace(/<head>/, '<head>\n' + head);
  put(page, html);
}
// accueil : le menu de la racine sert de index.html ; lisez-moi
put('LISEZ-MOI.txt', 'Road World — version à jouer sans internet\n\nDouble-clique sur index.html (dans Chrome, Edge, Firefox ou Safari). Rien à installer, aucun serveur.\nLes jeux se lancent depuis le menu. Tes sauvegardes restent dans le navigateur.\n');
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
const all = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(path.join(d, e.name)) : all.push(rel(path.join(d, e.name)).replace(/^portable\//, '')); })(OUT);
fs.writeFileSync(path.join(OUT, 'files.json'), JSON.stringify(all.filter((f) => f !== 'files.json').sort()));
console.log(`portable/ prêt : ${all.length} fichiers, ${(size(OUT) / 1048576).toFixed(1)} Mo, ${pages.length} pages, ${Object.keys(pack).length} fichiers embarqués`);
