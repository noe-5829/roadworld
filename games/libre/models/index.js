// Chargement unique des modèles GLB puis conversion en « gabarits » pour le constructeur de cellules.
// Chaque GLB est lu une seule fois (ctx.loader, mis en cache) ; ses triangles sont mis à l'échelle, et la couleur de la palette Kenney
// (colormap.png, une case de couleur unie par face) est cuite dans les sommets : un gabarit se fusionne alors dans la géométrie de
// la cellule (MeshBuilder.add) → toute la ville et la nature d'une cellule restent dans le MÊME appel de rendu que le relief.
// Si un fichier manque ou échoue, le jeu garde son modèle de secours construit en code (voir cities/ et vegetation/).
import { MODELS } from './catalog.js';

const BASE = new URL('../../../assets/models/', import.meta.url).href;
const lin1 = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

/** @returns {{ ready:boolean, loaded:number, load(onProgress?:Function):Promise<void>, get(name:string):object|null, has(name:string):boolean }} */
export function createModels(ctx) {
  const THREE = ctx.THREE, loader = ctx.loader;
  const templates = new Map(), pixels = new Map();
  const api = { ready: false, loaded: 0, errors: [], get: (n) => templates.get(n) || null, has: (n) => templates.has(n) };

  const manifest = {};
  for (const [name, [pack, file]] of Object.entries(MODELS)) manifest[pack + '/' + file] = { type: 'gltf', url: pack + '/' + file + '.glb' };
  loader.register(manifest, BASE);

  function palette(map) {                                   // pixels de la palette (lus une fois par texture)
    if (!map || !map.image) return null;
    let p = pixels.get(map);
    if (!p) {
      const img = map.image, w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
      try {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
        p = { w, h, d: g.getImageData(0, 0, w, h).data };
      } catch (e) { p = { w: 0, h: 0, d: null }; }
      pixels.set(map, p);
    }
    return p.d ? p : null;
  }

  function bake(name, scene, scale) {
    scene.updateMatrixWorld(true);
    const P = [], Nn = [], C = [];
    const v = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3();
    scene.traverse((m) => {
      if (!m.isMesh || !m.geometry) return;
      const g = m.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      nm.getNormalMatrix(m.matrixWorld);
      const groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
      for (const gr of groups) {
        const mat = mats[gr.materialIndex] || mats[0], pal = palette(mat.map), col = mat.color || { r: 1, g: 1, b: 1 };
        for (let k = gr.start; k < gr.start + gr.count; k++) {
          const i = idx ? idx.getX(k) : k;
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).multiplyScalar(scale);
          P.push(v.x, v.y, v.z);
          if (nor) nv.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); else nv.set(0, 1, 0);
          Nn.push(nv.x, nv.y, nv.z);
          let r = col.r, gg = col.g, b = col.b;
          if (pal && uv) {
            const x = Math.min(pal.w - 1, Math.max(0, Math.floor(uv.getX(i) * pal.w))), y = Math.min(pal.h - 1, Math.max(0, Math.floor(uv.getY(i) * pal.h))), o = (y * pal.w + x) * 4;
            r *= lin1(pal.d[o]); gg *= lin1(pal.d[o + 1]); b *= lin1(pal.d[o + 2]);
          }
          C.push(r, gg, b);
        }
      }
    });
    const n = P.length / 3;
    if (!n) return null;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
    const lift = -y0;                                        // le pied du modèle est posé sur y = 0
    for (let i = 1; i < P.length; i += 3) P[i] += lift;
    return { name, n, pos: new Float32Array(P), nor: new Float32Array(Nn), col: new Float32Array(C), w: x1 - x0, h: y1 - y0, d: z1 - z0, r: Math.max(x1 - x0, z1 - z0) / 2, tris: n / 3 };
  }

  /** Charge tous les modèles (4 à la fois), puis les convertit. Les échecs sont listés dans api.errors ; les modèles qui ont réussi restent utilisables. */
  api.load = async (onProgress) => {
    const ids = Object.values(MODELS).map(([p, f]) => p + '/' + f);
    try { await loader.load(ids, onProgress); } catch (e) { api.errors.push(String(e.message || e)); }
    let n = 0;
    for (const [name, [pack, file, scale]] of Object.entries(MODELS)) {
      const v = loader.get(pack + '/' + file);
      if (!v || !v.scene) continue;
      try { const t = bake(name, v.scene, scale); if (t) { templates.set(name, t); n++; } } catch (e) { api.errors.push(name + ' : ' + (e.message || e)); }
      if ((n & 15) === 15) await new Promise((r) => setTimeout(r, 0));
    }
    api.loaded = n; api.ready = n > 0;
  };
  return api;
}
