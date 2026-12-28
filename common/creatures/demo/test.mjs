// Test des créatures sans navigateur : node common/creatures/demo/test.mjs   (code de sortie 1 si un contrôle échoue)
// Utilise le three.js et le GLTFLoader du dépôt, et les vrais modèles .glb. Ne vérifie PAS le rendu à l'écran.
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const load = (p) => import(pathToFileURL(path.join(root, p)).href);
globalThis.self = globalThis; globalThis.window = globalThis;
for (const f of ['three/three.min.js', 'three/GLTFLoader.js', 'meshopt/meshopt_decoder.js']) vm.runInThisContext(fs.readFileSync(path.join(root, 'vendor', f), 'utf8'));   // les .glb sont compressés (meshopt)
await globalThis.MeshoptDecoder.ready;
const THREE = globalThis.THREE, RealLoader = THREE.GLTFLoader;
THREE.GLTFLoader = function () { return { setMeshoptDecoder() {}, load(url, ok, _p, ko) { try { const b = fs.readFileSync(fileURLToPath(url)); const real = new RealLoader(); real.setMeshoptDecoder(globalThis.MeshoptDecoder); real.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '', ok, ko); } catch (e) { ko(e); } } }; };

const C = await load('common/creatures/index.js');
const { loadLibrary, staticDef, LIBRARY } = await load('common/creatures/glb.js');
const { createThreats } = await load('common/creatures/threats.js');
const { createCombat } = await load('common/creatures/combat.js');
const { planSpawn } = await load('common/creatures/spawn.js');
const { BIOMES, TUNING } = await load('common/creatures/biomes.js');
const H = await load('games/goofy/animals/herd.js');

let fails = 0, passed = 0;
const check = (name, ok, info = '') => { if (ok) passed++; else { fails++; console.log('ÉCHEC', name, info); } };
const seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const TG = (x = 0, z = 0) => ({ x, y: 0, z, vx: 0, vz: 0, speed: 0, radius: 1.5 });

// 1. toutes les espèces : création, animation, blessure, mort, nettoyage, sans valeur invalide
const list = C.listCreatures({});
await loadLibrary(THREE, list.filter((s) => s.glb && LIBRARY[s.id] && LIBRARY[s.id].static).map((s) => s.id));
for (const s of list) {
  if (s.glb && !(LIBRARY[s.id] && LIBRARY[s.id].static)) continue;           // modèles à squelette : textures, hors de Node
  try {
    const c = C.createCreature(s.id, { THREE, lod: true });
    c.setSpeed(2); for (let i = 0; i < 20; i++) { c.detailByDistance(10); c.update(0.05); }
    c.damage(c.maxHp * 0.7, {}); c.strike(0.3); for (let i = 0; i < 20; i++) c.update(0.05);
    c.damage(c.maxHp * 2, {}); for (let i = 0; i < 20; i++) c.update(0.05);
    let bad = false; c.group.updateMatrixWorld(true); c.group.traverse((o) => { if (o.matrixWorld.elements.some((v) => !Number.isFinite(v))) bad = true; });
    check('espèce ' + s.id, !bad && c.dead, bad ? 'matrice invalide' : 'ne meurt pas');
    c.dispose();
  } catch (e) { check('espèce ' + s.id, false, e.message); }
}

// 2. chaque biome : monstre, dinosaure et araignée apparaissent et peuvent être tués
const combat = createCombat({});
for (const b of Object.keys(BIOMES)) for (const [kind, dinos] of [['monster', false], ['monster', true], ['spider', false]]) {
  if (dinos && !BIOMES[b].dino) continue;
  const T = createThreats({ THREE, style: 'lowpoly', groundAt: () => 0 });
  const plan = planSpawn(b, { anchor: { x: 0, z: 0 }, heading: 0, groundAt: () => 0, animals: false, threat: kind, decided: true, dinos, rare: false, rng: seeded() });
  const m = T.addFromPlan(plan, {})[0], label = `${b} ${kind}${dinos ? ' dino' : ''}`;
  if (!m) { check('apparition ' + label, false); continue; }
  for (let i = 0; i < 300 && !m.cr.dead; i++) { combat.explode(T.targets(), { x: m.x, y: 1, z: m.z }, 30, 200); T.update(0.05, TG(30, 0), {}); }
  check('tué ' + label, m.cr.dead);
}

// 3. modèles sans squelette : pattes, maillage lointain, morsure sans bouger les pieds
for (const id of ['lib_sheep', 'lib_pig', 'lib_llama', 'lib_zebra', 'lib_pug']) check('4 pattes ' + id, staticDef(THREE, id).limbGeos.length === 4);
// coupe nette : aucun morceau du corps ne pend sous la hauteur des hanches (sinon des « dents » restent accrochées quand les pattes bougent)
for (const id of ['lib_sheep', 'lib_pig', 'lib_llama', 'lib_zebra', 'lib_pug']) {
  const d = staticDef(THREE, id), hip = Math.min(...d.def.limbs.map((l) => l.pivot[1])), p = d.geo.attributes.position.array; let under = 0;
  for (let i = 1; i < p.length; i += 3) if (p[i] < hip - 0.002) under++;
  check('coupe nette ' + id, under === 0, under + ' sommets du corps sous les hanches');
}
for (const id of ['lib_trex', 'lib_raptor', 'lib_triceratops', 'lib_stegosaurus', 'lib_apatosaurus', 'lib_para']) {
  const d = staticDef(THREE, id), c = C.createCreature(id, { THREE, lod: true });
  check('lointain plus léger ' + id, c.lod1Tris > 0 && c.lod1Tris < d.tris * 0.6, `${c.lod1Tris}/${d.tris}`);
  const base = d.geo.attributes.position.array;
  c.update(0.05); c.strike(0.4); for (let i = 0; i < 11; i++) c.update(0.05);
  let body = null; c.group.traverse((o) => { if (o.isMesh && o.visible && !body) body = o; });
  const p = body.geometry.attributes.position.array; let top = 0, feet = 0, moved = 0;
  for (let i = 1; i < base.length; i += 3) top = Math.max(top, base[i]);
  for (let i = 0; i < base.length; i += 3) { const dd = Math.hypot(p[i] - base[i], p[i + 1] - base[i + 1], p[i + 2] - base[i + 2]); moved = Math.max(moved, dd); if (base[i + 1] < top * 0.08) feet = Math.max(feet, dd); }
  check('morsure ' + id, moved > 0.2 && feet < 0.001, `mouvement ${moved.toFixed(2)} pieds ${feet.toFixed(3)}`);
  c.dispose();
}

// 4. monstres : contournent l'eau sans y entrer, plus hardis la nuit
for (const [name, lake] of [['lac', [[0, 0, 14]]], ['barrière 100 m', [[0, -36, 16], [0, -18, 16], [0, 0, 16], [0, 18, 16], [0, 36, 16]]]]) {
  const wet = (x, z) => lake.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);
  const T = createThreats({ THREE, style: 'lowpoly', groundAt: () => 0, accept: (x, z) => !wet(x, z), allowForced: true, rng: () => 0.5 });
  const m = T.add('wendigo', { x: -38, z: 0, yaw: Math.PI / 2, reason: 'forcé' }); let inWater = 0, min = 1e9;
  for (let t = 0; t < 150 && min > 9; t += 0.05) { T.update(0.05, TG(38, 0), { difficulty: 0.3 }); if (wet(m.x, m.z)) inWater++; min = Math.min(min, Math.hypot(m.x - 38, m.z)); }
  check('contourne ' + name, min <= 9 && inWater === 0, `distance ${min.toFixed(0)}, images dans l'eau ${inWater}`);
}
for (const night of [0, 1]) {
  const T = createThreats({ THREE, style: 'lowpoly', groundAt: () => 0, allowForced: true, rng: () => 0.5 });
  const m = T.add('wendigo', { x: -105, z: 0, reason: 'forcé' }); m.st = 'idle';
  for (let i = 0; i < 200; i++) T.update(0.05, TG(), { night });
  check(night ? 'repère de nuit à 105 m' : 'ne repère pas de jour à 105 m', night ? m.st !== 'idle' : m.st === 'idle', m.st);
}

// 4 bis. blessures : un monstre presque mort s'enfuit, un blessé avance moins vite
{
  const run = (hp) => {
    const T = createThreats({ THREE, style: 'lowpoly', groundAt: () => 0, allowForced: true, rng: () => 0.5 });
    const m = T.add('wendigo', { x: -30, z: 0, yaw: -Math.PI / 2, reason: 'forcé' }); m.fled = true;
    if (hp < 1) m.cr.damage(m.cr.maxHp * (1 - hp), {});
    let top = 0; for (let i = 0; i < 80; i++) { T.update(0.05, TG(), {}); top = Math.max(top, m.sp); }
    return { d: Math.hypot(m.x, m.z), st: m.st, top };
  };
  const whole = run(1), hurt = run(0.2), dying = run(0.08);
  check('presque mort : il fuit', dying.d > 30 && dying.st === 'retreat', `distance ${dying.d.toFixed(0)}, état ${dying.st}`);
  check('blessé : il ralentit', hurt.top < whole.top * 0.9, `${hurt.top.toFixed(2)} contre ${whole.top.toFixed(2)}`);
}

// 5. rencontres rares
{
  const rng = seeded(1); let n = 0, rare = 0;
  for (let i = 0; i < 20000; i++) { const p = planSpawn('taiga', { anchor: { x: 0, z: 0 }, heading: 0, groundAt: () => 0, animals: false, hour: 23, rng }); if (p.threat && p.threat.role === 'monster') { n++; if (p.threat.rare) rare++; } }
  check('fréquence des alphas', Math.abs(rare / n - TUNING.rareChance) < 0.02, `${rare}/${n}`);
}

// 6. troupeaux de Goofy : alerte, charge, sommeil
{
  const mk = (x, id = 'lib_triceratops') => ({ x, z: 0, herd: 1, sc: 1, state: 'idle', t: 1, sp: 0, glb: { id } });
  const herd = [mk(20), mk(30), mk(150)]; herd[0].state = 'flee';
  check('alerte du troupeau', H.alarmHerd(herd, herd[0], 0, 0) === 1 && herd[2].state === 'idle');
  const hits = (speed, onFoot) => { const a = mk(20); let n = 0; for (let i = 0; i < 300; i++) { if (H.chargeStep(a, 0.05, { pd: Math.abs(a.x), dx: a.x, dz: 0, speed, reach: 4, onFoot }, () => n++, () => 0)) a.x -= a.sp * 0.05; } return n; };
  check('charge voiture lente', hits(8, false) === 1);
  check('pas de charge rapide ou à pied', hits(30, false) === 0 && hits(8, true) === 0);
  const s = {}, step = (daylight, pd, speed, dt = 0.1) => H.sleepStep(s, dt, { daylight, pd, speed }, () => 0.1);
  check('sommeil', !step(1, 100, 0) && step(0, 100, 0) && !step(0, 15, 10) && !step(0, 100, 0, 10) && step(0, 100, 0, 20));
}

console.log(`créatures : ${passed} contrôles réussis, ${fails} échec(s)`);
process.exit(fails ? 1 : 0);
