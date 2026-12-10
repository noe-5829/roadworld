// EXPERIMENTAL : export FBX animé non résolu (échelle mesh 100 / armature 300, peau incohérente). Les dinosaures et animaux de ferme restent statiques.
// FBX animé -> GLB (squelette et animations conservés) avec three.js (npm i three@0.160.0 à côté du script).
// Usage : node chef/fbx2glb.mjs dossier_fbx dossier_sortie   (NODE_PATH ou node_modules contenant three)
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const require = createRequire(process.env.THREE_DIR ? process.env.THREE_DIR + '/' : import.meta.url);
const base = process.env.THREE_DIR || process.cwd();
const T = await import(base + '/node_modules/three/build/three.module.js');
const { FBXLoader } = await import(base + '/node_modules/three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import(base + '/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); this.onload && this.onload({ target: this }); }); }
  readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:' + (b.type || 'application/octet-stream') + ';base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); this.onload && this.onload({ target: this }); }); } };
const [src, dst] = process.argv.slice(2); fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src).filter(x => x.endsWith('.fbx')).sort()) {
  const buf = fs.readFileSync(path.join(src, f)); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const obj = new FBXLoader().parse(ab, src + '/');
  obj.traverse(o => { if (o.isMesh) { o.frustumCulled = false; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map = null; m.needsUpdate = true; }); } });
  { let m = null, a = null; obj.traverse(o => { if (o.isSkinnedMesh) m = o; if (o.name === 'Armature') a = o; }); if (m && a && process.env.FBX_FIXARM !== '0') a.scale.copy(m.scale); }   // armature et maillage à la même échelle
  const clips = obj.animations.map(c => { c.name = c.name.replace(/^.*\|/, ''); return c; });
  const root = new T.Group(); root.name = f.replace(/\.fbx$/, ''); root.scale.setScalar(+(process.env.FBX_SCALE || 0.01)); root.add(obj);   // FBX en cm -> mètres (même taille que les OBJ)
  const glb = await new Promise((res, rej) => new GLTFExporter().parse(root, res, rej, { binary: true, animations: clips, onlyVisible: false }));
  fs.writeFileSync(path.join(dst, f.replace(/\.fbx$/, '.glb')), Buffer.from(glb));
  console.log(f, Math.round(glb.byteLength / 1024) + ' Ko', clips.length + ' animations', clips.map(c => c.name).slice(0, 6).join(','));
}
