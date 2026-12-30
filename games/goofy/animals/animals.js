// Groupe de modules (52-animals.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { alarmHerd, chargeStep, sleepStep } from './herd.js';
import { addSplat, bleed } from '../fx/fx.js';
import { $, save } from '../player/player-1.js';
import { camera, renderer, scene } from '../render/render-1.js';
import { LIBRARY, createCreature, isLoaded, loadLibrary } from '../../../common/creatures/index.js';
import { biomeAt, clamp, normAngle, roadOffset, surfaceAt, CH, WATER } from '../world/world-1.js';
import { rouletteBiome, chunks } from '../world/world-2.js';

// ---------- où une bête peut poser le pied : ni dans l'eau, ni dans un arbre, un rocher, une maison ou un poteau (les « solids » des morceaux de terrain)
/** Rayon au sol d'une bête selon sa longueur (m). */
export const footRadius = (length) => Math.max(0.35, Math.min(2.2, (length || 1.5) * 0.2));

export function canStand(x, z, r = 0.5) {
  if (surfaceAt(x, z) <= WATER + 0.35) return false;
  const m = r + 8;                                                          // marge : un obstacle du morceau voisin peut déborder
  for (let i = Math.floor((x - m) / CH); i <= Math.floor((x + m) / CH); i++) for (let j = Math.floor((z - m) / CH); j <= Math.floor((z + m) / CH); j++) {
    const c = chunks.get(i + ',' + j); if (!c) continue;
    for (const t of c.solids) { if (t.air) continue; const dx = x - t.x, dz = z - t.z, d = t.r + r; if (dx * dx + dz * dz < d * d) return false; }
  }
  return true;
}

/** Cap libre le plus proche du cap voulu (sonde à `look` mètres et à mi-chemin), ou null si tout est barré. */
export function freeHeading(x, z, yaw, r, look) {
  for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) {
    const h = yaw + a, sx = -Math.sin(h), sz = -Math.cos(h);
    if (canStand(x + sx * look, z + sz * look, r) && canStand(x + sx * look * 0.5, z + sz * look * 0.5, r)) return h;
  }
  return null;
}

/** Point libre le plus proche de (x, z), par cercles de 2 m ; null si rien à moins de 24 m. */
export function freeSpot(x, z, r) {
  if (canStand(x, z, r)) return [x, z];
  for (let d = 2; d <= 24; d += 2) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (canStand(px, pz, r)) return [px, pz]; }
  return null;
}


// ======== animals/52-animals.js ========
// ================= animaux =================
export const animals = [];
const MAXA = 14;                                                       // animaux à squelette : ~7 appels de rendu chacun
let animalTimer = 0.25;
// Les animaux viennent de la BIBLIOTHÈQUE (common/creatures/glb.js : modèles animés Quaternius, squelette et animations du pack). Plus aucun animal codé à la main.
// Chargement à la demande (~2 Mo par espèce, une ou deux à la fois, jamais tout au démarrage) ; un animal à squelette coûte 4 à 8 appels de rendu : on en garde peu
// (MAXA) et le module fige puis masque ceux qui sont loin (niveau de détail). Biomes de Goofy : 0 toundra, 1 taïga, 2 plaine, 3 forêt, 4 jungle, 5 savane, 6 désert, 7 badlands, 8 marais, 9 bouleaux.
const SPECIES_BY_BIOME = [
  ['lib_wolf', 'lib_husky', 'lib_fox'], ['lib_stag', 'lib_deer', 'lib_wolf', 'lib_fox'], ['lib_cow', 'lib_bull', 'lib_horse', 'lib_horse_white', 'lib_sheep', 'lib_pig', 'lib_zebra', 'lib_triceratops'],
  ['lib_deer', 'lib_stag', 'lib_fox', 'lib_wolf'], ['lib_fox', 'lib_wolf'], ['lib_horse', 'lib_donkey', 'lib_alpaca', 'lib_zebra', 'lib_llama'],
  ['lib_donkey', 'lib_alpaca', 'lib_stegosaurus'], ['lib_bull', 'lib_donkey', 'lib_alpaca', 'lib_apatosaurus'], ['lib_deer', 'lib_fox', 'lib_bull'], ['lib_deer', 'lib_stag', 'lib_fox', 'lib_para']
];
const HERD = { lib_deer: 3, lib_stag: 2, lib_cow: 3, lib_bull: 2, lib_horse: 3, lib_horse_white: 2, lib_donkey: 2, lib_alpaca: 3, lib_wolf: 2, lib_fox: 2, lib_husky: 2, lib_shiba: 2, lib_sheep: 4, lib_pig: 2, lib_llama: 2, lib_zebra: 3, lib_para: 3, lib_triceratops: 2, lib_stegosaurus: 2, lib_apatosaurus: 1 };
// gros herbivores (décision de Noé) : la voiture les tue ET prend des dégâts. Valeur = dégâts à pleine vitesse (35 m/s et plus) ; moins vite, moins de dégâts.
const HEAVY = { lib_para: 14, lib_stegosaurus: 24, lib_triceratops: 30, lib_apatosaurus: 45 };
/** Dégâts infligés à la voiture en écrasant la bête `id` à la vitesse `spd` (0 pour les petites bêtes). */
export function crushDamage(id, spd) { return HEAVY[id] ? Math.round(HEAVY[id] * clamp(spd / 35, 0.35, 1)) : 0; }
const LEGACY_ID = { cow: 'lib_cow', bull: 'lib_bull', deer: 'lib_deer', stag: 'lib_stag', horse: 'lib_horse', donkey: 'lib_donkey', alpaca: 'lib_alpaca', fox: 'lib_fox', wolf: 'lib_wolf', husky: 'lib_husky', shiba: 'lib_shiba', sheep: 'lib_sheep', pig: 'lib_pig', llama: 'lib_llama', zebra: 'lib_zebra' };

const sphGeos = new Map();
export function sph(seg) { let g = sphGeos.get(seg); if (!g) { g = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65))); sphGeos.set(seg, g); } return g; }
const loading = new Set();
function ensureLoad(id) {                                            // chargement en arrière-plan, deux à la fois au plus
  if (loading.has(id) || loading.size >= 2 || isLoaded(THREE, id)) return;
  loading.add(id);
  loadLibrary(THREE, [id]).then(() => {
    try { const t = makeAnimal(id); t.g.position.set(0, -500, 0); scene.add(t.g); renderer.compile(scene, camera); scene.remove(t.g); t.glb.dispose(); } catch (e) { /* le préchauffage est facultatif */ }   // le shader des animaux est compilé ici, pas au premier animal visible
  }).catch(() => {}).then(() => loading.delete(id));
}
/** Un animal de la bibliothèque (le modèle doit être chargé : voir ensureLoad). name = id « lib_… » ou nom d'espèce de la v17 (cow, deer…). */
export function makeAnimal(name) {
  const id = LIBRARY[name] ? name : LEGACY_ID[name] || 'lib_cow';
  if (!isLoaded(THREE, id)) { ensureLoad(id); return { g: new THREE.Group(), legs: [], body: { castShadow: false }, glb: null, name: LIBRARY[id].legacy }; }   // pas encore chargé (le préchauffage du menu appelle makeAnimal tôt) : coquille vide, chargement lancé
  const cr = createCreature(id, { THREE, shadows: false, lod: true });   // lod : maillage lointain allégé, utilisé par detailByDistance (appelé dans updateAnimals)
  return { g: cr.group, legs: [], body: { castShadow: false }, glb: cr, name: LIBRARY[id].legacy };
}

export const auraGeo = new THREE.SphereGeometry(1, 14, 10);
export const auraMats = [null,
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })];
let herdSeq = 0;                                 // numéro de troupeau (les réactions se propagent entre membres)
function spawnAnimalHerd() {
  const ang = Math.random() * Math.PI * 2, dist = 55 + Math.random() * 300;
  const x = GS.P.x + Math.cos(ang) * dist, z = GS.P.z + Math.sin(ang) * dist;
  if (Math.abs(roadOffset(x, z)) < 11) return;
  if (GS.CITY.mask(x, z) > 0.05) return;
  const h = surfaceAt(x, z);
  if (h < -8 || h > 60) return;
  if (Math.abs(surfaceAt(x + 3, z) - h) / 3 > 0.5) return;
  biomeAt(x, z);
  const b = rouletteBiome(Math.random());
  const list = SPECIES_BY_BIOME[b];
  const name = list[Math.floor(Math.random() * list.length)];
  if (!isLoaded(THREE, name)) { ensureLoad(name); return; }            // pas encore chargé : on le demande, l'espèce arrivera au prochain essai
  const n = Math.min(HERD[name] + (Math.random() < 0.7 ? 1 : 0), MAXA - animals.length);
  const herd = ++herdSeq;
  for (let i = 0; i < n; i++) {
    const m = makeAnimal(name);
    const roll = Math.random(), tier = roll < 0.015 ? 2 : (roll < 0.085 ? 1 : 0);
    const sc = (0.9 + Math.random() * 0.2) * (tier === 2 ? 1.3 : tier === 1 ? 1.12 : 1);
    m.g.scale.setScalar(sc);
    let aura = null;
    if (tier) {
      const I = m.glb.info, H = I.height;
      aura = new THREE.Mesh(auraGeo, auraMats[tier]);
      aura.scale.set(I.length * 0.42 + 0.5, H * 0.62, I.length * 0.55 + 0.2);
      aura.position.y = H * 0.5;
      m.g.add(aura);
    }
    scene.add(m.g);
    const at = freeSpot(x + (Math.random() - 0.5) * 10, z + (Math.random() - 0.5) * 10, footRadius(m.glb.info.length));
    if (!at) { m.glb.dispose(); scene.remove(m.g); continue; }                    // pas de place : cette bête n'apparaît pas
    animals.push({
      herd, tier, aura, g: m.g, body: m.body, name: m.name, glb: m.glb, legs: m.legs, x: at[0], z: at[1], y: surfaceAt(at[0], at[1]),
      yaw: Math.random() * 6.283, tyaw: 0, sp: 0, state: 'idle', t: Math.random() * 4, phase: Math.random() * 6, sc, legsOn: true, n: 0
    });
  }
}

function removeAnimal(i) { const a = animals[i]; a.glb.dispose(); scene.remove(a.g); animals.splice(i, 1); }
let prefetched = false;
// rayon de choc : un gros herbivore (long de 8 à 20 m) se heurte aussi par le flanc, pas seulement près de son centre
function hitRadius(a) { const r = 2.4 * Math.max(0.8, a.sc); return a.glb && HEAVY[a.glb.id] ? Math.max(r, a.glb.info.length * 0.22) : r; }
export function updateAnimals(dt) {
  if (!prefetched) { prefetched = true; biomeAt(GS.P.x, GS.P.z); ensureLoad(SPECIES_BY_BIOME[rouletteBiome(Math.random())][0]); }   // UNE espèce en avance (~2 Mo, en arrière-plan) : des bêtes bientôt, sans peser sur le chargement
  animalTimer -= dt;
  if (animalTimer <= 0) { animalTimer = 0.42; if (animals.length < MAXA) spawnAnimalHerd(); }
  const pspd = GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);     // à pied : ni écrasées ni effrayées
  for (let i = animals.length - 1; i >= 0; i--) {
    const a = animals[i];
    const dx = a.x - GS.P.x, dz = a.z - GS.P.z, pd = Math.hypot(dx, dz);
    if (pd > 620) { removeAnimal(i); continue; }
    if (a.dead) { updateCorpse(a, dt); a.glb.update(dt); if (a.glb.removable || a.age > 45) removeAnimal(i); continue; }
    if (pd > 180 && (++a.n & 3)) continue;           // les bêtes lointaines se mettent à jour moins souvent
    {
      const sx = GS.P.x - GS.P.px, sz = GS.P.z - GS.P.pz, l2 = sx * sx + sz * sz;
      const tt = l2 > 1e-6 ? clamp(((a.x - GS.P.px) * sx + (a.z - GS.P.pz) * sz) / l2, 0, 1) : 0;
      if (GS.P.alt < 3 && pspd > 5 && Math.hypot(GS.P.px + sx * tt - a.x, GS.P.pz + sz * tt - a.z) < hitRadius(a)) {
        const dmg = crushDamage(a.glb && a.glb.id, pspd); killAnimal(a, pspd); if (dmg && GS.hurtPlayer) GS.hurtPlayer(dmg, 'monster'); continue; }
    }
    // la nuit : couchée (corps abaissé, pattes repliées sous le sol, animation figée) jusqu'à ce qu'on la dérange
    if (sleepStep(a, dt, { daylight: GS.daylight === undefined ? 1 : GS.daylight, pd, speed: pspd })) {
      a.state = 'sleep'; a.sp = 0; a.y = surfaceAt(a.x, a.z) - (a.glb.info.height || 1) * 0.3; a.glb.detailByDistance(pd); if (!a.slept) { a.glb.setSpeed(0); a.glb.update(dt); a.slept = true; }
      continue;
    }
    if (a.state === 'sleep') { a.state = 'idle'; a.t = 1; a.slept = false; }
    const charging = chargeStep(a, dt, { pd, dx, dz, speed: Math.hypot(GS.P.vx, GS.P.vz), reach: Math.max(hitRadius(a), a.glb ? a.glb.info.length * 0.45 : 0), onFoot: GS.onFoot }, (d) => { if (GS.hurtPlayer) GS.hurtPlayer(d, 'monster'); });
    if (charging) { /* la charge pilote le cap et la vitesse */ }
    else if (pd < 35 && pspd > 4) {
      if (a.state !== 'flee') { a.state = 'flee'; a.t = 6; alarmHerd(animals, a, GS.P.x, GS.P.z); }
      a.tyaw = Math.atan2(-dx, -dz); a.sp = 8 * a.sc;
    } else if (a.state === 'flee' && (pd > 90 || a.t <= 0)) { a.state = 'idle'; a.sp = 0; a.t = 2; }
    if (!charging) a.t -= dt;                                        // chargeStep décompte déjà son propre temps
    if (a.state !== 'flee' && a.state !== 'charge' && a.t <= 0) {
      a.t = 3 + Math.random() * 6;
      if (Math.random() < 0.55) { a.state = 'walk'; a.tyaw = Math.random() * 6.283; a.sp = 1.1 * a.sc; }
      else { a.state = 'idle'; a.sp = 0; }
    }
    a.yaw += clamp(normAngle(a.tyaw - a.yaw), -2.5 * dt, 2.5 * dt);
    if (a.sp > 0) {
      const nx = a.x - Math.sin(a.yaw) * a.sp * dt, nz = a.z - Math.cos(a.yaw) * a.sp * dt;
      const nh = surfaceAt(nx, nz);
      if (nh < -8 || Math.abs(nh - a.y) > 0.6 + a.sp * dt) { a.tyaw = Math.random() * 6.283; a.t = Math.min(a.t, 1); a.sp *= 0.3; }
      else if (!canStand(nx, nz, footRadius(a.glb.info.length))) {            // arbre, maison, eau devant : on prend le cap libre le plus proche
        const h = freeHeading(a.x, a.z, a.yaw, footRadius(a.glb.info.length), 1.5);
        if (h === null) { a.sp = 0; a.t = 0; } else { a.yaw = a.tyaw = h; const qx = a.x - Math.sin(h) * a.sp * dt, qz = a.z - Math.cos(h) * a.sp * dt; if (canStand(qx, qz, footRadius(a.glb.info.length))) { a.x = qx; a.z = qz; } }
      }
      else { a.x = nx; a.z = nz; }
    }
    // la voiture les repousse doucement
    if (pd < 2.8) { const nx = dx / (pd || 1), nz = dz / (pd || 1), qx = a.x + nx * (2.8 - pd), qz = a.z + nz * (2.8 - pd); if (canStand(qx, qz, footRadius(a.glb.info.length))) { a.x = qx; a.z = qz; } }
    a.y = surfaceAt(a.x, a.z);
    a.glb.setSpeed(a.sp / Math.max(0.5, a.sc));                      // les animations Walk / Gallop du pack suivent la vitesse
    a.glb.detailByDistance(pd);                                      // loin : animation figée puis masqué
    a.glb.update(dt);
  }
}

// ================= mort des animaux =================
GS.animalsKilled = save.a | 0;
export function killAnimal(a, spd) {
  const m = Math.sqrt(a.glb.info.length * a.glb.info.length * 0.2);
  a.dead = true; a.age = 0; a.state = 'dead'; a.sp = 0; a.bleed = 7; a.bt = 0;
  a.kvx = GS.P.vx * 0.8 + (Math.random() - 0.5) * 4; a.kvz = GS.P.vz * 0.8 + (Math.random() - 0.5) * 4;
  a.kvy = 6 + Math.random() * 8 + Math.min(spd, 60) * 0.15; a.spin = (Math.random() - 0.5) * 12;
  a.spin = 0;                                                         // l'animation Death du pack couche l'animal elle-même
  const dd = Math.hypot(GS.P.vx, GS.P.vz) || 1, wp = { x: a.x, y: a.y + 0.8, z: a.z };
  a.glb.kill({ dir: { x: GS.P.vx / dd, y: 0.3, z: GS.P.vz / dd } });
  if (GS.gore && GS.gore.enabled) GS.gore.kill({ group: { position: { x: a.x, y: a.y, z: a.z } }, info: a.glb.info, blood: a.glb.blood, detach: null }, wp, { x: GS.P.vx / dd, y: 0.3, z: GS.P.vz / dd }, 'ram');   // gore violent (Goofy seulement), en repère monde
  bleed(a.x, a.y + 0.8, a.z, 1.4 * m + 0.6, GS.P.vx, GS.P.vz);
  GS.animalsKilled++;
  if (a.aura) a.aura.visible = false;
  GS.rewardAnimal(a);
  GS.heatAdd(3 + 2 * (a.tier | 0), 'bête');
}
export function updateCorpse(a, dt) {
  a.age += dt;
  const sh = surfaceAt(a.x, a.z);
  if (a.kvy > 0 || a.y > sh + 0.05) {
    a.kvy -= 25 * dt; a.x += a.kvx * dt; a.z += a.kvz * dt; a.y += a.kvy * dt;
    a.g.rotation.z += a.spin * dt;
    if (a.y <= sh) { a.y = sh; a.kvy = 0; a.g.rotation.z = 0; if (a.rain && !a.landed) { a.landed = true; bleed(a.x, a.y + 0.5, a.z, 1, 0, 0); } }
  } else {
    a.kvx *= 0.9; a.kvz *= 0.9; a.x += a.kvx * dt; a.z += a.kvz * dt; a.y = surfaceAt(a.x, a.z);
    if (a.bleed > 0) {
      a.bleed -= dt; a.bt -= dt;
      if (a.bt <= 0) { a.bt = 0.15; bleed(a.x, a.y + 0.3, a.z, 0.25, 0, 0); addSplat(a.x + (Math.random() - 0.5) * 1.6, a.z + (Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.6); }
    }
  }
}

