// Groupe de modules (61-entities.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { TUNING } from '../../../common/creatures/index.js';
import { disposeObject } from '../../../common/render/index.js';
import { save } from '../player/player-1.js';
import { animals, killAnimal, makeAnimal, canStand, footRadius, freeHeading, freeSpot } from '../animals/animals.js';
import { bleed, puff } from '../fx/fx.js';
import { scene } from '../render/render-1.js';
import { lamC, mbox, mergeByMaterial } from '../tools/tools.js';
import { destroyTraffic, traffic } from '../traffic/traffic.js';
import { CH, ROAD_HALF, WATER, clamp, normAngle, roadOffset, surfaceAt } from '../world/world-1.js';
import { chunks } from '../world/world-2.js';
import { createThreats, createCombat, createGore, isLoaded, loadLibrary } from '../../../common/creatures/index.js';

// ======== bosses/61-entities.js ========
// ================= boss, Gabriel Vatal, araignée, météores, monstres de biome =================
export const ents = [];
export const meteors = [];
const blastQ = [];
function labelSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  sp.scale.set(8, 1.5, 1); sp.renderOrder = 20;
  sp.userData.set = t => {
    sp.userData.text = t;
    g.clearRect(0, 0, 512, 96); g.font = '40px "RW Pixel", monospace'; g.textAlign = 'center';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(t, 256, 66);
    g.fillStyle = color; g.fillText(t, 256, 66); tex.needsUpdate = true;
  };
  sp.userData.set(text);
  if (document.fonts && document.fonts.load) document.fonts.load('40px "RW Pixel"').then(() => sp.userData.set(sp.userData.text));   // redessine quand la police est prête
  return sp;
}

export function makeBoss() {
  const g = new THREE.Group(), legs = [], arms = [];
  const red = lamC(0x7f1d1d), dred = lamC(0x450a0a), bone = lamC(0xe5e7eb), blk = lamC(0x050505);
  const glow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  mbox(g, 3.2, 3.2, 2.2, red, 0, 3.6, 0);
  mbox(g, 3.4, 0.5, 2.4, dred, 0, 2.2, 0);
  mbox(g, 2.1, 1.7, 1.7, red, 0, 6.0, -0.2);
  mbox(g, 0.5, 0.35, 0.2, glow, -0.55, 6.3, -1.1); mbox(g, 0.5, 0.35, 0.2, glow, 0.55, 6.3, -1.1);
  mbox(g, 1.3, 0.3, 0.2, blk, 0, 5.55, -1.1);
  for (let k = -2; k <= 2; k++) mbox(g, 0.14, 0.3, 0.22, bone, k * 0.26, 5.55, -1.15);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 8), bone);
    horn.position.set(sx * 0.9, 7.4, -0.2); horn.rotation.z = -sx * 0.35; g.add(horn);
    const arm = new THREE.Group(); arm.position.set(sx * 2.1, 4.9, 0); arm.userData.s = sx;
    mbox(arm, 0.9, 3.0, 0.9, red, 0, -1.4, 0); mbox(arm, 1.3, 1.3, 1.3, dred, 0, -3.1, 0);
    g.add(arm); arms.push(arm);
    const leg = new THREE.Group(); leg.position.set(sx * 0.9, 2.2, 0); leg.userData.s = sx;
    mbox(leg, 1.1, 2.4, 1.2, dred, 0, -1.1, 0);
    g.add(leg); legs.push(leg);
  }
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 6), blk);
    sp.rotation.x = Math.PI / 2; sp.position.set((i % 2 ? 0.6 : -0.6) * (i === 4 ? 0 : 1), 3.0 + i * 0.6, 1.5); g.add(sp);
  }
  mergeByMaterial(g);
  g.scale.setScalar(1.5);
  const label = labelSprite('BOSS', '#f87171'); label.position.set(0, 9.6, 0); g.add(label);
  return { g, legs, arms, label };
}
export function makeGabriel() {
  const g = new THREE.Group(), legs = [], arms = [];
  const skin = lamC(0xf1c27d), shirt = lamC(0x22d3ee), jean = lamC(0x1e3a8a), hair = lamC(0x3b2a1a), white = lamC(0xffffff), blk = lamC(0x050505);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.22, 0.9, 0); leg.userData.s = sx;
    mbox(leg, 0.3, 0.9, 0.32, jean, 0, -0.45, 0); mbox(leg, 0.34, 0.14, 0.5, white, 0, -0.85, -0.08);
    g.add(leg); legs.push(leg);
    const arm = new THREE.Group(); arm.position.set(sx * 0.6, 1.8, 0); arm.rotation.z = sx * 2.5; arm.userData.s = 0;
    mbox(arm, 0.22, 0.8, 0.22, skin, 0, -0.4, 0); g.add(arm); arms.push(arm);
  }
  mbox(g, 0.9, 1.0, 0.5, shirt, 0, 1.4, 0);
  const headG = new THREE.Group(); headG.userData.keep = true; g.add(headG);   // tête d'origine, cachée si une image est fournie
  mbox(headG, 0.7, 0.7, 0.7, skin, 0, 2.25, 0);
  mbox(headG, 0.76, 0.18, 0.76, hair, 0, 2.65, 0.02);
  mbox(headG, 0.62, 0.14, 0.05, blk, 0, 2.3, -0.36);
  mbox(headG, 0.36, 0.08, 0.05, white, 0, 2.1, -0.36);
  mergeByMaterial(headG);
  const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: GS.gabTex, transparent: true, alphaTest: 0.04 }));
  face.userData.keep = true; GS.gabFaces.push(face); g.add(face); face.userData.head = headG; GS.fitGabFace(face, headG);
  mergeByMaterial(g);
  g.scale.setScalar(1.6);
  const label = labelSprite('GABRIEL VATAL', '#22d3ee'); label.position.set(0, 3.6, 0); g.add(label);
  return { g, legs, arms, label };
}
function spawnPos(dmin, dmax, spread) {
  const fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), rx = Math.cos(GS.P.yaw), rz = -Math.sin(GS.P.yaw);
  const d = dmin + Math.random() * (dmax - dmin), s = (Math.random() - 0.5) * spread;
  return { x: GS.P.x + fx * d + rx * s, z: GS.P.z + fz * d + rz * s };
}
// Au plus 5 à 9 monstres à la fois (selon le palier) : chaque monstre est plusieurs maillages, et Goofy doit rester fluide sur un PC modeste.
const maxEnts = () => { const v = host.ctx.perf.tier ? host.ctx.perf.tier.maxCars : 14; return v <= 6 ? 5 : v <= 14 ? 7 : 9; };   // selon le palier de performance
const monsters = () => ents.reduce((n, e) => n + (e.kind === 'wildani' ? 0 : 1), 0);            // les animaux ne comptent pas dans le plafond de monstres
const crowded = () => { if (monsters() < maxEnts()) return false; host.ctx.ui.toast('Assez de monstres comme ça !', { kind: 'bad', duration: 1400 }); return true; };
function pushEnt(kind, m, dmin, dmax, spread, props) {
  const p = spawnPos(dmin, dmax, spread);
  const E = Object.assign({ kind, g: m.g, legs: m.legs, arms: m.arms, label: m.label, x: p.x, z: p.z, y: Math.max(surfaceAt(p.x, p.z), WATER), yaw: 0, tyaw: 0, t: 0, hitCd: 0, ph: Math.random() * 6, hop: 0 }, props);
  E.maxhp = E.hp = Math.ceil(E.hp * (GS.diff || 1)); E.spd *= GS.speedK || 1; E.reward = Math.round(E.reward * (GS.rewardK || 1));   // la difficulté monte avec le niveau
  scene.add(m.g); ents.push(E); return E;
}
// Créature du module common/creatures (animal ou monstre de biome) : le module fabrique et anime, le jeu déplace, blesse et récompense.
export function pushCreature(kind, cr, x, z, yaw, props) {
  if (kind === 'wildani') { const at = freeSpot(x, z, footRadius(cr.info.length)); if (at) { x = at[0]; z = at[1]; } }   // une bête n'apparaît pas dans un arbre ou dans l'eau
  if (kind === 'wildmon') {                                // les monstres de biome sont gérés par le module : IA propre à chaque monstre, dégâts sur la voiture, séparation, gore
    const type = cr.id, name = cr.name, variant = cr.variant; cr.dispose();         // le modèle fourni est jeté : le module construit le sien (lot rigide, niveau de détail)
    const m = threats.add(type, { x, z, yaw, variant, reason: 'tracker', hpMul: GS.diff || 1, rare: !!(props && props.rare) });
    return m ? adopt(m, 'wildmon', name) : null;
  }
  const E = Object.assign({ kind, g: cr.group, cr, legs: [], arms: [], label: null, x, z, y: Math.max(surfaceAt(x, z), WATER), yaw, tyaw: yaw, t: Math.random() * 2, hitCd: 0, ph: Math.random() * 6, hop: 0 }, props);
  if (kind === 'wildmon') { E.maxhp = E.hp = Math.ceil(E.hp * (GS.diff || 1)); E.spd *= GS.speedK || 1; E.reward = Math.round(E.reward * (GS.rewardK || 1)); }
  scene.add(cr.group); ents.push(E); return E;
}

// ================= créatures du module common/creatures : monstres de biome, boss, araignée géante =================
// Le module fabrique, anime, fait réfléchir (une IA propre à chaque monstre), blesse (zones de touche) et fait saigner (gore, Goofy seulement) ;
// le jeu fournit le terrain, la voiture, les PV et l'argent. Les créatures vivent dans `croot` (repère MONDE, décalé comme le rendu : ox, oz).
// Chaque monstre a un « proxy » dans `ents` (x, y, z, r, hp en unités d'avant) pour que les armes et les explosions de l'agent 8 continuent de marcher.
const tierQ = () => { const v = host.ctx.perf.tier ? host.ctx.perf.tier.maxCars : 14; return v <= 6 ? 0.4 : v <= 14 ? 0.7 : 1; };
const ground = (x, z) => Math.max(surfaceAt(x, z), WATER);
export const okSpot = (x, z) => surfaceAt(x, z) > WATER + 1 && Math.abs(roadOffset(x, z)) > ROAD_HALF + 3;      // ni sur la route ni dans l'eau
export const croot = new THREE.Group(); croot.name = 'creatures'; scene.add(croot);
export const gore = createGore({ game: 'goofy', THREE, parent: croot, style: 'lowpoly', quality: tierQ(), groundAt: ground });   // le gore reste dans Goofy
export const combat = createCombat({ gore });          // balles, roquettes, lames, chocs : combat.shoot / explode / slash / ram sur GS.creatureTargets()
const LEGACY = { wildmon: { hp: 3, reward: 120 }, boss: { hp: 14, reward: 800 }, spider: { hp: 22, reward: 1500 } };   // points de vie « d'avant » (1 = un tir de canon)
const BIOME_MAP = ['taiga', 'taiga', 'plains', 'birch', null, 'plains', 'desert', 'desert', 'plains', 'birch'];       // 0 Toundra … 9 Bouleaux (biomes de la v17) → biomes du module
export function currentBiome() {
  const P = GS.P;
  if (GS.CITY.mask(P.x, P.z) > 0.5) return 'city';
  if (surfaceAt(P.x, P.z) > 85) return 'mountain';
  return BIOME_MAP[GS.curBiome] || null;
}
const MONSTER_OF = { taiga: 'wendigo', birch: 'cursed_birch', desert: 'sand_colossus', plains: 'mutant_cow', mountain: 'rock_troll', city: 'rat_king' };
GS.webT = 0; GS.webK = 1;
// Où un monstre peut poser le pied : pas dans l'eau, pas dans un gros obstacle (bâtiment, rocher, pylône : r ≥ 0,9). Les arbres et petits poteaux, il les piétine (sinon une forêt de taïga les bloquerait partout).
function monsterCanStand(x, z, r) {
  if (surfaceAt(x, z) <= WATER + 0.3) return false;
  const c = chunks.get(Math.floor(x / CH) + ',' + Math.floor(z / CH)); if (!c) return true;
  const rr = Math.min(r || 1, 2.5) * 0.6;
  for (const t of c.solids) { if (t.r < 0.9 || t.air) continue; const ex = x - t.x, ez = z - t.z, m = t.r + rr; if (ex * ex + ez * ez < m * m) return false; }
  return true;
}
export const threats = createThreats({
  THREE, style: 'lowpoly', parent: croot, groundAt: ground, accept: monsterCanStand, combat, maxActive: 9, ramDamage: 0.1, damageScale: 0.7,   // en chasse ils marchent sur la route ; seule l'eau les arrête
  onHitPlayer(ev) {                                       // un monstre abîme la voiture (ou le piéton)
    if (GS.gameOver) return;
    GS.hurtPlayer(ev.damage, 'monster');                  // PV de la voiture (ou du piéton) ; hurtPlayer fait déjà le flash rouge
    if (ev.knock && !GS.onFoot) { const l = Math.hypot(ev.dir.x, ev.dir.z) || 1; GS.P.vx += ev.dir.x / l * ev.knock * 2.2; GS.P.vz += ev.dir.z / l * ev.knock * 2.2; }
  },
  onEffect(ev) { if (ev.kind === 'web') { GS.webT = ev.duration; GS.webK = ev.factor; host.ctx.ui.toast('Toile d’araignée !', { kind: 'bad', duration: 1200 }); } },
  onKill(m) {                                             // récompense ; le corps reste un moment (gore), la cible, elle, disparaît tout de suite
    const i = ents.findIndex((e) => e.th === m);
    if (i < 0) return;
    const E = ents[i]; ents.splice(i, 1); freeEnt(E); save.mk = (save.mk || 0) + 1; GS.addMoney(E.reward, E.name);
    if (E.dinoTag) E.dinoTag.visible = false;                                   // l'étiquette du dinosaure ne reste pas au-dessus du cadavre
    if (m.rare) { const gain = Math.round(E.reward); setTimeout(() => host.ctx.ui.toast('Alpha vaincu : +' + gain + ' $', { kind: 'good', duration: 2600 }), 2200); }   // après un éventuel « Niveau n » : on voit qu'il paie plus
  },
});
const setLabel = (E) => E.label.userData.set((E.kind === 'boss' ? 'BOSS ' : 'ARAIGNÉE ') + E.hp + '/' + E.maxhp);
// dinosaures monstres de biome : PV « d'avant » (tirs de canon pour les abattre) et récompense par espèce ; la vitesse vient du module (META walk/run de chaque espèce)
const DINO_HP = { lib_raptor: 2, lib_trex: 5, lib_triceratops: 5, lib_stegosaurus: 6, lib_apatosaurus: 9 };
export function adopt(m, kind, name) {                           // proxy dans `ents` pour une menace du module
  const cr = m.cr, base = LEGACY[kind], dino = kind === 'wildmon' ? DINO_HP[m.type] : 0, hp = Math.ceil((dino || base.hp) * (GS.diff || 1) * (m.rare ? TUNING.rareHp : 1));
  if (m.rare) name = name + ' alpha';
  const E = { kind, g: new THREE.Object3D(), cr, th: m, legs: [], arms: [], label: null, x: m.x, z: m.z, y: cr.group.position.y, yaw: m.h, tyaw: m.h, t: 0, hitCd: 0, ph: 0, hop: 0,
    r: Math.max(2, cr.info.radius * 1.1), spd: 0, hp, maxhp: hp, dmgUnit: cr.maxHp / hp, reward: Math.round((dino ? 120 + 30 * dino : base.reward) * (GS.rewardK || 1) * (m.rare ? TUNING.rareReward : 1)), name };
  if (kind !== 'wildmon') { E.label = labelSprite('', kind === 'boss' ? '#f87171' : '#c4a3ff'); E.label.position.set(0, cr.info.height + 1.6, 0); cr.group.add(E.label); setLabel(E); }
  const prev = cr.onDamage;
  cr.onDamage = (a, info) => { if (prev) prev(a, info); E.hp = Math.max(0, Math.ceil(cr.hp / E.dmgUnit)); if (E.label) setLabel(E); };
  ents.push(E); return E;
}
/** Plan de planSpawn / du tracker (menaces tirées au sort : reason 'tirage' ou 'tracker') → monstres vivants. */
export function adoptPlan(plan) {
  return threats.addFromPlan(plan, { hpMul: GS.diff || 1 }).map((m) => adopt(m, m.type === 'spider' ? 'spider' : 'wildmon', m.cr.name));
}
function spawnThreat(type, kind, name, dmin, dmax, spread, hpMul, scaleMul) {   // déclenché PAR LE JOUEUR (boutique, triche) : reason 'joueur'
  if (crowded()) return null;
  const p = spawnPos(dmin, dmax, spread), m = threats.addBoss(type, { x: p.x, z: p.z, hpMul: (GS.diff || 1) * hpMul, scaleMul, boss: true });
  return m ? adopt(m, kind, name) : null;
}
export function spawnBoss() { spawnThreat(MONSTER_OF[currentBiome()] || 'wendigo', 'boss', 'Boss', 90, 130, 60, 2.2, 1.35); }
export function spawnSpider() { spawnThreat('spider', 'spider', 'Araignée géante', 80, 120, 60, 1, 1); }
const tgt = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, radius: 2.4 };
function updateCreatures(dt) {
  const ox = Math.round(GS.P.x / 1000) * 1000, oz = Math.round(GS.P.z / 1000) * 1000; croot.position.set(-ox, 0, -oz);
  if (GS.webT > 0) { GS.webT -= dt; const k = Math.min(1, dt * 3) * (1 - GS.webK); GS.P.vx -= GS.P.vx * k; GS.P.vz -= GS.P.vz * k; }   // la toile ralentit la voiture
  const foot = GS.onFoot;
  tgt.x = GS.P.x; tgt.y = GS.P.y; tgt.z = GS.P.z; tgt.vx = foot ? 0 : GS.P.vx; tgt.vz = foot ? 0 : GS.P.vz; tgt.speed = foot ? 0 : Math.hypot(GS.P.vx, GS.P.vz); tgt.radius = foot ? 0.6 : 2.4;
  if (!GS.gameOver) threats.update(dt, tgt, { difficulty: ((GS.level || 1) - 1) / 6, night: 1 - (GS.daylight === undefined ? 1 : GS.daylight) });   // la nuit, les monstres sont plus hardis
  gore.update(dt);
}
/** Les créatures vivantes : cibles de combat.shoot / explode / slash / ram (armes de l'agent 8). */
GS.creatureTargets = () => threats.targets();
GS.combat = combat; GS.gore = gore; GS.threats = threats;
export function spawnGabriel() { if (crowded()) return; pushEnt('gab', makeGabriel(), 70, 110, 50, { hp: 3, maxhp: 3, r: 1.9, spd: 16, reward: 400, name: 'Gabriel Vatal' }); }
GS.spawnSpider = spawnSpider;
// monstres qui arrivent tout seuls quand la difficulté monte (appelé par economy/progress.js)
// Plus de « brain rot » ni de monstres aléatoires : seuls restent de vrais animaux et les monstres de biome (economy/economy-2.js, section wildlife, avec une chance),
// et les boss ne viennent que d'un déclencheur du joueur (boutique, triche).
GS.spawnWild = () => {};

// libère ce que l'entité a créé pour elle seule (géométries fusionnées, étiquette) ; les matériaux de couleur sont partagés et restent
function freeEnt(E) {
  if (E.label) { E.label.material.map.dispose(); E.label.material.dispose(); }
  if (!E.cr) disposeObject(E.g);                               // les créatures du module se libèrent avec E.cr.dispose()
}
function killEnt(E, i) {
  GS.createExplosion(E.x, E.y + 1.5, E.z, E.kind === 'boss' || E.kind === 'spider' ? 1.8 : 1.1, E.kind !== 'boss');
  bleed(E.x, E.y + 1.5, E.z, E.kind === 'boss' ? 2.5 : 0.8, 0, 0);
  scene.remove(E.g); ents.splice(i, 1);
  freeEnt(E); if (E.cr) E.cr.dispose();
  if (E.kind === 'wildani') GS.animalsKilled = (GS.animalsKilled || 0) + 1; else save.mk = (save.mk || 0) + 1;     // « monstres vaincus » (carte de progression)
  GS.addMoney(E.reward, E.name);
}
export function hurtEnt(E, i, dmg) {
  if (E.th) {                                             // créature du module : les coups passent par combat (zones de touche, résistances, gore)
    const cr = E.cr, dx = E.x - GS.P.x, dz = E.z - GS.P.z, l = Math.hypot(dx, dz) || 1, z = cr.zones.find((q) => q.n === 'body') || cr.zones[0];
    combat.hit(cr, dmg * E.dmgUnit, { kind: 'bullet', zone: z, point: { x: E.x, y: E.y + cr.info.height * 0.5, z: E.z }, dir: { x: dx / l, y: 0.2, z: dz / l }, from: { x: GS.P.x, y: GS.P.y, z: GS.P.z } });
    return cr.dead;
  }
  E.hp -= dmg;
  if (E.kind === 'boss') E.label.userData.set('BOSS ' + Math.max(0, E.hp) + '/' + E.maxhp);
  if (E.kind === 'spider') E.label.userData.set('ARAIGNÉE ' + Math.max(0, E.hp) + '/' + E.maxhp);
  if (E.hp <= 0) { killEnt(E, i); return true; }
  return false;
}
// ---------- cibles des armes ----------
// Les armes visaient seulement `ents` (monstres, boss, araignée, bêtes du module) : les animaux de animals.js (vaches, cerfs, dinosaures herbivores…)
// ne pouvaient pas être touchés. targets() leur donne une fiche de cible ; hurtTarget() applique le coup aux deux sortes.
const BIG_HP = { lib_para: 3, lib_triceratops: 5, lib_stegosaurus: 6, lib_apatosaurus: 9 };      // les autres bêtes : 1 (comme au choc)
const sheet = (a) => a.tgt || (a.tgt = { kind: 'animal', a, hp: (a.glb && BIG_HP[a.glb.id]) || 1, get x() { return a.x; }, get y() { return a.y; }, get z() { return a.z; }, get r() { return Math.max(0.9, a.glb ? a.glb.info.length * 0.3 : 1) * (a.sc || 1); } });
export function targets() { const out = ents.slice(); for (const a of animals) if (!a.dead) out.push(sheet(a)); return out; }
export const isTarget = (E) => (E.kind === 'animal' ? !E.a.dead && animals.includes(E.a) : ents.includes(E));
export function hurtTarget(E, dmg) {
  if (E.kind !== 'animal') { const i = ents.indexOf(E); return i >= 0 ? hurtEnt(E, i, dmg) : false; }
  const a = E.a; if (a.dead) return false;
  E.hp -= dmg;
  if (E.hp <= 0) { killAnimal(a, 20); return true; }
  a.state = 'flee'; a.t = 5; a.tyaw = Math.atan2(-(a.x - GS.P.x), -(a.z - GS.P.z)); a.sp = 8 * (a.sc || 1);     // blessée : elle fuit le tireur
  return false;
}
export function updateEnts(dt) {
  updateCreatures(dt);
  const pspd = GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);
  for (let i = ents.length - 1; i >= 0; i--) {
    const E = ents[i];
    const dx = GS.P.x - E.x, dz = GS.P.z - E.z, d = Math.hypot(dx, dz) || 0.001;
    if (d > 800 || (E.kind === 'wildani' && d > 300)) { scene.remove(E.g); freeEnt(E); if (E.cr) E.cr.dispose(); ents.splice(i, 1); continue; }
    E.t -= dt; E.hitCd -= dt; E.ph += dt;
    if (E.th) {                                           // proxy d'une créature du module : elle se déplace et attaque toute seule ; ici, on suit et on évite que la voiture la traverse
      if (E.th.removed || E.cr.dead) { freeEnt(E); ents.splice(i, 1); continue; }
      E.x = E.th.x; E.z = E.th.z; E.y = E.cr.group.position.y; E.yaw = E.th.h;
      const rr = E.r + 1.8;
      if (GS.P.alt < 5 && d < rr) {
        const ux = dx / d, uz = dz / d;
        GS.P.x += ux * (rr - d) * 0.5; GS.P.z += uz * (rr - d) * 0.5; E.th.x -= ux * (rr - d) * 0.5; E.th.z -= uz * (rr - d) * 0.5;
        if (pspd > 7 && E.hitCd <= 0) { E.hitCd = 0.45; const k = E.kind === 'boss' || E.kind === 'spider' ? 16 : 7; GS.P.vx = GS.P.vx * 0.3 + ux * k; GS.P.vz = GS.P.vz * 0.3 + uz * k; }
        else if (pspd <= 7) { GS.P.vx += ux * 30 * dt; GS.P.vz += uz * 30 * dt; }
      }
      continue;
    }
    let spd;
    if (E.kind === 'wildmon') { E.tyaw = Math.atan2(-dx, -dz); spd = d > 160 ? E.spd * 0.4 : E.spd * (d > 6 ? 1 : 0.2); }      // le monstre du biome fonce sur toi
    else if (E.kind === 'wildani') {                                                                                    // l'animal broute, et fuit la voiture
      if (d < 26) { E.tyaw = Math.atan2(dx, dz); spd = E.spd * 0.6; }                      // ils ne fuient plus qu'à peine : faciles à toucher
      else { if (E.t <= 0) { E.t = 2 + Math.random() * 4; E.tyaw = Math.random() * 6.283; E.walk = Math.random() < 0.6; } spd = E.walk ? E.spd * 0.18 : 0; }
    }
    else if (E.kind === 'boss' || E.kind === 'gab' || E.kind === 'spider') { E.tyaw = Math.atan2(-dx, -dz); spd = E.spd * (d > 6 ? 1 : 0.2); }
    else {
      if (E.t <= 0) { E.t = 0.8 + Math.random() * 1.8; E.tyaw = Math.random() < 0.25 ? Math.atan2(-dx, -dz) : Math.random() * 6.283; E.spd = 6 + Math.random() * 16; }
      spd = E.spd;
    }
    E.yaw += clamp(normAngle(E.tyaw - E.yaw), -4 * dt, 4 * dt);
    const nx_ = E.x - Math.sin(E.yaw) * spd * dt, nz_ = E.z - Math.cos(E.yaw) * spd * dt;
    if (E.kind === 'wildani') {                                                   // bête : ni eau, ni arbre, ni maison (animals/ground.js)
      const fr = footRadius(E.cr && E.cr.info.length);
      if (canStand(nx_, nz_, fr)) { E.x = nx_; E.z = nz_; }
      else if (spd > 0) { const h = freeHeading(E.x, E.z, E.yaw, fr, 1.5); if (h === null) E.t = 0; else { E.yaw = E.tyaw = h; const qx = E.x - Math.sin(h) * spd * dt, qz = E.z - Math.cos(h) * spd * dt; if (canStand(qx, qz, fr)) { E.x = qx; E.z = qz; } } }
    } else if (surfaceAt(nx_, nz_) > WATER + 1) { E.x = nx_; E.z = nz_; } else { E.tyaw = Math.random() * 6.283; E.t = 0; }
    E.y = Math.max(surfaceAt(E.x, E.z), WATER);
    if (E.cr) { E.cr.play(spd > E.spd * 0.6 ? 'run' : spd > 0.5 ? 'walk' : 'idle'); E.cr.update(dt); }
    if (E.kind !== 'wildani' && !GS.gameOver) {                                           // les monstres mordent : la voiture prend des dégâts
      E.atk = Math.max(0, (E.atk || 0) - dt);
      if (d < E.r + 2.4 && E.atk <= 0) {
        E.atk = 1.1;
        const dmg = ({ boss: 14, spider: 10, gab: 6, wildmon: 6 }[E.kind] || 5) * (1 + 0.06 * (GS.level - 1));
        if (GS.hurtPlayer(dmg, 'monster')) GS.hurtFlash = Math.min(1, (GS.hurtFlash || 0) + 0.4);
      }
    }
    const sw = Math.sin(E.ph * (E.kind === 'boss' ? 5 : E.kind === 'spider' ? 9 : 12));
    for (const l of E.legs) l.rotation.x = sw * 0.6 * (l.userData.s || 1);
    if (E.kind === 'boss') for (const a of E.arms) a.rotation.x = -sw * 0.5 * a.userData.s;
    E.hop = E.cr ? 0 : E.kind === 'boss' ? 0 : E.kind === 'spider' ? Math.abs(Math.sin(E.ph * 2.2)) * 2.2 : Math.abs(Math.sin(E.ph * 6)) * 0.8;
    const rr = E.r + 1.8;
    if (GS.P.alt < 5 && d < rr) {
      const ux = dx / d, uz = dz / d;
      GS.P.x += ux * (rr - d) * 0.5; GS.P.z += uz * (rr - d) * 0.5;
      E.x -= ux * (rr - d) * 0.5; E.z -= uz * (rr - d) * 0.5;
      if (pspd > 7 && E.hitCd <= 0) {
        E.hitCd = 0.45;
        GS.createExplosion(E.x + ux * E.r, E.y + 1.5, E.z + uz * E.r, 0.8, true);
        const k = E.kind === 'boss' || E.kind === 'spider' ? 16 : 7;
        GS.P.vx = GS.P.vx * 0.3 + ux * k; GS.P.vz = GS.P.vz * 0.3 + uz * k;
        hurtEnt(E, i, Math.max(1, Math.round(pspd / 22)));
      } else if (pspd <= 7) { GS.P.vx += ux * 30 * dt; GS.P.vz += uz * 30 * dt; }
    }
  }
}

function blastAt(x, z, r) {
  GS.CITY.blast(x, z, r);
  GS.copsBlast(x, z, r);
  for (let i = traffic.length - 1; i >= 0; i--) { const T = traffic[i]; if (Math.hypot(T.x - x, T.z - z) < r) destroyTraffic(T, i, 1, true); }
  for (const a of animals) if (!a.dead && Math.hypot(a.x - x, a.z - z) < r) killAnimal(a, 30);
  for (let i = ents.length - 1; i >= 0; i--) { const E = ents[i]; if (Math.hypot(E.x - x, E.z - z) < r + E.r * 0.6) hurtEnt(E, i, 1); }
}
export const meteorMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
export const meteorGeo = new THREE.SphereGeometry(1.4, 10, 8);
export function updateBlasts(dt) {
  for (let i = blastQ.length - 1; i >= 0; i--) {
    const b = blastQ[i]; b.t -= dt;
    if (b.t > 0) continue;
    blastQ.splice(i, 1);
    if (b.kind === 'meteor') {
      const m = new THREE.Mesh(meteorGeo, meteorMat); scene.add(m);
      meteors.push({ m, x: b.x - 40, z: b.z - 30, y: surfaceAt(b.x, b.z) + 170, vx: 40, vz: 30, vy: -120, tx: b.x, tz: b.z });
    } else {
      GS.createExplosion(b.x, surfaceAt(b.x, b.z), b.z, 1.3, true);
      blastAt(b.x, b.z, 14);
    }
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const q = meteors[i];
    q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt;
    puff(q.x, q.y, q.z);
    const sh = surfaceAt(q.x, q.z);
    if (q.y <= sh + 1) {
      GS.createExplosion(q.x, sh, q.z, 1.5, true);
      blastAt(q.x, q.z, 22);
      scene.remove(q.m); meteors.splice(i, 1);
    }
  }
}
function spawnBlasts() {
  for (let i = 0; i < 22; i++) {
    let x, z, n = 0;
    do { x = GS.P.x + (Math.random() - 0.5) * 200; z = GS.P.z + (Math.random() - 0.5) * 200; n++; } while (Math.hypot(x - GS.P.x, z - GS.P.z) < 16 && n < 8);
    blastQ.push({ t: i * 0.09, x, z });
  }
}
export function spawnMeteors() {
  for (let i = 0; i < 14; i++) {
    const p = spawnPos(10, 140, 160);
    blastQ.push({ t: i * 0.18, kind: 'meteor', x: p.x, z: p.z });
  }
}
function spawnCowRain() {
  if (!isLoaded(THREE, 'lib_cow')) { loadLibrary(THREE, ['lib_cow']).then(spawnCowRain).catch(() => {}); return; }   // la vache vient de la bibliothèque : chargée à la demande
  for (let i = 0; i < 8; i++) {
    const x = GS.P.x + (Math.random() - 0.5) * 200, z = GS.P.z + (Math.random() - 0.5) * 200;
    const m = makeAnimal('cow'); scene.add(m.g); m.glb.kill();
    animals.push({ tier: 0, aura: null, rain: true, g: m.g, body: m.body, legsOn: true, n: 0, name: 'cow', legs: m.legs, x, z, y: surfaceAt(x, z) + 90 + Math.random() * 70, yaw: Math.random() * 6.283, tyaw: 0, sp: 0, state: 'dead', t: 0, phase: 0, sc: 1, dead: true, age: 0, bleed: 3, bt: 0, kvx: 0, kvz: 0, kvy: 0, spin: (Math.random() - 0.5) * 6 });
  }
}
export function spawnChaos() {
  spawnBoss(); spawnGabriel(); spawnBlasts(); spawnMeteors();
}

// Ils se séparent : deux monstres qui se poursuivent ne se rentrent plus dedans (on les écarte l'un de l'autre à chaque image).
// Le module a sa propre séparation (threats.js, rayon réduit) : ici, avec les rayons de Goofy (plus grands), on la renforce en déplaçant aussi leur position `th`
// (c'est elle que lit l'IA du module). Le plus petit cède davantage ; un décalage maximal par image évite les sauts.
const SEP_MAX = 0.45;
export function separateEnts() {
  for (let i = 0; i < ents.length; i++) {
    const A = ents[i]; if (A.dead || (A.cr && A.cr.dead)) continue;
    for (let j = i + 1; j < ents.length; j++) {
      const B = ents[j]; if (B.dead || (B.cr && B.cr.dead)) continue;
      const dx = B.x - A.x, dz = B.z - A.z, min = (A.r + B.r) * 0.9, d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = Math.min(SEP_MAX, (min - d) * 0.5), nx = dx / d, nz = dz / d;
      const wA = B.r / (A.r + B.r), wB = A.r / (A.r + B.r);              // part du déplacement : le plus léger bouge le plus
      const mv = (E, k) => { const mx = nx * push * 2 * k, mz = nz * push * 2 * k; if (E.kind === 'wildani' && !canStand(E.x + mx, E.z + mz, footRadius(E.cr && E.cr.info.length))) return; E.x += mx; E.z += mz; if (E.th) { E.th.x += mx; E.th.z += mz; } };
      mv(A, -wA); mv(B, wB);
    }
  }
}
