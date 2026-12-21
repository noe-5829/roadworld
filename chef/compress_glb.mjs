#!/usr/bin/env node
// Compression des .glb (meshopt + quantification) — outil du chef, NE REMPLACE RIEN par défaut.
// Usage : node chef/compress_glb.mjs <dossier-ou-fichier> [--out dossier] [--apply] [--limit N]
//   sans --apply : écrit les fichiers compressés dans --out (défaut /tmp/glb-meshopt) et affiche le gain ;
//   avec --apply : écrase les .glb d'origine (à ne faire qu'APRÈS avoir branché MeshoptDecoder, voir docs/PERFORMANCE.md).
// Dépendances (hors dépôt) : npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
import { readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, dedup, prune } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n), val = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const src = resolve(args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--out' && args[args.indexOf(a) - 1] !== '--limit') || 'assets');
const out = resolve(val('--out', '/tmp/glb-meshopt')), apply = flag('--apply'), limit = +val('--limit', 1e9);

function walk(p, acc = []) {
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), acc);
  else if (p.endsWith('.glb')) acc.push(p);
  return acc;
}

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
let before = 0, after = 0, n = 0;
for (const f of walk(src).slice(0, limit)) {
  const b = statSync(f).size;
  try {
    const doc = await io.read(f);
    await doc.transform(dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const buf = await io.writeBinary(doc);
    const dest = apply ? f : join(out, relative(dirname(src) === src ? src : src, f));
    mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, buf);
    before += b; after += buf.length; n++;
  } catch (e) { console.error('ÉCHEC', f, e.message); }
}
console.log(`${n} fichier(s) : ${(before / 1e6).toFixed(1)} Mo → ${(after / 1e6).toFixed(1)} Mo (${(100 * after / Math.max(before, 1)).toFixed(0)} %)${apply ? ' [écrasés]' : ' [dans ' + out + ']'}`);
