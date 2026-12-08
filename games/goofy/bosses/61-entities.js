// Porté de legacy/src/js/61-entities.js (v17). Voir games/goofy/AGENT.md.
import { GS, host } from '../engine/shared.js';
import { save } from '../player/30-state.js';
import { animals, killAnimal, makeAnimal, sph } from '../animals/52-animals.js';
import { bleed, puff } from '../fx/51-particles.js';
import { scene } from '../render/10-rendering.js';
import { lamC, mbox, mergeByMaterial } from '../tools/31-tools.js';
import { destroyTraffic, traffic } from '../traffic/50-traffic.js';
import { WATER, clamp, normAngle, surfaceAt } from '../world/00-core.js';
// ================= boss, Gabriel Vatal, brainrots, météores =================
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

function msphere(parent, sx, sy, sz, mat, x, y, z, seg) {
  const m = new THREE.Mesh(sph(seg || 12), mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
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
// Araignée géante : huit pattes qui trottent, abdomen violet, yeux rouges. Rapide, solide, rapporte gros.
export function makeSpider() {
  const g = new THREE.Group(), legs = [];
  const body = lamC(0x1b1030), abd = lamC(0x2a1748), glow = new THREE.MeshBasicMaterial({ color: 0xff3b6b }), fang = lamC(0xf4f2e9), mark = lamC(0xb78cff);
  msphere(g, 2.4, 1.7, 2.8, abd, 0, 2.7, 2.4, 12);
  msphere(g, 1.5, 1.2, 1.5, body, 0, 2.6, -0.9, 10);
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 3; r++) mbox(g, 0.32, 0.3, 0.12, glow, sx * (0.35 + r * 0.28), 3.0 - r * 0.02, -2.3);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 6), fang); f.rotation.x = Math.PI; f.position.set(sx * 0.45, 1.6, -2.1); g.add(f);
  }
  mbox(g, 0.6, 0.1, 2.2, mark, 0, 4.45, 2.4); mbox(g, 1.7, 0.1, 0.5, mark, 0, 4.4, 2.0); mbox(g, 1.2, 0.1, 0.4, mark, 0, 4.4, 3.0);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4;
    const pivot = new THREE.Group(); pivot.position.set(side * 1.1, 2.7, -1.3 + k * 0.95);
    pivot.rotation.y = side * (-0.35 + k * 0.28); pivot.userData.s = (k % 2 ? 1 : -1) * side;
    const upper = new THREE.Group(); upper.rotation.z = side * 0.55; mbox(upper, 2.8, 0.3, 0.3, body, side * 1.4, 0, 0); pivot.add(upper);
    const lower = new THREE.Group(); lower.position.set(side * 2.45, 1.45, 0); lower.rotation.z = side * 0.22; mbox(lower, 0.26, 3.9, 0.26, body, side * 0.4, -1.9, 0); pivot.add(lower);
    g.add(pivot); legs.push(pivot);
  }
  mergeByMaterial(g);
  g.scale.setScalar(1.7);
  const label = labelSprite('ARAIGNÉE', '#c4a3ff'); label.position.set(0, 8.2, 0); g.add(label);
  return { g, legs, arms: [], label };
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
const BR_A = ['Glorbo', 'Tostino', 'Banano', 'Squalo', 'Pizzino', 'Fritto', 'Cocorino', 'Zorbo'];
const BR_B = ['Sneakerino', 'Cappuccio', 'Bombardo', 'Spaghetto', 'Tralala', 'Lavatrice', 'Dentino', 'Patatone'];
export function makeBrainrot() {
  const g = new THREE.Group(), legs = [];
  const col = new THREE.Color().setHSL(Math.random(), 0.75, 0.55);
  const body = new THREE.MeshLambertMaterial({ color: col });
  const white = lamC(0xffffff), blk = lamC(0x050505), dk = lamC(0x222222);
  const bh = 0.9 + Math.random() * 0.8, kind = Math.floor(Math.random() * 4);
  msphere(g, 0.8, bh, 0.7, body, 0, 1.2 + bh * 0.5, 0, 14);
  const ey = 1.2 + bh * 0.75;
  for (const sx of [-1, 1]) {
    msphere(g, 0.3, 0.3, 0.12, white, sx * 0.28, ey, -0.62, 10);
    msphere(g, 0.1, 0.1, 0.06, blk, sx * 0.28 + (Math.random() - 0.5) * 0.12, ey + (Math.random() - 0.5) * 0.1, -0.72, 8);
    const leg = new THREE.Group(); leg.position.set(sx * 0.35, 1.1, 0); leg.userData.s = sx;
    mbox(leg, 0.16, 1.0, 0.16, dk, 0, -0.5, 0); mbox(leg, 0.4, 0.18, 0.6, white, 0, -1.0, -0.1);
    g.add(leg); legs.push(leg);
  }
  const top = 1.2 + bh;
  if (kind === 0) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 4), body); f.position.set(0, top + 0.4, 0); g.add(f); }
  else if (kind === 1) { for (let i = -2; i <= 2; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.6, 5), lamC(0xfacc15)); s.position.set(i * 0.25, top + 0.1, 0); g.add(s); } }
  else if (kind === 2) { mbox(g, 0.05, 0.8, 0.05, dk, 0, top + 0.3, 0); msphere(g, 0.18, 0.18, 0.18, lamC(0xef4444), 0, top + 0.8, 0, 8); }
  else { const n = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 8), lamC(0xfb923c)); n.rotation.x = -Math.PI / 2; n.position.set(0, ey - 0.35, -0.95); g.add(n); }
  mergeByMaterial(g);
  g.scale.setScalar(1.15);
  const label = labelSprite(BR_A[Math.floor(Math.random() * 8)] + ' ' + BR_B[Math.floor(Math.random() * 8)], '#fde047');
  label.scale.set(5, 0.95, 1); label.position.set(0, top + 1.6, 0); g.add(label);
  return { g, legs, arms: [], label };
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
  const E = Object.assign({ kind, g: cr.group, cr, legs: [], arms: [], label: null, x, z, y: Math.max(surfaceAt(x, z), WATER), yaw, tyaw: yaw, t: Math.random() * 2, hitCd: 0, ph: Math.random() * 6, hop: 0 }, props);
  if (kind === 'wildmon') { E.maxhp = E.hp = Math.ceil(E.hp * (GS.diff || 1)); E.spd *= GS.speedK || 1; E.reward = Math.round(E.reward * (GS.rewardK || 1)); }
  scene.add(cr.group); ents.push(E); return E;
}
export function spawnBoss() { if (crowded()) return; const m = makeBoss(); const E = pushEnt('boss', m, 90, 130, 60, { hp: 14, maxhp: 14, r: 4.2, spd: 9, reward: 800, name: 'Boss' }); m.label.userData.set('BOSS ' + E.hp + '/' + E.maxhp); }
export function spawnGabriel() { if (crowded()) return; pushEnt('gab', makeGabriel(), 70, 110, 50, { hp: 3, maxhp: 3, r: 1.9, spd: 16, reward: 400, name: 'Gabriel Vatal' }); }
export function spawnSpider() {
  if (crowded()) return;
  const m = makeSpider(), E = pushEnt('spider', m, 80, 120, 60, { hp: 22, maxhp: 22, r: 5.4, spd: 21, reward: 1500, name: 'Araignée géante' });
  m.label.userData.set('ARAIGNÉE ' + E.hp + '/' + E.maxhp);
}
GS.spawnSpider = spawnSpider;
// monstres qui arrivent tout seuls quand la difficulté monte (appelé par economy/progress.js)
// Décision de Noé : plus aucun boss qui apparaît tout seul. Le boss, Gabriel et l'araignée géante ne viennent que d'un déclencheur du joueur (boutique,
// touche G, triche). Seuls les petits monstres « brainrot » arrivent seuls, de plus en plus nombreux avec le niveau.
GS.spawnWild = () => { for (let i = 0; i < 2 + GS.level; i++) spawnBrainrot(); };
function spawnBrainrot() { if (monsters() >= maxEnts()) return; pushEnt('brain', makeBrainrot(), 50, 130, 120, { hp: 1, maxhp: 1, r: 1.6, spd: 10, reward: 25 + Math.floor(Math.random() * 26), name: 'Brainrot' }); }

function killEnt(E, i) {
  GS.createExplosion(E.x, E.y + 1.5, E.z, E.kind === 'boss' || E.kind === 'spider' ? 1.8 : 1.1, E.kind !== 'boss');
  bleed(E.x, E.y + 1.5, E.z, E.kind === 'boss' ? 2.5 : 0.8, 0, 0);
  scene.remove(E.g); ents.splice(i, 1);
  if (E.cr) E.cr.dispose();
  if (E.kind === 'wildani') GS.animalsKilled = (GS.animalsKilled || 0) + 1; else save.mk = (save.mk || 0) + 1;     // « monstres vaincus » (carte de progression)
  GS.addMoney(E.reward, E.name);
}
export function hurtEnt(E, i, dmg) {
  E.hp -= dmg;
  if (E.kind === 'boss') E.label.userData.set('BOSS ' + Math.max(0, E.hp) + '/' + E.maxhp);
  if (E.kind === 'spider') E.label.userData.set('ARAIGNÉE ' + Math.max(0, E.hp) + '/' + E.maxhp);
  if (E.hp <= 0) { killEnt(E, i); return true; }
  return false;
}
export function updateEnts(dt) {
  const pspd = GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);
  for (let i = ents.length - 1; i >= 0; i--) {
    const E = ents[i];
    const dx = GS.P.x - E.x, dz = GS.P.z - E.z, d = Math.hypot(dx, dz) || 0.001;
    if (d > 800 || (E.kind === 'wildani' && d > 300)) { scene.remove(E.g); if (E.cr) E.cr.dispose(); ents.splice(i, 1); continue; }
    E.t -= dt; E.hitCd -= dt; E.ph += dt;
    let spd;
    if (E.kind === 'wildmon') { E.tyaw = Math.atan2(-dx, -dz); spd = d > 160 ? E.spd * 0.4 : E.spd * (d > 6 ? 1 : 0.2); }      // le monstre du biome fonce sur toi
    else if (E.kind === 'wildani') {                                                                                    // l'animal broute, et fuit la voiture
      if (d < 45) { E.tyaw = Math.atan2(dx, dz); spd = E.spd; }
      else { if (E.t <= 0) { E.t = 2 + Math.random() * 4; E.tyaw = Math.random() * 6.283; E.walk = Math.random() < 0.6; } spd = E.walk ? E.spd * 0.18 : 0; }
    }
    else if (E.kind === 'boss' || E.kind === 'gab' || E.kind === 'spider') { E.tyaw = Math.atan2(-dx, -dz); spd = E.spd * (d > 6 ? 1 : 0.2); }
    else {
      if (E.t <= 0) { E.t = 0.8 + Math.random() * 1.8; E.tyaw = Math.random() < 0.25 ? Math.atan2(-dx, -dz) : Math.random() * 6.283; E.spd = 6 + Math.random() * 16; }
      spd = E.spd;
    }
    E.yaw += clamp(normAngle(E.tyaw - E.yaw), -4 * dt, 4 * dt);
    const nx_ = E.x - Math.sin(E.yaw) * spd * dt, nz_ = E.z - Math.cos(E.yaw) * spd * dt;
    if (surfaceAt(nx_, nz_) > WATER + 1) { E.x = nx_; E.z = nz_; } else { E.tyaw = Math.random() * 6.283; E.t = 0; }
    E.y = Math.max(surfaceAt(E.x, E.z), WATER);
    if (E.cr) { E.cr.play(spd > E.spd * 0.6 ? 'run' : spd > 0.5 ? 'walk' : 'idle'); E.cr.update(dt); }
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
  for (let i = 0; i < 14; i++) {
    const x = GS.P.x + (Math.random() - 0.5) * 200, z = GS.P.z + (Math.random() - 0.5) * 200;
    const m = makeAnimal('cow'); scene.add(m.g);
    animals.push({ tier: 0, aura: null, rain: true, g: m.g, body: m.body, legsOn: true, n: 0, name: 'cow', legs: m.legs, x, z, y: surfaceAt(x, z) + 90 + Math.random() * 70, yaw: Math.random() * 6.283, tyaw: 0, sp: 0, state: 'dead', t: 0, phase: 0, sc: 1, dead: true, age: 0, bleed: 3, bt: 0, kvx: 0, kvz: 0, kvy: 0, spin: (Math.random() - 0.5) * 6 });
  }
}
export function spawnChaos() {
  spawnBoss(); spawnGabriel(); for (let i = 0; i < 5; i++) spawnBrainrot(); spawnBlasts(); spawnMeteors();
}
