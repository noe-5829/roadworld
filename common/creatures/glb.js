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

// noms d'animations du pack (varient un peu d'un animal à l'autre) → rôle
const CLIPS = { idle: [/^Idle$/], idle2: [/^Idle_2$/, /^Idle_Headlow$/, /^Idle_2_HeadLow$/], walk: [/^Walk$/], run: [/^Gallop$/], eat: [/^Eating$/], hit: [/HitReact1/], death: [/^Death$/], attack: [/^Attack/] };

const stores = new WeakMap();                                      // THREE → { done: Map(id → modèle préparé), pending: Map(id → promesse) }
const store = (THREE) => { let s = stores.get(THREE); if (!s) { s = { done: new Map(), pending: new Map(), loader: null, script: null }; stores.set(THREE, s); } return s; };

function ensureGLTFLoader(THREE, s) {                               // GLTFLoader (script classique de vendor/) chargé une seule fois, à la demande
  if (THREE.GLTFLoader) return Promise.resolve();
  if (!s.script) {
    s.script = new Promise((res, rej) => {
      const el = document.createElement('script'); el.src = new URL('../../vendor/three/GLTFLoader.js', import.meta.url).href;
      el.onload = () => (THREE.GLTFLoader ? res() : rej(new Error('GLTFLoader absent après chargement')));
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

function prepare(THREE, id, gltf) {                                 // taille, centrage, orientation (l'avant d'un modèle de la bibliothèque est à repérer : on cherche la tête)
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
        if (!s.loader) s.loader = new THREE.GLTFLoader();
        s.loader.load(new URL('../../' + LIBRARY[id].file, import.meta.url).href, res, undefined, rej);
      })).then((g) => { s.done.set(id, prepare(THREE, id, g)); s.pending.delete(id); return id; });
      p.catch(() => s.pending.delete(id));                          // un échec n'est pas gardé : il sera retenté
      s.pending.set(id, p);
    }
    return s.pending.get(id);
  }));
}
export const isLoaded = (THREE, id) => store(THREE).done.has(id);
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
    dispose() { mixer.stopAllAction(); if (group.parent) group.parent.remove(group); },
  };
  fade('idle'); mixer.update(Math.random() * 3);                    // phases différentes : pas de troupeau synchronisé
  return C;
}
