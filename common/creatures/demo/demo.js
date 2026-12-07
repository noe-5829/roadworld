// Démo des créatures : galerie (toutes les créatures, par biome), mode « traversée » qui appelle spawnForBiome.
// Adresse : ?biome=taiga|birch|desert|plains|mountain|city|all · ?style=lowpoly|voxel · ?anim=idle|walk|run
//           ?focus=spider (une seule créature) · ?hour=0 · ?speed=30 · ?research=3 · ?difficulty=1 · ?mode=field&seed=5
//           ?az=0.6&el=0.4&dist=20 (caméra) · ?ui=0 (sans panneau) · ?pause=1 (fige) · ?warm=3 (avance l'animation de 3 s)
import { createCreature, listCreatures, spawnForBiome, monsterChance, spiderChance, createRng, BIOMES, BIOME_IDS } from '../index.js';

const THREE = window.THREE, Q = new URLSearchParams(location.search);
const st = {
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
const PAD = { taiga: 0x3e6b4a, birch: 0x8fbf6a, desert: 0xc29c68, plains: 0x62c55b, mountain: 0x8a8478, city: 0x7e6c5e };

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
let items = [], labels = [], fieldMode = false;
function clearWorld() {
  for (const it of items) it.cr.dispose();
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
function buildGallery() {
  fieldMode = false; clearWorld();
  const all = st.biome === 'all' && !st.focus, blocks = [], list = st.biome === 'all' ? BIOME_IDS : [st.biome];
  for (const b of list) {
    const ids = [...listCreatures({ biome: b, kind: 'animal' }), ...listCreatures({ biome: b, kind: 'monster' })].map((c) => c.id);
    if (!all) ids.push('spider');
    blocks.push({ b, ids });
  }
  if (all) blocks.push({ b: 'spider', ids: ['spider'] });
  if (st.focus) { blocks.length = 0; blocks.push({ b: st.biome === 'all' ? 'plains' : st.biome, ids: st.focus.split(',') }); }
  const cell = 8, rowH = 8, cols = all ? 2 : 1, rows = Math.ceil(blocks.length / cols), maxIds = Math.max(...blocks.map((x) => x.ids.length));
  const bw = maxIds * cell, W = bw * cols, H = rows * rowH;
  blocks.forEach((blk, bi) => {
    const col = bi % cols, row = Math.floor(bi / cols), alone = all && bi === blocks.length - 1 && blocks.length % 2 === 1;
    const bx = alone ? 0 : (col - (cols - 1) / 2) * bw, z0 = (row - (rows - 1) / 2) * rowH;
    addPad(bx, z0, blk.ids.length * cell, rowH - 0.4, PAD[blk.b] || PAD.mountain);
    blk.ids.forEach((id, i) => {
      const cr = createCreature(id, { style: st.style, variant: 0 }), cx = bx + (i - (blk.ids.length - 1) / 2) * cell;
      const R = Math.max(1.4, Math.min(3.2, cr.info.radius * 1.4));
      const it = { cr, cx, cz: z0, R, a: Math.random() * 6.28 };
      cr.group.position.set(cx + R, 0, z0); cr.face(1, 0); world.add(cr.group); items.push(it); addLabel(it);
    });
  });
  document.body.classList.toggle('many', items.length > 8);
  const aspect = innerWidth / innerHeight, f = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  if (all) cam.el = +(Q.get('el') || 0.8);
  const need = Math.max(W * 0.55 / aspect, (H * Math.sin(cam.el) + 4) * 0.62, 7);
  cam.dist = need / f * (all ? 1.85 : 1.9) + 3;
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
  const b = st.biome === 'all' ? 'taiga' : st.biome;
  fieldMode = true; clearWorld();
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
  $('report').innerHTML = plan.label + ' : <b>' + plan.animals.length + '</b> animaux · ' + (t ? 'menace : <b>' + plan.creatures[plan.creatures.length - 1].name + '</b> (chance ' + Math.round(t.chance * 100) + ' %, tirage ' + t.roll.toFixed(2) + ')' : 'aucune menace cette fois (monstre ' + Math.round(plan.chances.monster.chance * 100) + ' %, araignée ' + Math.round(plan.chances.spider.chance * 100) + ' %)');
  cam.dist = 52; cam.target.set(0, 1, -10); cam.az = 0; cam.el = 0.6;
}

// ---------- interface ----------
function seg(host, entries, get, set) {
  host.innerHTML = '';
  for (const [v, label] of entries) {
    const b = document.createElement('button'); b.className = 'b' + (get() === v ? ' on' : ''); b.textContent = label;
    b.onclick = () => { set(v); [...host.children].forEach((c) => c.classList.toggle('on', c === b)); }; host.appendChild(b);
  }
}
seg($('biomes'), [['all', 'Tous'], ...BIOME_IDS.map((b) => [b, BIOMES[b].label])], () => st.biome, (v) => { st.biome = v; st.focus = null; buildGallery(); refreshChance(); });
seg($('styles'), [['lowpoly', 'Lowpoly'], ['voxel', 'Voxel']], () => st.style, (v) => { st.style = v; fieldMode ? runField() : buildGallery(); });
seg($('anims'), [['idle', 'Repos'], ['walk', 'Marche'], ['run', 'Course']], () => st.anim, (v) => { st.anim = v; applyAnim(); });
const fmt = { hour: (v) => v + ' h', speed: (v) => v + ' m/s', research: (v) => v + ' / 6', difficulty: (v) => v };
for (const k of ['hour', 'speed', 'research', 'difficulty']) {
  $(k).value = st[k]; $('v-' + k).textContent = fmt[k](st[k]);
  $(k).oninput = () => { st[k] = +$(k).value; $('v-' + k).textContent = fmt[k](st[k]); refreshChance(); };
}
function refreshChance() {
  const b = st.biome === 'all' ? 'taiga' : st.biome, c = { hour: st.hour, speed: st.speed, research: st.research, difficulty: st.difficulty }, m = monsterChance(b, c), s = spiderChance(b, c), f = m.factors;
  $('chance').innerHTML = '<div class="big">' + Math.round(m.chance * 100) + ' %</div>' + BIOMES[b].label + ' : ' + listCreatures({ biome: b, kind: 'monster' })[0].name +
    '<small>base ' + Math.round(m.base * 100) + ' % × heure ' + f.time.toFixed(2) + ' × vitesse ' + f.speed.toFixed(2) + ' × recherche ' + f.research.toFixed(2) + ' × difficulté ' + f.difficulty.toFixed(2) + '</small>' +
    '<small>Araignée géante : ' + Math.round(s.chance * 100) + ' % (si pas de monstre)</small>';
  const day = 0.5 - 0.5 * Math.cos(st.hour / 24 * 6.2832), k = 0.25 + 0.75 * Math.min(1, day * 1.6);
  hemi.intensity = 0.85 * k; sun.intensity = 0.9 * k; scene.background = srgb(0x47d6fd).multiplyScalar(0.25 + 0.75 * k);
}
$('cross').onclick = () => runField();

// ---------- boucle ----------
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); if (!fieldMode) buildGallery(); });
const v3 = new THREE.Vector3();
function step(dt) {
  for (const it of items) {
    const cr = it.cr;
    if (it.field) {
      const g = cr.group, sp = cr.speed;
      if (sp > 0.05) {
        if (it.threat) { const d = Math.hypot(g.position.x, g.position.z); if (d > 5) { cr.face(-g.position.x, -g.position.z); g.position.x += -g.position.x / d * sp * dt; g.position.z += -g.position.z / d * sp * dt; } }
        else { g.position.x -= Math.sin(g.rotation.y) * sp * dt * 0.5; g.position.z -= Math.cos(g.rotation.y) * sp * dt * 0.5; }
      }
    } else if (cr.speed > 0.05 && !(st.focus && items.length === 1)) {
      it.a += cr.speed / it.R * dt; const g = cr.group;
      g.position.set(it.cx + Math.cos(it.a) * it.R, 0, it.cz + Math.sin(it.a) * it.R); cr.face(-Math.sin(it.a), Math.cos(it.a));
    }
    cr.update(dt);
  }
}
function frame() {
  if (Q.get('pause') !== '1') step(1 / 60);
  placeCamera();
  const w = innerWidth, h = innerHeight;
  for (const l of labels) { const o = l.it.cr.group.position; v3.set(o.x, l.it.cr.info.height + 0.4, o.z).project(camera); l.d.style.left = (v3.x * 0.5 + 0.5) * w + 'px'; l.d.style.top = (-v3.y * 0.5 + 0.5) * h + 'px'; }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
resize(); refreshChance();
if (st.mode === 'field') runField(+Q.get('seed') || 5); else buildGallery();
if (Q.get('az') !== null && !Q.get('dist')) cam.userDist = 0;
for (let i = 0, n = +(Q.get('warm') || 0) * 60; i < n; i++) step(1 / 60);
document.documentElement.dataset.ready = '1';
frame();
