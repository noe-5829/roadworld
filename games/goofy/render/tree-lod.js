// Arbres simplifiés au-delà des chunks voisins (budget de rendu : 350 appels, ~1 M de triangles, PC modeste).
// Le monde (games/goofy/world/) n'est pas modifié : on remplace seulement la géométrie des meshes instanciés de chaque chunk, d'ici.
// Un tronc et une ou deux formes suffisent à distance : 5 à 10 fois moins de triangles.
import { GS } from '../engine/shared.js';
import { CH, clamp } from '../world/00-core.js';
import { GEO } from '../world/21-models.js';
import { chunks } from '../world/22-chunks.js';

const BROWN = [0.3, 0.2, 0.12], LEAF = [0.14, 0.4, 0.18], LEAF2 = [0.22, 0.5, 0.2];
const TR = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const SC = (x, y, z, sx, sy, sz) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
// même recette que la v17 (couleur de sommet éclaircie avec la hauteur), version réduite
function build(parts, H) {
  const pos = [], col = [];
  for (const q of parts) {
    const g = q.geo.index ? q.geo.toNonIndexed() : q.geo; g.applyMatrix4(q.m);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i), k = 0.62 + 0.55 * clamp(y / H, 0, 1);
      pos.push(a.getX(i), y, a.getZ(i)); col.push(q.c[0] * k, q.c[1] * k, q.c[2] * k);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
const trunk = (r0, r1, h, c) => ({ geo: new THREE.CylinderGeometry(r0, r1, h, 5), m: TR(0, h / 2, 0), c });
const cone = (r, h, y, c) => ({ geo: new THREE.ConeGeometry(r, h, 6), m: TR(0, y, 0), c });
const blob = (r, y, c, sy) => ({ geo: new THREE.IcosahedronGeometry(r, 0), m: SC(0, y, 0, 1, sy, 1), c });
const FAR = {
  pine: build([trunk(0.35, 0.42, 3, BROWN), cone(3.0, 5.6, 4.4, LEAF), cone(1.9, 5.0, 7.4, LEAF)], 10.3),
  snowpine: build([trunk(0.35, 0.42, 3, BROWN), cone(2.3, 5.2, 4.8, [0.78, 0.86, 0.84]), cone(1.5, 4.8, 7.8, [0.92, 0.96, 0.97])], 10.3),
  oak: build([trunk(0.4, 0.55, 3.6, BROWN), blob(3.6, 6.1, LEAF2, 0.95)], 9.7),
  birch: build([trunk(0.25, 0.3, 5.2, [0.88, 0.87, 0.8]), blob(2.6, 6.3, [0.3, 0.46, 0.14], 1.1)], 8.6),
  jungle: build([trunk(0.6, 0.85, 11, BROWN), blob(5.2, 11.6, [0.1, 0.45, 0.12], 0.6)], 14),
  acacia: build([trunk(0.3, 0.4, 5.5, BROWN), blob(4.2, 5.9, [0.42, 0.5, 0.18], 0.3)], 7),
  willow: build([trunk(0.4, 0.65, 4.2, [0.28, 0.2, 0.14]), blob(4, 5.4, [0.2, 0.36, 0.15], 0.6)], 8),
};
FAR.bush = FAR.oak;                                       // les buissons réutilisent le chêne

let acc = 0;
export function updateTreeLod(dt) {
  acc += dt; if (acc < 0.3) return; acc = 0;
  const pcx = Math.floor(GS.P.x / CH), pcz = Math.floor(GS.P.z / CH);
  for (const c of chunks.values()) {
    const dd = Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz));
    for (const o of c.group.children) {
      const k = o.userData && o.userData.kind, f = k && FAR[k];
      if (!f) continue;
      const g = dd >= 2 ? f : GEO[k];
      if (g && o.geometry !== g) o.geometry = g;
      // lot perf (agent 9) : au-delà des chunks voisins on ne dessine qu'une part des arbres (l'ordre des instances est aléatoire)
      if (o.isInstancedMesh) {
        const full = o.userData.fullCount === undefined ? (o.userData.fullCount = o.count) : o.userData.fullCount;
        o.count = Math.ceil(full * (k === 'bush' ? (dd >= 2 ? 0.4 : dd === 1 ? 0.7 : 1) : (dd >= 4 ? 0.35 : dd === 3 ? 0.5 : dd === 2 ? 0.75 : 1)));
      }
    }
  }
}
