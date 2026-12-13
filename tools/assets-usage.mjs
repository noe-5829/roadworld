// Combien de modèles de assets/bibliotheque/ le code utilise-t-il vraiment ? (suivi de l'adoption des assets)
// Usage : node tools/assets-usage.mjs        → tableau par dossier ; code de sortie 0 (information, pas un blocage)
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const lib = path.join(ROOT, 'assets/bibliotheque');
const walk = (d, out = []) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', '.git', 'assets', 'portable', 'tools', 'docs'].includes(f.name)) continue; const p = path.join(d, f.name); f.isDirectory() ? walk(p, out) : /\.(js|mjs|html|json)$/.test(f.name) && out.push(p); } return out; };
const code = [...walk(path.join(ROOT, 'games')), ...walk(path.join(ROOT, 'common'))].map((p) => [p, fs.readFileSync(p, 'utf8')]);
const utilises = fs.existsSync(path.join(lib, 'utilises.txt')) ? fs.readFileSync(path.join(lib, 'utilises.txt'), 'utf8') : '';
let total = 0, used = 0;
for (const dir of fs.readdirSync(lib, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const files = fs.readdirSync(path.join(lib, dir.name)).filter((f) => f.endsWith('.glb'));
  const blob = code.map((c) => c[1]).join('\n') + utilises;
  const prefix = blob.includes(`bibliotheque/${dir.name}/`);
  const whole = files.filter((f) => blob.includes(`bibliotheque/${dir.name}/${f}`));
  const n = prefix && whole.length === 0 ? files.length : whole.length;
  total += files.length; used += n;
  const users = [...new Set(code.filter((c) => c[1].includes(`bibliotheque/${dir.name}/`)).map((c) => path.relative(ROOT, c[0]).split('/').slice(0, 2).join('/')))];
  console.log(`${dir.name.padEnd(26)} ${String(n).padStart(3)} / ${String(files.length).padStart(3)} modèles utilisés  ${users.join(', ')}`);
}
console.log(`TOTAL ${used} / ${total} (${Math.round(100 * used / total)} %)`);
