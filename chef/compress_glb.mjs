#!/usr/bin/env node
// Compression SANS PERTE des .glb (EXT_meshopt_compression, sans filtre) — outil du chef, NE REMPLACE RIEN par défaut.
// Usage : node chef/compress_glb.mjs [dossier] [--out dossier] [--apply]     Dépendance (hors dépôt) : npm i meshoptimizer
// Seuls les octets des bufferViews de géométrie/animation sont encodés ; UV, textures (externes comprises), matériaux, nœuds : inchangés.
// Chaque bloc encodé est aussitôt redécodé et comparé octet par octet ; au moindre écart le bloc reste non compressé.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const args = process.argv.slice(2), oi = args.indexOf('--out');
const apply = args.includes('--apply');
const out = resolve(oi >= 0 ? args[oi + 1] : '/tmp/glb-meshopt');
const src = resolve(args.find((a, i) => !a.startsWith('--') && (oi < 0 || i !== oi + 1)) || 'assets');
const walk = (p, a = []) => { statSync(p).isDirectory() ? readdirSync(p).forEach(f => walk(join(p, f), a)) : p.endsWith('.glb') && a.push(p); return a; };
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const pad = (n) => (4 - (n % 4)) % 4;

function compress(file) {
  const raw = readFileSync(file);
  const jl = raw.readUInt32LE(12), json = JSON.parse(raw.subarray(20, 20 + jl).toString('utf8'));
  if ((json.extensionsUsed || []).includes('EXT_meshopt_compression') || (json.buffers || []).length !== 1 || json.buffers[0].uri) return null;
  const bin = raw.subarray(20 + jl + 8);
  const indices = new Set();
  for (const m of json.meshes || []) for (const p of m.primitives) if (p.indices !== undefined) indices.add(json.accessors[p.indices].bufferView);
  const use = new Map();
  for (const a of json.accessors || []) if (a.bufferView !== undefined) use.set(a.bufferView, a);
  const chunks = [], views = json.bufferViews || [];
  let off = 0, fallback = 0, done = 0;
  const push = (b) => { const at = off; chunks.push(b, Buffer.alloc(pad(b.length))); off += b.length + pad(b.length); return at; };
  views.forEach((v, i) => {
    const data = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), a = use.get(i);
    if (a) {
      const idx = indices.has(i), stride = idx ? SIZE[a.componentType] : (v.byteStride || SIZE[a.componentType] * N[a.type]);
      const mode = idx ? 'INDICES' : 'ATTRIBUTES', count = v.byteLength / stride;
      if (Number.isInteger(count) && count > 0 && (idx ? stride === 2 || stride === 4 : stride % 4 === 0 && stride <= 256)) {
        const enc = Buffer.from(MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode));
        const back = Buffer.alloc(v.byteLength); MeshoptDecoder.decodeGltfBuffer(back, count, stride, enc, mode);
        if (back.equals(data) && enc.length < data.length) {
          v.extensions = { ...v.extensions, EXT_meshopt_compression: { buffer: 0, byteOffset: push(enc), byteLength: enc.length, byteStride: stride, count, mode } };
          v.buffer = 1; v.byteOffset = fallback; fallback += v.byteLength + pad(v.byteLength); done++; return;
        }
      }
    }
    v.buffer = 0; v.byteOffset = push(data);
  });
  if (!done) return null;
  json.buffers = [{ byteLength: off }, { byteLength: fallback, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) json[k] = [...(json[k] || []), 'EXT_meshopt_compression'];
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc(pad(j.length), 0x20)]);
  const b = Buffer.concat(chunks), head = Buffer.alloc(20), bh = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + b.length, 8); head.writeUInt32LE(j.length, 12); head.write('JSON', 16);
  bh.writeUInt32LE(b.length, 0); bh.write('BIN\0', 4);
  const res = Buffer.concat([head, j, bh, b]);
  return res.length < raw.length ? res : null;
}

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
let before = 0, after = 0, n = 0, kept = 0;
for (const f of walk(src)) {
  const size = statSync(f).size; let buf = null;
  try { buf = compress(f); } catch (e) { console.error('ÉCHEC (original gardé)', f, e.message); }
  before += size;
  if (!buf) { after += size; kept++; continue; }
  const dest = apply ? f : join(out, relative(src, f));
  mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, buf);
  after += buf.length; n++;
}
console.log(`${n} compressés, ${kept} gardés tels quels : ${(before / 1e6).toFixed(1)} Mo → ${(after / 1e6).toFixed(1)} Mo (${(100 * after / Math.max(before, 1)).toFixed(0)} %)${apply ? ' [écrasés]' : ' [dans ' + out + ']'}`);
