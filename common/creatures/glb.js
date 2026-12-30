// Créatures de la BIBLIOTHÈQUE (modèles Quaternius, CC0) : les 12 animaux animés du pack « Ultimate Animated Animals » (squelette, 12–13 animations
// conservées : Idle, Walk, Gallop, Eating, Attack, HitReact, Death…). Même interface que createCreature (group, play, setSpeed, update, face, damage, kill,
// zones de touche, niveau de détail…) : wildlife.js, combat.js et le reste fonctionnent sans changement.
// CHARGEMENT PARESSEUX et non bloquant : un modèle (~2 Mo) n'est lu qu'au premier besoin ; en attendant, createCreature('lib_cow') lève une erreur claire,
// donc le jeu appelle loadLibrary(THREE, ['lib_cow']) (promesse) puis demande l'animal quand isLoaded() est vrai.
//   await loadLibrary(THREE, ['lib_cow', 'lib_deer']);   const cow = createCreature('lib_cow', { THREE });
// Un animal à squelette ne s'instancie pas (Three r128) : il coûte 4 à 8 appels de rendu ; le jeu limite leur nombre (wildlife : maxActive) et le niveau de
// détail fige l'animation loin de la caméra puis masque l'animal.
// Les chemins sont écrits en entier (assets/bibliotheque/…) pour que le précache hors connexion les trouve.
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * Espèces de la bibliothèque. len = longueur cible (m, museau → croupe), walk/run = vitesses (m/s) auxquelles les animations Walk/Gallop sont naturelles,
 * legacy = nom d'espèce de Goofy v17 (récompenses), behaves = tempérament de wildlife.js (BEHAVIOUR), biomes = biomes du module.
 */
export const LIBRARY = {
  lib_cow:         { name: 'Vache', file: 'assets/bibliotheque/animaux-animes/Cow.glb', len: 2.3, walk: 1.1, run: 6, hp: 110, mass: 600, graze: true, behaves: 'cow', biomes: ['plains'], legacy: 'cow' },
  lib_bull:        { name: 'Taureau', file: 'assets/bibliotheque/animaux-animes/Bull.glb', len: 2.6, walk: 1.2, run: 7, hp: 170, mass: 900, graze: true, behaves: 'cow', biomes: ['plains'], legacy: 'bull' },
  lib_deer:        { name: 'Cerf', file: 'assets/bibliotheque/animaux-animes/Deer.glb', len: 1.9, walk: 1.5, run: 9, hp: 45, mass: 90, graze: true, behaves: 'deer', biomes: ['taiga', 'birch'], legacy: 'deer' },
  lib_stag:        { name: 'Cerf majestueux', file: 'assets/bibliotheque/animaux-animes/Stag.glb', len: 2.2, walk: 1.5, run: 9, hp: 70, mass: 160, graze: true, behaves: 'deer', biomes: ['taiga', 'birch'], legacy: 'stag' },
  lib_horse:       { name: 'Cheval', file: 'assets/bibliotheque/animaux-animes/Horse.glb', len: 2.5, walk: 1.6, run: 9, hp: 100, mass: 450, graze: true, behaves: 'deer', biomes: ['plains'], legacy: 'horse' },
  lib_horse_white: { name: 'Cheval blanc', file: 'assets/bibliotheque/animaux-animes/Horse_White.glb', len: 2.5, walk: 1.6, run: 9, hp: 100, mass: 450, graze: true, behaves: 'deer', biomes: ['plains'], legacy: 'horse' },
  lib_donkey:      { name: 'Âne', file: 'assets/bibliotheque/animaux-animes/Donkey.glb', len: 2.0, walk: 1.3, run: 7, hp: 70, mass: 250, graze: true, behaves: 'cow', biomes: ['desert', 'plains'], legacy: 'donkey' },
  lib_alpaca:      { name: 'Alpaga', file: 'assets/bibliotheque/animaux-animes/Alpaca.glb', len: 1.6, walk: 1.2, run: 6, hp: 55, mass: 70, graze: true, behaves: 'sheep', biomes: ['mountain', 'desert'], legacy: 'alpaca' },
  lib_fox:         { name: 'Renard', file: 'assets/bibliotheque/animaux-animes/Fox.glb', len: 1.1, walk: 1.4, run: 8, hp: 16, mass: 9, graze: false, behaves: 'fox', biomes: ['birch', 'taiga'], legacy: 'fox' },
  lib_wolf:        { name: 'Loup', file: 'assets/bibliotheque/animaux-animes/Wolf.glb', len: 1.5, walk: 1.7, run: 8, hp: 50, mass: 45, graze: false, behaves: 'wolf', biomes: ['taiga'], legacy: 'wolf' },
  lib_husky:       { name: 'Husky', file: 'assets/bibliotheque/animaux-animes/Husky.glb', len: 1.1, walk: 1.5, run: 7, hp: 45, mass: 25, graze: false, behaves: 'dog', biomes: ['city'], legacy: 'husky' },
  lib_shiba:       { name: 'Shiba Inu', file: 'assets/bibliotheque/animaux-animes/ShibaInu.glb', len: 0.95, walk: 1.4, run: 7, hp: 30, mass: 12, graze: false, behaves: 'dog', biomes: ['city'], legacy: 'shiba' },
};

// Modèles SANS squelette (animaux de ferme, dinosaures) : fondus en un seul maillage coloré, instanciables, animés par code (balancement, bonds, tangage).
// gait : 'sway' (se dandine) ou 'hop' (bonds) ; bob = hauteur du rebond (fraction de la longueur), sway = roulis (rad), stride = mètres par cycle. flip = demi-tour (π) car les modèles Quaternius de ces packs regardent vers +Z (mesuré sur la géométrie : l'extrémité +Z porte la tête, plus haute et plus détaillée) ; l'avant du jeu est −Z.
const FARM = 'assets/bibliotheque/animaux-ferme-statiques/', DINO = 'assets/bibliotheque/dinosaures-statiques/';
const S = (name, file, len, walk, run, hp, mass, behaves, biomes, legacy, extra) => Object.assign({ name, file, len, walk, run, hp, mass, graze: false, behaves, biomes, legacy, static: true, gait: 'sway', bob: 0.025, sway: 0.09, stride: len * 0.5, flip: Math.PI, kind: 'animal' }, extra);
Object.assign(LIBRARY, {
  lib_sheep: S('Mouton', FARM + 'Sheep.glb', 1.3, 1.0, 5, 55, 70, 'sheep', ['plains'], 'sheep', { graze: true, legs: 0.28 }),
  lib_pig: S('Cochon', FARM + 'Pig.glb', 1.4, 1.0, 5, 70, 110, 'sheep', ['plains'], 'pig', { graze: true , legs: 0.24}),
  lib_llama: S('Lama', FARM + 'Llama.glb', 1.8, 1.2, 6, 70, 150, 'sheep', ['mountain', 'plains'], 'llama', { graze: true , legs: 0.28}),
  lib_zebra: S('Zèbre', FARM + 'Zebra.glb', 2.3, 1.5, 9, 90, 350, 'deer', ['plains'], 'zebra', { graze: true , legs: 0.28}),
  lib_pug: S('Carlin', FARM + 'Pug.glb', 0.7, 1.2, 6, 25, 8, 'dog', ['city'], 'pug', { bob: 0.04 , legs: 0.28, legAmp: 0.8}),
  lib_para: S('Parasaurolophus', DINO + 'Parasaurolophus.glb', 7, 1.6, 6, 300, 2500, 'cow', ['birch'], 'dino', { graze: true, bob: 0.015, sway: 0.05 }),
  // dinosaures hostiles : les monstres de biome de Goofy (tirés au sort comme les autres, voir BIOMES[x].dinos)
  lib_trex: S('Tyrannosaure', DINO + 'Trex.glb', 10, 1.6, 7, 380, 3500, 'cow', ['taiga'], 'trex', { kind: 'monster', bob: 0.015, sway: 0.05, blood: 0x7a1a1a, resist: { ram: 0.5 } }),
  lib_raptor: S('Vélociraptor', DINO + 'Velociraptor.glb', 3.2, 2.2, 11, 110, 90, 'cow', ['birch'], 'raptor', { kind: 'monster', gait: 'hop', bob: 0.04, blood: 0x7a1a1a }),
  lib_triceratops: S('Tricératops', DINO + 'Triceratops.glb', 8, 1.4, 7, 420, 4500, 'cow', ['plains'], 'triceratops', { kind: 'monster', bob: 0.015, sway: 0.05, blood: 0x7a1a1a, resist: { bullet: 0.8, ram: 0.5 } }),
  lib_stegosaurus: S('Stégosaure', DINO + 'Stegosaurus.glb', 8, 1.2, 6, 360, 3200, 'cow', ['desert'], 'stegosaurus', { kind: 'monster', bob: 0.015, sway: 0.05, blood: 0x7a1a1a, resist: { bullet: 0.7, ram: 0.5 } }),
  lib_apatosaurus: S('Apatosaure', DINO + 'Apatosaurus.glb', 20, 1.3, 5, 800, 15000, 'cow', ['mountain'], 'apatosaurus', { kind: 'monster', bob: 0.01, sway: 0.03, blood: 0x7a1a1a, resist: { bullet: 0.5, ram: 0.4 } }),
});

// noms d'animations du pack (varient un peu d'un animal à l'autre) → rôle
const CLIPS = { idle: [/^Idle$/], idle2: [/^Idle_2$/, /^Idle_Headlow$/, /^Idle_2_HeadLow$/], walk: [/^Walk$/], run: [/^Gallop$/], eat: [/^Eating$/], hit: [/HitReact1/], death: [/^Death$/], attack: [/^Attack/] };

const stores = new WeakMap();                                      // THREE → { done: Map(id → modèle préparé), pending: Map(id → promesse) }
const store = (THREE) => { let s = stores.get(THREE); if (!s) { s = { done: new Map(), pending: new Map(), loader: null, script: null }; stores.set(THREE, s); } return s; };

const loadScript = (url) => new Promise((res) => { if (window.MeshoptDecoder) return res(); const el = document.createElement('script'); el.src = url; el.onload = el.onerror = () => res(); document.head.appendChild(el); });
function ensureGLTFLoader(THREE, s) {                               // GLTFLoader (script classique de vendor/) chargé une seule fois, à la demande
  if (THREE.GLTFLoader && window.MeshoptDecoder) return Promise.resolve();
  if (!s.script) {
    s.script = new Promise((res, rej) => {
      const el = document.createElement('script'); el.src = new URL('../../vendor/three/GLTFLoader.js', import.meta.url).href;
      el.onload = () => (THREE.GLTFLoader ? loadScript(new URL('../../vendor/meshopt/meshopt_decoder.js', import.meta.url).href).then(res) : rej(new Error('GLTFLoader absent après chargement')));
      el.onerror = () => rej(new Error('vendor/three/GLTFLoader.js introuvable'));
      document.head.appendChild(el);
    });
    s.script.catch(() => { s.script = null; });
  }
  return s.script;
}

/** Copie d'un modèle à squelette : chaque copie a SON squelette (Object3D.clone partagerait celui de l'original). */
function cloneSkinned(THREE, root) {
  const clone = root.clone(true), src = [], dst = [];
  root.traverse((o) => { if (o.isSkinnedMesh) src.push(o); });
  clone.traverse((o) => { if (o.isSkinnedMesh) dst.push(o); });
  for (let i = 0; i < src.length; i++) {
    const s = src[i], d = dst[i], bones = s.skeleton.bones.map((b) => clone.getObjectByName(b.name));
    d.skeleton = new THREE.Skeleton(bones, s.skeleton.boneInverses);
    d.bind(d.skeleton, s.bindMatrix);
  }
  return clone;
}

/**
 * Fusionne les maillages à squelette d'un animal en UN seul (1 appel de rendu au lieu de 4 à 8) : couleurs de matériau cuites dans les sommets, un seul matériau
 * Lambert. Possible quand tous les maillages partagent les mêmes os (mêmes noms) et la même transformation ; sinon on garde les maillages d'origine (repli).
 */
function mergeSkinned(THREE, scene) {
  const meshes = []; scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (meshes.length < 2) return null;
  const master = meshes[0].skeleton.bones, index = new Map(master.map((b, i) => [b.name, i])), maps = [];
  for (const m of meshes) {
    const map = m.skeleton.bones.map((b) => index.get(b.name));
    if (map.some((v) => v === undefined) || !m.matrix.equals(meshes[0].matrix) || !m.bindMatrix.equals(meshes[0].bindMatrix) || !m.geometry.index) return null;
    maps.push(map);
  }
  let nv = 0, ni = 0; for (const m of meshes) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), sw = new Float32Array(nv * 4), si = new Uint16Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let ov = 0, oi = 0;
  meshes.forEach((m, k) => {
    const gm = m.geometry, a = gm.attributes, n = a.position.count, c = (Array.isArray(m.material) ? m.material[0] : m.material).color, map = maps[k];
    pos.set(a.position.array, ov * 3); nor.set(a.normal.array, ov * 3); sw.set(a.skinWeight.array, ov * 4);
    for (let i = 0; i < n; i++) { col[(ov + i) * 3] = c.r; col[(ov + i) * 3 + 1] = c.g; col[(ov + i) * 3 + 2] = c.b; for (let j = 0; j < 4; j++) si[(ov + i) * 4 + j] = map[a.skinIndex.array[i * 4 + j]]; }
    for (let i = 0; i < gm.index.count; i++) idx[oi + i] = gm.index.array[i] + ov;
    ov += n; oi += gm.index.count;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); mat.skinning = true;
  return { geometry: geo, material: mat, carrierName: meshes[0].name };
}

function prepareStatic(THREE, id, gltf) {                           // fond tous les maillages en un seul, couleurs de matériau cuites dans les sommets, avant = −Z, pieds au sol, centré
  const spec = LIBRARY[id], scene = gltf.scene; scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const s = spec.len / Math.max(0.01, size.z), cf = Math.cos(spec.flip), P = [], N = [], K = [];
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const gm = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = gm.attributes, c = (Array.isArray(o.material) ? o.material[0] : o.material).color;
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld);
      const x = (v.x - ctr.x) * s, y = (v.y - box.min.y) * s, z = (v.z - ctr.z) * s;
      P.push(cf * x, y, cf * z);                                    // demi-tour autour de Y si spec.flip = π
      v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(cf * v.x, v.y, cf * v.z); K.push(c.r, c.g, c.b);
    }
    if (gm !== o.geometry) gm.dispose();
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(K), 3));
  const height = size.y * s;
  const lodGeo = decimateGeo(THREE, [geo], height, 0.55);                                                     // maillage lointain (pose de repos) ; pour un modèle à pattes, on part de l'ensemble avant découpe
  const legs = spec.legs ? splitLegs(THREE, P, N, K, height * spec.legs, height, spec.legAmp || 0.55) : null;
  if (legs) { legs.body.computeBoundingSphere(); legs.body.computeBoundingBox(); legs.body.userData.shared = true; legs.geos.forEach((g) => { g.computeBoundingSphere(); g.userData.shared = true; }); return { static: true, lodGeo, geo: legs.body, limbGeos: legs.geos, limbDefs: legs.defs, length: spec.len, height, width: size.x * s, tris: (P.length / 9) | 0, meshes: 1 + legs.geos.length }; }
  geo.computeBoundingSphere(); geo.computeBoundingBox(); geo.userData.shared = true;
  return { static: true, lodGeo, geo, length: spec.len, height, width: size.x * s, tris: (P.length / 9) | 0, meshes: 1 };
}

/**
 * Sépare les 4 pattes d'un quadrupède fondu (triangles non indexés P/N/K, mètres, pieds à y = 0, avant = −Z).
 * Les triangles dont le centre est sous legY, reliés entre eux (sommets soudés), forment des composantes : on garde les 4 plus grosses qui touchent
 * le sol (avant gauche/droite, arrière gauche/droite) ; tout le reste (corps, ventre, queue basse) reste dans le corps. Chaque patte est recentrée sur sa hanche
 * (sommet de la patte) pour pivoter. Si on ne trouve pas exactement 4 pattes bien séparées, on renvoie null : l'animal garde son dandinement.
 * @returns {{ body, geos: BufferGeometry[], defs: object[] } | null}
 */
export function splitLegs(THREE, P, N, K, legY, H, amp) {
  // 1. chaque triangle à cheval sur la hauteur de coupe est tranché net : plus de « dents » qui restent accrochées au corps quand la patte bouge
  const cut = sliceAt(P, N, K, legY), nT = cut.tris.length, vid = new Map(), id = new Int32Array(nT * 3);
  cut.tris.forEach((tr, t) => tr.v.forEach((q, v) => { const k = Math.round(q[0] * 400) + ',' + Math.round(q[1] * 400) + ',' + Math.round(q[2] * 400); let n = vid.get(k); if (n === undefined) { n = vid.size; vid.set(k, n); } id[t * 3 + v] = n; }));
  const par = new Int32Array(vid.size).map((_, i) => i), find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const low = [];
  cut.tris.forEach((tr, t) => { if (tr.low) { low.push(t); par[find(id[t * 3])] = find(id[t * 3 + 1]); par[find(id[t * 3 + 1])] = find(id[t * 3 + 2]); } });
  const comp = new Map();
  for (const t of low) { const r = find(id[t * 3]); let c = comp.get(r); if (!c) comp.set(r, c = { tris: [], minY: 1e9, sx: 0, sz: 0, n: 0 }); c.tris.push(t); for (const q of cut.tris[t].v) { c.minY = Math.min(c.minY, q[1]); c.sx += q[0]; c.sz += q[2]; c.n++; } }
  const ground = [...comp.values()].filter((c) => c.minY < H * 0.05).sort((a, b) => b.tris.length - a.tris.length);
  if (ground.length < 4) return null;
  const legs = ground.slice(0, 4); if (legs[3].tris.length < legs[0].tris.length * 0.4) return null;         // quatre pattes comparables
  legs.forEach((c) => { c.x = c.sx / c.n; c.z = c.sz / c.n; });
  legs.sort((a, b) => a.z - b.z);                                                                            // −Z = avant
  legs.forEach((c, i) => { c.front = i < 2; });
  for (const f of [true, false]) { const pair = legs.filter((c) => c.front === f); if (Math.abs(pair[0].x - pair[1].x) < H * 0.04) return null; pair.sort((a, b) => a.x - b.x); pair[0].sg = -1; pair[1].sg = 1; }
  const mkGeo = (tris, ox, oy, oz) => {
    const n = tris.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    tris.forEach((tr, k) => tr.v.forEach((q, v) => { const b = (k * 3 + v) * 3; pos[b] = q[0] - ox; pos[b + 1] = q[1] - oy; pos[b + 2] = q[2] - oz; for (let e = 0; e < 3; e++) { nor[b + e] = q[3 + e]; col[b + e] = q[6 + e]; } }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  };
  const take = new Set(), geos = [], defs = [];
  for (const c of legs) {
    const own = c.tris.map((t) => cut.tris[t]); c.tris.forEach((t) => take.add(t));
    // axe de la patte : milieu de sa section au niveau de la coupe
    let ax = 0, az = 0, na = 0;
    for (const tr of own) for (const q of tr.v) if (q[1] > legY - 1e-4) { ax += q[0]; az += q[2]; na++; }
    ax = na ? ax / na : c.x; az = na ? az / na : c.z;
    // 2. manchon : le haut des triangles tranchés, limité en hauteur et resserré vers l'axe, reste avec la patte ; caché dans le corps au repos, il bouche la fente quand elle tourne
    const parents = new Set(own.map((tr) => tr.parent)), collar = [];
    for (const tr of cut.tris) if (!tr.low && tr.sliced && parents.has(tr.parent)) collar.push({ v: tr.v.map((q) => { const y = Math.min(q[1], legY + H * 0.09), r = q.slice(), k = q[1] > legY + 1e-4 ? 0.82 : 1; r[0] = ax + (q[0] - ax) * k; r[1] = y; r[2] = az + (q[2] - az) * k; return r; }) });   // base au ras de la patte, seul le haut est resserré
    geos.push(mkGeo(own.concat(collar), ax, legY, az));
    defs.push({ pivot: [ax, legY, az], ph: ((c.front) === (c.sg > 0)) ? 0 : Math.PI, ax: 'x', amp, role: 'leg', front: c.front, sg: c.sg });     // diagonales : avant gauche avec arrière droite
  }
  return { body: mkGeo(cut.tris.filter((_, t) => !take.has(t)), 0, 0, 0), geos, defs };
}

/** Tranche les triangles non indexés P/N/K au plan y = h. Sommets : [x,y,z, nx,ny,nz, r,g,b] ; `low` sous le plan, `parent` = triangle d'origine. */
function sliceAt(P, N, K, h) {
  const tris = [], vert = (i) => [P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2], K[i], K[i + 1], K[i + 2]];
  const mix = (a, b) => { const [lo, hi] = a[1] < b[1] ? [a, b] : [b, a], t = (h - lo[1]) / (hi[1] - lo[1]), r = lo.map((v, k) => v + (hi[k] - v) * t); r[1] = h; return r; };   // toujours du bas vers le haut : mêmes points pour les deux triangles d'une arête
  for (let t = 0; t * 9 < P.length; t++) {
    const v = [vert(t * 9), vert(t * 9 + 3), vert(t * 9 + 6)], under = v.map((q) => q[1] < h), count = under.filter(Boolean).length;
    if (count === 3 || count === 0) { tris.push({ v, low: count === 3, parent: t, sliced: false }); continue; }
    const lo = [], hi = [];
    for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; (a[1] < h ? lo : hi).push(a); if ((a[1] < h) !== (b[1] < h)) { const m = mix(a, b); lo.push(m); hi.push(m); } }
    for (const [poly, low] of [[lo, true], [hi, false]]) for (let k = 1; k + 1 < poly.length; k++) tris.push({ v: [poly[0], poly[k], poly[k + 1]], low, parent: t, sliced: true });
  }
  return { tris };
}

/**
 * Maillage lointain : regroupement de sommets (une grille de cellules `cell` mètres ; chaque cellule devient un sommet moyen), triangles dégénérés supprimés.
 * Couleurs et normales moyennées. Cherche la cellule la plus fine qui descend sous `ratio` × le nombre de triangles d'origine.
 * @returns {BufferGeometry|null} null si on ne gagne presque rien.
 */
export function decimateGeo(THREE, geos, H, ratio) {
  const src = geos.map((g) => ({ p: g.attributes.position.array, n: g.attributes.normal.array, c: g.attributes.color.array, o: g.userData.offset || [0, 0, 0] }));
  const total = src.reduce((a, g) => a + g.p.length / 9, 0), tryCell = (cell) => {
    const map = new Map(), V = [], tri = [];
    for (const g of src) for (let t = 0; t < g.p.length / 9; t++) {
      const ids = [];
      for (let v = 0; v < 3; v++) {
        const i = (t * 3 + v) * 3, x = g.p[i] + g.o[0], y = g.p[i + 1] + g.o[1], z = g.p[i + 2] + g.o[2], k = Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
        let q = map.get(k); if (q === undefined) { q = V.length; map.set(k, q); V.push({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, r: 0, g: 0, b: 0, n: 0 }); }
        const w = V[q]; w.x += x; w.y += y; w.z += z; w.nx += g.n[i]; w.ny += g.n[i + 1]; w.nz += g.n[i + 2]; w.r += g.c[i]; w.g += g.c[i + 1]; w.b += g.c[i + 2]; w.n++; ids.push(q);
      }
      if (ids[0] !== ids[1] && ids[1] !== ids[2] && ids[0] !== ids[2]) tri.push(ids);
    }
    return { V, tri };
  };
  let best = null;
  for (const f of [60, 46, 36, 28, 22, 18, 15, 12, 10, 8]) { const r = tryCell(H / f); if (r.tri.length <= total * ratio) { best = r; break; } if (f === 8) best = r; }
  if (!best || best.tri.length > total * 0.8 || best.tri.length < 12) return null;
  const n = best.tri.length * 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  best.tri.forEach((ids, k) => ids.forEach((q, v) => {
    const w = best.V[q], b = (k * 3 + v) * 3, l = Math.hypot(w.nx, w.ny, w.nz) || 1;
    pos[b] = w.x / w.n; pos[b + 1] = w.y / w.n; pos[b + 2] = w.z / w.n; nor[b] = w.nx / l; nor[b + 1] = w.ny / l; nor[b + 2] = w.nz / l; col[b] = w.r / w.n; col[b + 1] = w.g / w.n; col[b + 2] = w.b / w.n;
  }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere(); g.userData.shared = true; return g;
}

function prepare(THREE, id, gltf) {
  if (LIBRARY[id].static) return prepareStatic(THREE, id, gltf);                                 // taille, centrage, orientation (l'avant d'un modèle de la bibliothèque est à repérer : on cherche la tête)
  const spec = LIBRARY[id], scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  let head = null; scene.traverse((o) => { if (!head && o.isBone && /head/i.test(o.name)) head = o; });
  let faceFix = 0;
  if (head) { const hp = new THREE.Vector3(); head.getWorldPosition(hp); faceFix = hp.z > ctr.z ? Math.PI : 0; }   // la tête est du côté +Z : on tourne de π pour regarder vers −Z
  const s = spec.len / Math.max(0.01, size.z), c = Math.cos(faceFix);                // c = ±1 : rotation de π (ou rien) autour de Y
  let tris = 0, meshes = 0;
  scene.traverse((o) => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  const merged = mergeSkinned(THREE, scene);
  return { scene, merged, animations: gltf.animations, scale: s, faceFix, offset: [-c * ctr.x * s, -box.min.y * s, -c * ctr.z * s], length: spec.len, height: size.y * s, width: size.x * s, tris: tris | 0, meshes };
}

/** Charge (une seule fois) les modèles demandés ; promesse résolue quand tous sont prêts. N'écrit rien dans la scène. */
export function loadLibrary(THREE, ids) {
  const s = store(THREE);
  return Promise.all(ids.map((id) => {
    if (!LIBRARY[id]) return Promise.reject(new Error('loadLibrary : espèce inconnue « ' + id + ' »'));
    if (s.done.has(id)) return Promise.resolve(id);
    if (!s.pending.has(id)) {
      const p = ensureGLTFLoader(THREE, s).then(() => new Promise((res, rej) => {
        if (!s.loader) { s.loader = new THREE.GLTFLoader(); if (window.MeshoptDecoder) s.loader.setMeshoptDecoder(window.MeshoptDecoder); }
        s.loader.load(new URL('../../' + LIBRARY[id].file, import.meta.url).href, res, undefined, rej);
      })).then((g) => { s.done.set(id, prepare(THREE, id, g)); s.pending.delete(id); return id; });
      p.catch(() => s.pending.delete(id));                          // un échec n'est pas gardé : il sera retenté
      s.pending.set(id, p);
    }
    return s.pending.get(id);
  }));
}
export const isLoaded = (THREE, id) => !!THREE && store(THREE).done.has(id);
/** Définition de modèle d'une espèce SANS squelette (pour bakeModel de creature.js) : géométrie fondue + réglages de marche par code + zones de touche. */
export function staticDef(THREE, id) {
  const spec = LIBRARY[id], m = store(THREE).done.get(id);
  if (!m || !m.static) throw new Error('createCreature(' + id + ') : modèle pas encore chargé : appelle loadLibrary(THREE, [\'' + id + '\']) et attends la promesse');
  const H = m.height, L = m.length;
  return { geo: m.geo, lodGeo: m.lodGeo || null, limbGeos: m.limbGeos || [], tris: m.tris, def: { rig: 'static', body: [], upper: null, head: null, tail: null, limbs: m.limbDefs || [], roll: 0, baseY: 0, height: H, length: L, radius: Math.max(L, H) * 0.45,
    zones: [{ n: 'body', x: 0, y: H * 0.5, z: -L * 0.12, r: H * 0.34, m: 1 }, { n: 'body', x: 0, y: H * 0.5, z: L * 0.22, r: H * 0.33, m: 1 }, { n: 'head', x: 0, y: H * 0.78, z: -L * 0.4, r: H * 0.17, m: 2 }],
    gait: { kind: spec.gait, stride: spec.stride, walk: spec.walk, run: spec.run, bob: Math.max(0.02, L * spec.bob), sway: spec.sway } } };
}
export const loadedCount = (THREE) => store(THREE).done.size;
/** Taille normalisée d'une espèce chargée : { length, height, width } (m), ou null. */
export function libraryInfo(THREE, id) { const m = store(THREE).done.get(id); return m ? { length: m.length, height: m.height, width: m.width, triangles: m.tris, meshes: m.meshes } : null; }
/** Libère la mémoire des modèles de la bibliothèque (changement de partie). Ne pas appeler tant que des animaux sont affichés. */
export function disposeLibrary(THREE) {
  const s = stores.get(THREE); if (!s) return;
  for (const m of s.done.values()) m.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((q) => q.dispose()); } });
  stores.delete(THREE);
}

/** Crée un animal de la bibliothèque (le modèle doit être chargé). Options : scale, shadows (défaut true). */
export function createGlbCreature(THREE, id, opts) {
  const o = opts || {}, spec = LIBRARY[id], m = store(THREE).done.get(id);
  if (!spec) throw new Error('createCreature : espèce de bibliothèque inconnue « ' + id + ' »');
  if (spec.static) throw new Error('createGlbCreature : ' + id + ' n\'a pas de squelette (créature ordinaire : createCreature)');
  if (!m) throw new Error('createCreature(' + id + ') : modèle pas encore chargé : appelle loadLibrary(THREE, [\'' + id + '\']) et attends la promesse');
  const scale = o.scale === undefined ? 1 : o.scale, group = new THREE.Group(); group.name = 'creature:' + id;
  const holder = new THREE.Group(); holder.rotation.y = m.faceFix; holder.scale.setScalar(m.scale * scale); holder.position.set(m.offset[0] * scale, m.offset[1] * scale, m.offset[2] * scale); group.add(holder);
  const model = cloneSkinned(THREE, m.scene); holder.add(model);
  if (m.merged) {                                                    // un seul maillage à squelette : le premier sert de support, les autres disparaissent
    let carrier = null; const drop = [];
    model.traverse((q) => { if (q.isSkinnedMesh) { if (!carrier) carrier = q; else drop.push(q); } });
    for (const q of drop) q.parent.remove(q);
    carrier.geometry = m.merged.geometry; carrier.material = m.merged.material;
  }
  if (o.shadows !== false) model.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  const mixer = new THREE.AnimationMixer(model), actions = new Map(), pick = (role) => { for (const re of CLIPS[role]) { const c = m.animations.find((a) => re.test(a.name)); if (c) return c; } return null; };
  const act = (role) => { if (!actions.has(role)) { const c = pick(role); actions.set(role, c ? mixer.clipAction(c) : null); } return actions.get(role); };
  const H = m.height * scale, L = m.length * scale, hit = 1.4;
  const zones = [{ n: 'body', x: 0, y: H * 0.5, z: -L * 0.12, r: H * 0.33 * hit, m: 1 }, { n: 'body', x: 0, y: H * 0.5, z: L * 0.2, r: H * 0.32 * hit, m: 1 }, { n: 'head', x: 0, y: H * 0.82, z: -L * 0.42, r: H * 0.17 * hit, m: 2 }];
  let cur = null, role = '', idleT = 2 + Math.random() * 6, deadT = 0, hurtT = 0;
  const fade = (r, ts, dur) => {
    const a = act(r); if (!a) return;
    if (r !== role) { a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play(); if (cur && cur !== a) cur.crossFadeTo(a, dur === undefined ? 0.25 : dur, false); cur = a; role = r; }
    a.timeScale = ts === undefined ? 1 : ts;
  };
  const C = {
    group, id, name: spec.name, kind: 'animal', biomes: spec.biomes.slice(), style: 'glb', variant: 0, scale, speed: 0, anim: 'idle', bank: 0, pitch: 0, glide: 0, alert: 0, look: null, parts: [],
    zones, hp: spec.hp, maxHp: spec.hp, dead: false, deadT: 0, removable: false, hurt: 0, resist: null, mass: spec.mass, blood: 0xa01818, hitKind: 'animal', onDamage: null, onDeath: null, detail: 0, glb: true, legacy: spec.legacy,
    info: { height: H, length: L, radius: Math.max(L, H) * 0.45, triangles: m.tris, drawCalls: m.merged ? 1 : m.meshes, walkSpeed: spec.walk, runSpeed: spec.run },
    play(a, p) { C.anim = a; C.speed = p && p.speed !== undefined ? p.speed : a === 'run' ? spec.run : a === 'walk' ? spec.walk : 0; },
    setSpeed(v) { C.speed = v; C.anim = v < 0.05 ? 'idle' : v > spec.walk * 1.6 ? 'run' : 'walk'; },
    face(dx, dz) { group.rotation.y = Math.atan2(-dx, -dz); },
    rebase(dx, dz) { group.position.x -= dx; group.position.z -= dz; },
    lookAt(x, z, w) { C.look = { x, z, w: w === undefined ? 1 : w }; }, lookOff() { C.look = null; },
    damage(amount, info) {
      if (C.dead || amount <= 0) return false;
      C.hp -= amount; C.hurt = 1; hurtT = 0.7;
      if (C.onDamage) C.onDamage(amount, info || null);
      if (C.hp <= 0) { C.kill(info); return true; }
      return false;
    },
    /** Mort : l'animation Death du pack (reste couché), puis disparition après `corpse` secondes. */
    kill(info) {
      if (C.dead) return;
      C.dead = true; C.hp = 0; C.speed = 0; C.alert = 0; C.look = null; C.anim = 'dead'; deadT = 0;
      if (C.detail !== 0) C.setDetail(0);
      const a = act('death');
      if (a) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (cur && cur !== a) cur.crossFadeTo(a, 0.12, false); cur = a; role = 'death'; }
      if (C.onDeath) C.onDeath(info || null);
    },
    detach() { return null; }, detachables() { return []; },        // un modèle à squelette ne perd pas de membre (le gore garde ses gerbes et ses flaques)
    setDetail(level) { if (level === C.detail) return; C.detail = level; group.visible = level !== -1; },
    detailByDistance(d, near, far) { const n = near === undefined ? 70 : near, f = far === undefined ? 200 : far; C.setDetail(C.dead ? 0 : d < (C.detail === 0 ? n * 1.12 : n) ? 0 : d < f ? 1 : -1); },
    update(dt) {
      if (C.detail !== 0) return;                                   // loin : animation figée (ni calcul ni os)
      if (C.dead) {
        deadT += dt; C.deadT = deadT; mixer.update(dt);
        const corpse = 12; if (deadT > corpse - 1.5) { const sh = clamp((corpse - deadT) / 1.5, 0, 1); holder.scale.setScalar(m.scale * scale * sh); }
        if (deadT > corpse) C.removable = true;
        return;
      }
      C.hurt = C.hurt > 0 ? Math.max(0, C.hurt - dt * 4) : 0;
      const sp = C.speed;
      if (hurtT > 0 && sp < 0.3 && act('hit')) {                     // un coup reçu à l'arrêt : l'animal réagit
        hurtT = 0; const a = act('hit'); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = false; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (cur && cur !== a) cur.crossFadeTo(a, 0.1, false); cur = a; role = 'hit'; idleT = 0.6;
      } else if (role === 'hit' && cur && cur.isRunning() && sp < 0.3) { /* la réaction se termine seule */ }
      else if (sp > spec.walk * 1.6) fade('run', clamp(sp / spec.run, 0.6, 1.7));
      else if (sp > 0.1) fade('walk', clamp(sp / spec.walk, 0.5, 1.8));
      else {
        idleT -= dt;
        if (role === 'idle' || role === 'idle2' || role === 'eat') { if (idleT <= 0) { idleT = 4 + Math.random() * 8; const r = Math.random(); fade(spec.graze && r < 0.35 && act('eat') ? 'eat' : r < 0.6 && act('idle2') ? 'idle2' : 'idle'); } else fade(role); }
        else { fade('idle'); idleT = 3 + Math.random() * 6; }
      }
      mixer.update(dt);
    },
    dispose() { mixer.stopAllAction(); group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); if (group.parent) group.parent.remove(group); },
  };
  fade('idle'); mixer.update(Math.random() * 3);                    // phases différentes : pas de troupeau synchronisé
  return C;
}
