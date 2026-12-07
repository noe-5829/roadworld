// Modèles GLB de la ville (Kenney : routes, maisons, nature — CC0). Chargés UNE fois par le chargeur du noyau ; chaque modèle est
// fusionné en une seule géométrie, instanciée ensuite par le pool (world/pool.js). Aucun clone d'objet : seulement des matrices.
const BASE = '../../assets/models/';
const HOUSE = 'abcdefghijklmnopqrstu'.split('').map((c) => 'buildings/building-type-' + c);
export const IDS = {
  roads: ['roads/road-straight', 'roads/road-bend', 'roads/road-crossroad', 'roads/road-intersection', 'roads/road-end', 'roads/road-straight-barrier', 'roads/road-bend-barrier',
    'roads/road-crossroad-barrier', 'roads/road-intersection-barrier', 'roads/road-end-barrier', 'roads/light-square', 'roads/construction-cone', 'roads/dumpster', 'roads/road-crossing', 'roads/traffic-light', 'roads/road-sign-stop', 'roads/road-sign-street'],
  houses: HOUSE,
  extras: ['buildings/fence-low', 'buildings/planter', 'buildings/tree-large'],
  nature: ['nature/tree_default', 'nature/tree_oak', 'nature/tree_detailed', 'nature/tree_fat', 'nature/tree_simple', 'nature/tree_pineTallA', 'nature/tree_pineTallB', 'nature/tree_pineRoundA',
    'nature/tree_pineRoundB', 'nature/tree_palm', 'nature/tree_palmTall', 'nature/tree_palmBend', 'nature/cactus_tall', 'nature/cactus_short', 'nature/plant_bush', 'nature/plant_bushLarge',
    'nature/rock_largeA', 'nature/rock_largeB', 'nature/rock_tallA', 'nature/rock_tallB', 'nature/fence_simple', 'nature/log_stack', 'nature/flower_redA', 'nature/flower_yellowA', 'nature/flower_purpleA', 'nature/grass_large', 'nature/stump_round', 'nature/log', 'nature/mushroom_redGroup'],
};
export const ALL_IDS = [].concat(IDS.roads, IDS.houses, IDS.extras, IDS.nature);
export const MANIFEST = Object.fromEntries(ALL_IDS.map((id) => [id, { type: 'gltf', url: BASE + id + '.glb' }]));
export { HOUSE };

// Teintes du projet pour les modèles « nature » (leurs couleurs d'origine sont très turquoise) : par nom de matériau.
const PAL = { leafsGreen: 0x5fb85a, leafsDark: 0x2f8a52, grass: 0x72b95c, dirt: 0x8c8579, woodBark: 0x8a5a3a, woodBarkDark: 0x6b4730, wood: 0xb98a4e, woodDark: 0x8a6a3c, woodInner: 0xe6c99a, _defaultMat: 0xf4f2e9 };
function paletteFor(id, name) { if (/rock|stone/.test(id) && name === 'grass') return 0xa9a99f; return PAL[name]; }

/** Fusionne tous les maillages d'une scène GLTF en une géométrie (positions, normales, uv, index) dans le repère du modèle. */
function mergeScene(THREE, scene, id) {
  scene.updateMatrixWorld(true);
  const pos = [], nor = [], uv = [], col = [], idx = []; let mat = null, off = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); if (n) nor.push(n.getX(i), n.getY(i), n.getZ(i)); else nor.push(0, 1, 0); if (t) uv.push(t.getX(i), t.getY(i)); else uv.push(0, 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off);
    const mc = o.material && o.material.color ? o.material.color.clone() : new THREE.Color(1, 1, 1), vc = g.attributes.color;
    if (o.material && !o.material.map) { const h = paletteFor(id, o.material.name); if (h !== undefined) mc.set(h); mc.convertSRGBToLinear(); }   // teintes du projet (sRGB → linéaire)      // couleur de matériau cuite dans les sommets (les modèles « nature » n'ont pas de texture)
    for (let i = 0; i < p.count; i++) col.push(mc.r * (vc ? vc.getX(i) : 1), mc.g * (vc ? vc.getY(i) : 1), mc.b * (vc ? vc.getZ(i) : 1));
    off += p.count; if (!mat || (!mat.map && o.material && o.material.map)) mat = o.material; g.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { geo, mat };
}

/** Construit la table des modèles prêts à instancier : { geo, mat, w, h, d, cx, cz, tris }. */
export function buildAssets(ctx) {
  const THREE = ctx.THREE, table = new Map(), mats = new Map();
  let ok = 0;
  for (const id of ALL_IDS) {
    const v = ctx.loader.get(id); if (!v) continue;
    const { geo, mat } = mergeScene(THREE, v.scene, id);
    const map = mat && mat.map ? mat.map : null; let m = mats.get(map);
    if (!m) { m = new THREE.MeshLambertMaterial({ map, vertexColors: true }); mats.set(map, m); }
    const b = geo.boundingBox;
    table.set(id, { id, geo, mat: m, w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z, cx: (b.max.x + b.min.x) / 2, cz: (b.max.z + b.min.z) / 2, tris: geo.index.count / 3 });
    ok++;
  }
  return { ok, total: ALL_IDS.length, get: (id) => table.get(id) || null, has: (id) => table.has(id) };
}
