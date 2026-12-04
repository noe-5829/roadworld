// Porté de legacy/src/js/69-easter-eggs.js (v17). Voir games/goofy/AGENT.md.
import { GS } from '../engine/shared.js';
import { $, save } from '../player/30-state.js';
import { scene } from '../render/10-rendering.js';
import { WATER, surfaceAt } from '../world/00-core.js';
import { roadX } from '../world/24-sites.js';
// ================= easter eggs : 18 œufs cachés qui rapportent de l'argent =================
// Petites gemmes dorées posées hors de la route, à des distances fixes (9 vers l'avant, 9 vers l'arrière). Aucune indication à l'écran :
// on les repère par leur scintillement. Les œufs trouvés sont gardés dans la sauvegarde (save.eggs).
const EGG_N = 18;
const eggGeo = new THREE.OctahedronGeometry(0.42, 0);
const eggMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8a410).convertSRGBToLinear ? new THREE.Color(0xe8a410).convertSRGBToLinear() : 0xe8a410 });
const eggDefs = [];
for (let i = 0; i < EGG_N; i++) {
  const dir = i % 2 ? 1 : -1, n = (i >> 1) + 1;
  const z = dir * (500 + n * 1250 + (i * 137) % 400);
  const side = (i % 4 < 2 ? 1 : -1) * (18 + (i * 29) % 46);
  eggDefs.push({ id: i, x: (typeof roadX === 'function' ? roadX(z, 0) : 0) + side, z, reward: 200 + i * 150 });
}
if (!Array.isArray(save.eggs)) save.eggs = [];
const eggFound = new Set(save.eggs);
const eggMesh = [];
for (const e of eggDefs) {
  const m = new THREE.Mesh(eggGeo, eggMat); m.visible = false; scene.add(m);
  eggMesh.push(m);
}
function paintEggs() { GS.eggsTxt = eggFound.size + '/' + EGG_N; }
paintEggs();
export function updateEggs(dt) {
  const ox = Math.round(GS.P.x / 1000) * 1000, oz = Math.round(GS.P.z / 1000) * 1000;
  for (const e of eggDefs) {
    const m = eggMesh[e.id];
    if (eggFound.has(e.id)) { m.visible = false; continue; }
    const dx = e.x - GS.P.x, dz = e.z - GS.P.z, d2 = dx * dx + dz * dz;
    m.visible = d2 < 220 * 220;
    if (!m.visible) continue;
    m.position.set(e.x - ox, Math.max(surfaceAt(e.x, e.z), WATER) + 1.4 + Math.sin(GS.time * 2 + e.id) * 0.18, e.z - oz);
    m.rotation.y = GS.time * 1.6 + e.id;
    if (d2 < 4.5 * 4.5) {
      eggFound.add(e.id); save.eggs = Array.from(eggFound); GS.saveSoon(); paintEggs();
      GS.addMoney(e.reward, 'Œuf de Pâques ' + eggFound.size + '/' + EGG_N);
      m.visible = false;
    }
  }
}
