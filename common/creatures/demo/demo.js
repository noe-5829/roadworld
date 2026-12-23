// Démo des créatures : galerie (toutes les créatures, par biome), mode « traversée » qui appelle spawnForBiome.
// Adresse : ?biome=taiga|birch|desert|plains|mountain|city|all · ?style=lowpoly|voxel · ?anim=idle|walk|run
//           ?focus=spider (une seule créature) · ?hour=0 · ?speed=30 · ?research=3 · ?difficulty=1 · ?mode=field&seed=5
//           ?mode=crowd&n=80&instanced=1|0 (budget : 80 animaux instanciés ou non) · ?mode=ambient (oiseaux et poissons) · ?biome=ambient (galerie d'ambiance)
//           ?mode=combat (voiture poursuivie par des monstres : tir automatique, roquettes, lames, gore ; ?autofire=0 pour couper les armes)
//           ?mode=herd (troupeaux : alerte, fuite ; le curseur Vitesse règle celle du joueur)
//           ?az=0.6&el=0.4&dist=20 (caméra) · ?ui=0 (sans panneau) · ?pause=1 (fige) · ?warm=3 (avance l'animation de 3 s)
import { createCreature, listCreatures, spawnForBiome, monsterChance, spiderChance, explainChance, createRng, createCrowdSet, createAmbientLife, createWildlife, LIBRARY, loadLibrary, createCombat, createGore, createThreats, planSpawn, BIOMES, BIOME_IDS } from '../index.js';

const THREE = window.THREE, Q = new URLSearchParams(location.search);
const st = { n: 80, inst: true,
  style: Q.get('style') === 'voxel' ? 'voxel' : 'lowpoly', biome: Q.get('biome') || 'all', anim: Q.get('anim') || 'walk', focus: Q.get('focus'),
  hour: +(Q.get('hour') || 12), speed: +(Q.get('speed') || 0), research: +(Q.get('research') || 0), difficulty: +(Q.get('difficulty') || 0), mode: Q.get('mode') || 'gallery',
};
if (Q.get('ui') === '0') document.body.classList.add('noui');
const $ = (id) => document.getElementById(id);
const srgb = (hex) => new THREE.Color(hex).convertSRGBToLinear();

// ---------- scène ----------
const canvas = $('game'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7a7466, 0.85), sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(-30, 60, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 200 });
scene.add(hemi, sun, sun.target);
const world = new THREE.Group(); scene.add(world);
const PAD = { library: 0x6aa84f, ambient: 0x4f7fa8, taiga: 0x3e6b4a, birch: 0x8fbf6a, desert: 0xc29c68, plains: 0x62c55b, mountain: 0x8a8478, city: 0x7e6c5e };

// ---------- caméra orbitale ----------
const cam = { az: +(Q.get('az') || 0.3), el: +(Q.get('el') || 0.42), dist: 30, target: new THREE.Vector3(), userDist: Q.get('dist') ? +Q.get('dist') : 0 };
function placeCamera() {
  const d = cam.userDist || cam.dist;
  camera.position.set(cam.target.x + Math.sin(cam.az) * Math.cos(cam.el) * d, cam.target.y + Math.sin(cam.el) * d, cam.target.z + Math.cos(cam.az) * Math.cos(cam.el) * d);
  camera.lookAt(cam.target);
}
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointermove', (e) => { if (!drag) return; cam.az -= (e.clientX - drag[0]) * 0.008; cam.el = Math.min(1.4, Math.max(0.05, cam.el + (e.clientY - drag[1]) * 0.006)); drag = [e.clientX, e.clientY]; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.userDist = Math.max(3, (cam.userDist || cam.dist) * (1 + Math.sign(e.deltaY) * 0.1)); }, { passive: false });

// ---------- galerie ----------
let cb = null, items = [], labels = [], fieldMode = false, crowdSet = null, life = null, wild = null, playerMesh = null, runMode = 'gallery';
const focus = { x: 0, y: 6, z: 0 };
function clearWorld() {
  for (const it of items) it.cr.dispose();
  if (crowdSet) { crowdSet.dispose(); crowdSet = null; } if (life) { life.dispose(); life = null; } if (wild) { wild.dispose(); wild = null; } if (cb) { cb.threats.dispose(); cb.gore.dispose(); cb = null; }
  items = []; world.clear(); $('labels').innerHTML = ''; labels = [];
}
function addLabel(it) {
  const d = document.createElement('div'); d.className = 'lbl ' + it.cr.kind;
  d.innerHTML = it.cr.name + '<i>' + it.cr.info.triangles + ' tri · ' + it.cr.info.drawCalls + ' appels</i>'; $('labels').appendChild(d); labels.push({ d, it });
}
function addPad(cx, cz, w, h, hex) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, h), new THREE.MeshLambertMaterial({ color: srgb(hex) }));
  m.position.set(cx, -0.2, cz); m.receiveShadow = true; world.add(m);
}
let libToken = 0;
function buildLibrary() {                                          // animaux de la bibliothèque : chargés à la demande (~2 Mo chacun), jamais tous d'un coup au démarrage
  fieldMode = false; runMode = 'gallery'; clearWorld();
  const ids = Object.keys(LIBRARY), token = ++libToken, rep = $('report'); rep.textContent = 'Chargement des modèles (à la demande)…';
  const only = Q.get('only'); if (only) ids.splice(0, ids.length, ...only.split(',').map((s) => 'lib_' + s));
  loadLibrary(THREE, ids).then(() => {
    if (token !== libToken || runMode !== 'gallery' || st.biome !== 'library') return;
    const cr0 = ids.map((id) => createCreature(id, { THREE })), W = cr0.reduce((s, c) => s + Math.max(2.4, c.info.length * 0.7) + 1.2, 0);
    addPad(0, 0, W + 4, 14, PAD.library);
    let x = -W / 2;
    cr0.forEach((cr, i) => {
      const w = Math.max(2.4, cr.info.length * 0.7) + 1.2, cx = x + w / 2, R = Math.max(1.1, cr.info.length * 0.28); x += w;
      const it = { cr, cx, cz: 0, R, a: Math.random() * 6.28, still: false }; cr.group.position.set(cx + R, 0, 0); cr.face(1, 0); world.add(cr.group); items.push(it); addLabel(it);
    });
    document.body.classList.toggle('many', true);
    const aspect = innerWidth / innerHeight, f = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    cam.dist = Math.max(W * 0.55 / aspect, 5) / f * 1.15 + 3; cam.target.set(0, 1.5, 0); cam.el = +(Q.get('el') || 0.35);
    applyAnim(); rep.textContent = ids.length + ' créatures de la bibliothèque (12 animées par squelette, le reste fondu en un maillage et animé par code)';
  }).catch((e) => { rep.textContent = 'Erreur : ' + e.message; });
}
function buildGallery() {
  if (st.biome === 'library') { buildLibrary(); return; }
  fieldMode = false; runMode = 'gallery'; clearWorld();
  const all = st.biome === 'all' && !st.focus, blocks = [], list = st.biome === 'all' ? BIOME_IDS : [st.biome];
  for (const b of list) {
    const ids = b === 'ambient' ? listCreatures({ kind: 'ambient' }).map((c) => c.id) : [...listCreatures({ biome: b, kind: 'animal' }).filter((c) => !c.glb), ...listCreatures({ biome: b, kind: 'monster' }).filter((c) => !c.glb)].map((c) => c.id);   // les animaux de la bibliothèque ont leur propre onglet (chargement à la demande)
    if (!all && b !== 'ambient') ids.push('spider');
    blocks.push({ b, ids });
  }
  if (all) blocks.push({ b: 'spider', ids: ['spider'] });
  if (st.focus) { blocks.length = 0; blocks.push({ b: st.biome === 'all' ? 'plains' : st.biome, ids: st.focus.split(',') }); }
  const cell = blocks[0].b === 'ambient' ? 4.5 : 8, rowH = 8, cols = all ? 2 : 1, rows = Math.ceil(blocks.length / cols), maxIds = Math.max(...blocks.map((x) => x.ids.length));
  const bw = maxIds * cell, W = bw * cols, H = rows * rowH;
  blocks.forEach((blk, bi) => {
    const col = bi % cols, row = Math.floor(bi / cols), alone = all && bi === blocks.length - 1 && blocks.length % 2 === 1;
    const bx = alone ? 0 : (col - (cols - 1) / 2) * bw, z0 = (row - (rows - 1) / 2) * rowH;
    addPad(bx, z0, blk.ids.length * cell, rowH - 0.4, PAD[blk.b] || PAD.mountain);
    blk.ids.forEach((id, i) => {
      const cr = createCreature(id, { style: st.style, variant: 0 }), cx = bx + (i - (blk.ids.length - 1) / 2) * cell;
      const R = Math.max(1.4, Math.min(3.2, cr.info.radius * 1.4));
      const air = listCreatures({ kind: 'ambient', habitat: 'air' }).some((c) => c.id === id), sea = !air && blk.b === 'ambient';
      const it = { cr, cx, cz: z0, R, a: Math.random() * 6.28, still: blk.b === 'ambient' };
      cr.group.position.set(it.still ? cx : cx + R, air ? 1.8 : sea ? 1.0 : 0, z0); cr.face(1, 0); world.add(cr.group); items.push(it); addLabel(it);
    });
  });
  document.body.classList.toggle('many', items.length > 8);
  const aspect = innerWidth / innerHeight, f = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  if (all) cam.el = +(Q.get('el') || 0.8);
  const need = Math.max(W * 0.55 / aspect, (H * Math.sin(cam.el) + 4) * 0.62, 7);
  cam.dist = need / f * (all ? 1.85 : blocks[0].b === 'ambient' ? 1.15 : 1.9) + 3;
  cam.target.set(0, all ? 0 : 1.2, 0);
  if (st.focus && items.length === 1) {                           // une seule créature : cadrage sur sa taille
    const i = items[0].cr.info, big = Math.max(i.height, i.length * 0.9);
    cam.dist = big * 2.5 + 1.5; cam.target.set(0, i.height * 0.45, 0); items[0].cr.group.position.set(0, 0, 0);
  }
  applyAnim();
}
function applyAnim() { for (const it of items) it.cr.play(st.anim); }

// ---------- mode « traversée » : spawnForBiome ----------
let player = null;
function runField(seed) {
  const b = st.biome === 'all' || st.biome === 'ambient' || st.biome === 'library' ? 'taiga' : st.biome;
  fieldMode = true; runMode = 'field'; clearWorld();
  addPad(0, 0, 70, 70, PAD[b]);
  player = new THREE.Group();
  const mk = (w, h, d, hex, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: srgb(hex) })); m.position.set(0, y, z || 0); m.castShadow = true; player.add(m); };
  mk(2, 0.8, 4.2, 0xe26858, 0.7); mk(1.7, 0.7, 2, 0x47d6fd, 1.4, 0.2); world.add(player);
  const rng = createRng(seed || (Math.random() * 1e9) | 0);
  const plan = spawnForBiome(b, { THREE, style: st.style, parent: world, rng, anchor: { x: 0, z: 0 }, heading: 0, density: 0.7, hour: st.hour, speed: st.speed, research: st.research, difficulty: st.difficulty, animalRange: [9, 24], threatRange: [16, 28] });
  for (const e of plan.entries) {
    const it = { cr: e.creature, field: true, threat: e.role !== 'animal' }; items.push(it); addLabel(it);
    if (e.role !== 'animal') { e.creature.play('walk', { speed: e.creature.info.walkSpeed * 1.6 }); }
  }
  const t = plan.threat;
  $('report').innerHTML = plan.label + ' : <b>' + plan.animals.length + '</b> animaux · ' + (t ? 'menace : <b>' + plan.creatures[plan.creatures.length - 1].name + '</b> (chance ' + Math.round(t.chance * 100) + ' %, tirage ' + t.roll.toFixed(2) + ', ' + t.reason + ')<br><small>' + t.rule + '</small>' : 'aucune menace cette fois (monstre ' + Math.round(plan.chances.monster.chance * 100) + ' %, araignée ' + Math.round(plan.chances.spider.chance * 100) + ' %)');
  cam.dist = 52; cam.target.set(0, 1, -10); cam.az = 0; cam.el = 0.6;
}

// ---------- budget : foule instanciée ou non, faune d'ambiance ----------
const types = ['deer', 'cow', 'sheep', 'sheep', 'pigeon', 'pigeon', 'dog', 'hare', 'fox', 'ibex'];
function runCrowd(n, inst) {
  fieldMode = true; runMode = 'crowd'; st.inst = inst; clearWorld(); addPad(0, 0, 130, 130, PAD.plains);
  if (inst) crowdSet = createCrowdSet({ THREE, style: st.style, parent: world });
  const rng = createRng(21);
  for (let i = 0; i < n; i++) {
    const type = types[i % types.length], v = Math.floor(rng() * 2);
    const cr = inst ? crowdSet.acquire(type, v) : createCreature(type, { style: st.style, variant: v, shadows: false });
    if (!cr) continue;
    if (!inst) world.add(cr.group);
    const h = rng() * 6.28; cr.group.position.set((rng() - 0.5) * 100, 0, (rng() - 0.5) * 100); cr.group.rotation.y = h;
    const k = rng(); cr.play(k < 0.25 ? 'idle' : k < 0.88 ? 'walk' : 'run');
    items.push({ cr, inst, wander: true, h, dh: 0, turnT: rng() * 4 });
  }
  cam.dist = 95; cam.el = 0.75; cam.target.set(0, 0, 0); cam.userDist = 0;
}
function runAmbient() {
  fieldMode = true; runMode = 'ambient'; clearWorld();
  const land = (x, z, w, h, hex) => addPad(x, z, w, h, hex);
  land(30, 30, 60, 60, PAD.birch); land(30, -30, 60, 60, PAD.desert);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(60, 0.4, 120), new THREE.MeshLambertMaterial({ color: srgb(0x9a8a62) })); floor.position.set(-30, -8.2, 0); world.add(floor);
  const sea = new THREE.Mesh(new THREE.BoxGeometry(60, 0.1, 120), new THREE.MeshLambertMaterial({ color: srgb(0x2f8fd0), transparent: true, opacity: 0.55 })); sea.position.set(-30, -0.05, 0); world.add(sea);
  const inPond = (x, z) => Math.hypot(x - 22, z - 22) < 9;
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.06, 28), new THREE.MeshLambertMaterial({ color: srgb(0x2f8fd0), transparent: true, opacity: 0.6 })); pond.position.set(22, 0.03, 22); world.add(pond);
  life = createAmbientLife({ THREE, style: st.style, parent: world, radius: 55, insectRadius: 36, maxInsects: 60, rng: createRng(+Q.get('seed') || 3),
    biomeAt: (x, z) => (x < 0 ? 'ocean' : z >= 0 ? 'forest' : 'desert'), groundAt: (x, z) => (x < 0 ? -8 : inPond(x, z) ? -1.6 : 0), waterAt: (x, z) => (x < 0 || inPond(x, z) ? 0 : null) });
  cam.dist = 66; cam.el = 0.45; cam.target.set(8, 2, 8); cam.userDist = 0;
}
function runHerd() {
  fieldMode = true; runMode = 'herd'; clearWorld(); addPad(0, 0, 150, 150, PAD.plains);
  playerMesh = new THREE.Group();
  const mk = (w, h, d, hex, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: srgb(hex) })); m.position.set(0, y, z || 0); m.castShadow = true; playerMesh.add(m); };
  mk(2, 0.8, 4.2, 0xe26858, 0.7); mk(1.7, 0.7, 2, 0x47d6fd, 1.4, 0.2); world.add(playerMesh);
  wild = createWildlife({ THREE, style: st.style, parent: world, rng: createRng(+Q.get('seed') || 7), radius: 220 });
  const rng = createRng(11);
  for (const b of ['plains', 'taiga']) wild.addPlan(planSpawn(b, { rng, anchor: { x: 0, z: 0 }, animalRange: [14, 62], density: 1, maxAnimals: 14, threat: 'none' }));
  player = { x: 0, z: 58, speed: 4 };
  cam.dist = 100; cam.el = 0.85; cam.target.set(0, 0, 0); cam.userDist = 0;
}
// ---------- combat : monstres qui poursuivent, armes, dégâts, gore ----------
function runCombat() {
  fieldMode = true; runMode = 'combat'; clearWorld(); addPad(0, 0, 170, 170, PAD.desert);
  playerMesh = new THREE.Group();
  const mk = (w, h, d, hex, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: srgb(hex) })); m.position.set(0, y, z || 0); m.castShadow = true; playerMesh.add(m); };
  mk(2, 0.8, 4.2, 0xe26858, 0.7); mk(1.7, 0.7, 2, 0x47d6fd, 1.4, 0.2); world.add(playerMesh);
  const gore = createGore({ game: 'goofy', THREE, parent: world, style: st.style, rng: createRng(5) }), combat = createCombat({ gore });
  cb = { gore, combat, hp: 100, kills: 0, taken: 0, last: '', a: 0, fireT: 0, rockT: 3, slashT: 0, respT: 0, spawn: 0, byKind: {}, car: { x: 36, y: 0, z: 0, vx: 0, vz: 0, speed: 12, radius: 1.8 }, tracers: [], reset: 0,
    threats: createThreats({ THREE, style: st.style, parent: world, combat, allowForced: true, rng: createRng(+Q.get('seed') || 9),
      onHitPlayer: (e) => { cb.hp = Math.max(0, cb.hp - e.damage); cb.taken += e.damage; cb.last = e.kind + ' −' + Math.round(e.damage); cb.byKind[e.kind] = (cb.byKind[e.kind] || 0) + 1; },
      onKill: () => { cb.kills++; } }) };
  const tm = new THREE.LineBasicMaterial({ color: 0xffe27a });
  for (let i = 0; i < 6; i++) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]); const l = new THREE.Line(g, tm); l.visible = false; world.add(l); cb.tracers.push({ l, t: 0 }); }
  wild = createWildlife({ THREE, style: st.style, parent: world, rng: createRng(17), radius: 260, onKill: () => { cb.kills++; } });
  wild.addPlan(planSpawn('taiga', { rng: createRng(23), anchor: { x: 0, z: 0 }, animalRange: [10, 28], density: 0.6, maxAnimals: 6, threat: 'none' }));
  cam.dist = +(Q.get('dist') || 118); cam.el = +(Q.get('el') || 0.82); cam.target.set(+(Q.get('tx') || 0), 0, +(Q.get('tz') || 0)); cam.userDist = 0;
}
const MON = ['wendigo', 'mutant_cow', 'rock_troll', 'rat_king', 'sand_colossus', 'spider', 'cursed_birch'];
function tracer(x0, y0, z0, x1, y1, z1) {
  const t = cb.tracers.find((q) => q.t <= 0); if (!t) return;
  const a = t.l.geometry.attributes.position; a.setXYZ(0, x0, y0, z0); a.setXYZ(1, x1, y1, z1); a.needsUpdate = true; t.l.visible = true; t.t = 0.07;
}
function combatStep(dt) {
  const c = cb.car, R = 36, sp = Math.max(6, st.speed || 12);
  cb.a += sp / R * dt; c.x = Math.cos(cb.a) * R; c.z = Math.sin(cb.a) * R; c.vx = -Math.sin(cb.a) * sp; c.vz = Math.cos(cb.a) * sp; c.speed = sp;
  playerMesh.position.set(c.x, 0, c.z); playerMesh.rotation.y = Math.atan2(-c.vx, -c.vz);
  // réapparition : seulement par la règle (ici « forcé », réservé à la démo), jamais plus de 5 à la fois
  cb.respT -= dt;
  if (cb.respT <= 0 && cb.threats.stats().active < 4) { cb.respT = 4; const n = 5 - cb.threats.stats().active; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, d = 75 + Math.random() * 15; cb.threats.add(MON[(cb.spawn++) % MON.length], { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d, reason: 'forcé' }); } }
  cb.threats.update(dt, c, { difficulty: st.difficulty });
  cb.gore.update(dt);
  if (cb.hp <= 0) { cb.reset += dt; if (cb.reset > 2.5) { cb.hp = 100; cb.reset = 0; } }
  const T = cb.threats.targets().concat(wild.targets());
  for (const t of cb.tracers) if (t.t > 0) { t.t -= dt; if (t.t <= 0) t.l.visible = false; }
  if (Q.get('autofire') !== '0' && T.length) {
    let best = null, bd = 1e9; for (const t of T) { const d = Math.hypot(t.group.position.x - c.x, t.group.position.z - c.z); if (d < bd) { bd = d; best = t; } }
    cb.fireT -= dt; cb.rockT -= dt; cb.slashT -= dt;
    if (best && bd < 70 && cb.fireT <= 0) {                                   // mitrailleuse : rafale avec dispersion
      cb.fireT = 0.11; const g = best.group.position, sx = (Math.random() - 0.5) * 1.6, sz = (Math.random() - 0.5) * 1.6, y1 = best.info.height * (0.35 + Math.random() * 0.5);
      tracer(c.x, 1.3, c.z, g.x + sx, y1, g.z + sz);
      combat_(T, { x: c.x, y: 1.3, z: c.z }, { x: g.x + sx + (g.x - c.x) * 0.3, y: y1, z: g.z + sz + (g.z - c.z) * 0.3 });
    }
    if (best && bd < 55 && bd > 12 && cb.rockT <= 0) { cb.rockT = 5; const g = best.group.position; const r = cb.combat.explode(T, { x: g.x, y: 0.4, z: g.z }, 6, { damage: 90 }); for (const q of r) cb.threats.knock(q.target, q.knock); }
    if (bd < 4.5 && cb.slashT <= 0) { cb.slashT = 0.5; const q = cb.combat.slash(T, { x: c.x - c.vz / sp * 2.5, y: 0.8, z: c.z + c.vx / sp * 2.5 }, { x: c.x + c.vz / sp * 2.5, y: 0.8, z: c.z - c.vx / sp * 2.5 }, { damage: 28, radius: 1.2 }); for (const r of q) cb.threats.knock(r.target, r.knock); }
  }
  if (wild) wild.update(dt, { x: c.x, y: 0, z: c.z, speed: sp }, cb.threats.list().filter((m) => !m.dead).map((m) => ({ x: m.x, z: m.z })));
}
function combat_(T, p0, p1) { cb.combat.shoot(T, p0, p1, { damage: 9 }); }
let ms = 0, shown = 0, tick = 0;
function budgetText() {
  const r = renderer.info.render;
  if (runMode === 'crowd') return '<b>' + items.length + ' animaux ' + (st.inst ? 'instanciés' : 'individuels') + '</b><br>' + r.calls + ' appels de rendu · ' + (r.triangles / 1000).toFixed(1) + ' k triangles<br>' + ms.toFixed(2) + ' ms CPU / image (JS + soumission)';
  if (runMode === 'combat') { const t = cb.threats.stats(), g = cb.gore.stats(); return '<b>Voiture ' + Math.round(cb.hp) + ' / 100</b>' + (cb.hp <= 0 ? ' · détruite' : '') + ' · dernier coup : ' + (cb.last || '—') + '<br>monstres ' + t.active + ' · tués ' + cb.kills + ' · coups reçus ' + t.hitsOnPlayer + ' (' + Object.keys(cb.byKind).map((k) => k + ' ' + cb.byKind[k]).join(', ') + ')<br>gore : ' + g.drops + ' gouttes, ' + g.decals + ' taches, ' + g.chunks + ' morceaux<br>' + r.calls + ' appels de rendu · ' + ms.toFixed(2) + ' ms CPU / image<br><small>apparition : ' + JSON.stringify(t.byReason).replace(/[{}"]/g, '') + '</small>'; }
  if (runMode === 'herd') { const k = wild.stats(), c = wild.crowds.stats(); return '<b>' + k.animals + ' animaux en ' + k.herds + ' troupeaux</b><br>calmes ' + k.calm + ' · alertes ' + k.alert + ' · en fuite ' + k.flee + '<br>LOD : ' + c.lod0 + ' détaillés, ' + c.lod1 + ' fusionnés<br>' + r.calls + ' appels de rendu · ' + ms.toFixed(2) + ' ms CPU / image'; }
  const k = life.stats(); return '<b>Ambiance : ' + k.birds + ' oiseaux, ' + k.fish + ' poissons, ' + k.insects + ' insectes</b><br>LOD : ' + k.lod0 + ' détaillés, ' + k.lod1 + ' fusionnés<br>' + r.calls + ' appels de rendu · ' + (r.triangles / 1000).toFixed(1) + ' k triangles<br>' + ms.toFixed(2) + ' ms CPU / image';
}

// ---------- interface ----------
function seg(host, entries, get, set) {
  host.innerHTML = '';
  for (const [v, label] of entries) {
    const b = document.createElement('button'); b.className = 'b' + (get() === v ? ' on' : ''); b.textContent = label;
    b.onclick = () => { set(v); [...host.children].forEach((c) => c.classList.toggle('on', c === b)); }; host.appendChild(b);
  }
}
seg($('biomes'), [['all', 'Tous'], ...BIOME_IDS.map((b) => [b, BIOMES[b].label]), ['ambient', 'Ambiance'], ['library', 'Bibliothèque']], () => st.biome, (v) => { st.biome = v; st.focus = null; buildGallery(); refreshChance(); });
seg($('styles'), [['lowpoly', 'Lowpoly'], ['voxel', 'Voxel']], () => st.style, (v) => { st.style = v; runMode === 'combat' ? runCombat() : runMode === 'herd' ? runHerd() : runMode === 'crowd' ? runCrowd(st.n, st.inst) : runMode === 'ambient' ? runAmbient() : fieldMode ? runField() : buildGallery(); });
seg($('anims'), [['idle', 'Repos'], ['walk', 'Marche'], ['run', 'Course']], () => st.anim, (v) => { st.anim = v; applyAnim(); });
const fmt = { hour: (v) => v + ' h', speed: (v) => v + ' m/s', research: (v) => v + ' / 6', difficulty: (v) => v };
for (const k of ['hour', 'speed', 'research', 'difficulty']) {
  $(k).value = st[k]; $('v-' + k).textContent = fmt[k](st[k]);
  $(k).oninput = () => { st[k] = +$(k).value; $('v-' + k).textContent = fmt[k](st[k]); refreshChance(); };
}
function refreshChance() {
  const b = st.biome === 'all' || st.biome === 'ambient' || st.biome === 'library' ? 'taiga' : st.biome, c = { hour: st.hour, speed: st.speed, research: st.research, difficulty: st.difficulty }, m = monsterChance(b, c), s = spiderChance(b, c), f = m.factors;
  $('chance').innerHTML = '<div class="big">' + Math.round(m.chance * 100) + ' %</div>' + BIOMES[b].label + ' : ' + listCreatures({ biome: b, kind: 'monster' })[0].name +
    '<small>base ' + Math.round(m.base * 100) + ' % × heure ' + f.time.toFixed(2) + ' × vitesse ' + f.speed.toFixed(2) + ' × recherche ' + f.research.toFixed(2) + ' × difficulté ' + f.difficulty.toFixed(2) + '</small>' +
    '<small>Araignée géante : ' + Math.round(s.chance * 100) + ' % (si pas de monstre)</small>';
  const day = 0.5 - 0.5 * Math.cos(st.hour / 24 * 6.2832), k = 0.25 + 0.75 * Math.min(1, day * 1.6);
  hemi.intensity = 0.85 * k; sun.intensity = 0.9 * k; scene.background = srgb(0x47d6fd).multiplyScalar(0.25 + 0.75 * k);
}
$('cross').onclick = () => runField();
$('crowdI').onclick = () => runCrowd(st.n, true);
$('crowdS').onclick = () => runCrowd(st.n, false);
$('amb').onclick = () => runAmbient();
$('herd').onclick = () => runHerd();
$('cbt').onclick = () => runCombat();

// ---------- boucle ----------
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); if (runMode === 'gallery') buildGallery(); });
const v3 = new THREE.Vector3();
function step(dt) {
  if (life) life.update(dt, focus, { hour: st.hour, density: 1 });
  if (cb) combatStep(dt);
  else if (wild) { const sp = Math.max(st.speed, 4); player.z -= sp * dt; if (player.z < -58) player.z = 58; player.speed = sp; playerMesh.position.set(0, 0, player.z); wild.update(dt, { x: 0, y: 0, z: player.z, speed: sp }, []); }
  if (crowdSet) crowdSet.update(dt, camera.position, null);
  for (const it of items) {
    const cr = it.cr;
    if (it.wander) {
      const g = cr.group, sp = cr.speed;
      it.turnT -= dt; if (it.turnT <= 0) { it.turnT = 2 + Math.random() * 4; it.dh = (Math.random() - 0.5) * 1.2; }
      it.h += it.dh * dt;
      if (Math.abs(g.position.x) > 55 || Math.abs(g.position.z) > 55) { it.h = Math.atan2(g.position.x, g.position.z); it.dh = 0; }
      g.position.x -= Math.sin(it.h) * sp * dt; g.position.z -= Math.cos(it.h) * sp * dt; g.rotation.y = it.h;
      if (!it.inst) cr.update(dt);
      continue;
    }
    if (it.field) {
      const g = cr.group, sp = cr.speed;
      if (sp > 0.05) {
        if (it.threat) { const d = Math.hypot(g.position.x, g.position.z); if (d > 5) { cr.face(-g.position.x, -g.position.z); g.position.x += -g.position.x / d * sp * dt; g.position.z += -g.position.z / d * sp * dt; } }
        else { g.position.x -= Math.sin(g.rotation.y) * sp * dt * 0.5; g.position.z -= Math.cos(g.rotation.y) * sp * dt * 0.5; }
      }
    } else if (cr.speed > 0.05 && !it.still && !(st.focus && items.length === 1)) {
      it.a += cr.speed / it.R * dt; const g = cr.group;
      g.position.set(it.cx + Math.cos(it.a) * it.R, 0, it.cz + Math.sin(it.a) * it.R); cr.face(-Math.sin(it.a), Math.cos(it.a));
    }
    cr.update(dt);
  }
}
function frame() {
  const t0 = performance.now();
  if (Q.get('pause') !== '1') step(1 / 60);
  placeCamera();
  const w = innerWidth, h = innerHeight;
  for (const l of labels) { const o = l.it.cr.group.position; v3.set(o.x, o.y + l.it.cr.info.height + 0.4, o.z).project(camera); l.d.style.left = (v3.x * 0.5 + 0.5) * w + 'px'; l.d.style.top = (-v3.y * 0.5 + 0.5) * h + 'px'; }
  renderer.render(scene, camera);
  ms += (performance.now() - t0 - ms) * 0.1;
  if ((runMode === 'crowd' || runMode === 'ambient' || runMode === 'herd' || runMode === 'combat') && ++tick % 15 === 0) $('report').innerHTML = budgetText();
  requestAnimationFrame(frame);
}
resize(); refreshChance();
if (st.mode === 'field') runField(+Q.get('seed') || 5);
else if (st.mode === 'crowd') runCrowd(+(Q.get('n') || 80), Q.get('instanced') !== '0');
else if (st.mode === 'ambient') runAmbient();
else if (st.mode === 'herd') runHerd();
else if (st.mode === 'combat') runCombat();
else buildGallery();
if (Q.get('az') !== null && !Q.get('dist')) cam.userDist = 0;
for (let i = 0, n = +(Q.get('warm') || 0) * 60; i < n; i++) step(1 / 60);
document.documentElement.dataset.ready = '1';
frame();
