// Groupe de modules (52-animals.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { addSplat, bleed } from '../fx/fx.js';
import { $, save } from '../player/player-1.js';
import { scene } from '../render/render-1.js';
import { bgeo, paint, xform } from '../tools/tools.js';
import { biomeAt, clamp, normAngle, roadOffset, surfaceAt } from '../world/world-1.js';
import { rouletteBiome } from '../world/world-2.js';

// ======== animals/52-animals.js ========
// ================= animaux =================
export const animals = [];
const MAXA = 44;
let animalTimer = 0.25;
const SPECIES = {
  deer:    { col: 0x8b5a2b, dark: 0x4a3020, len: 1.5, wid: 0.5, hgt: 0.6, legH: 0.85, lw: 0.09, neck: 0.55, nw: 0.18, hw: 0.2, hh: 0.22, hl: 0.38, antlers: true },
  cow:     { col: 0xf4f4f0, dark: 0x2a2a2a, headCol: 0x2a2a2a, len: 2.0, wid: 0.85, hgt: 0.8, legH: 0.65, lw: 0.14, neck: 0.3, nw: 0.4, hw: 0.38, hh: 0.38, hl: 0.5, spots: true },
  sheep:   { col: 0xeeeadf, dark: 0x3a3330, headCol: 0x3a3330, len: 1.1, wid: 0.7, hgt: 0.65, legH: 0.45, lw: 0.08, neck: 0.15, nw: 0.25, hw: 0.2, hh: 0.24, hl: 0.3 },
  camel:   { col: 0xc79a58, dark: 0x8a6a3a, len: 2.3, wid: 0.8, hgt: 0.9, legH: 1.25, lw: 0.13, neck: 1.1, nw: 0.22, hw: 0.22, hh: 0.3, hl: 0.5, hump: true },
  zebra:   { col: 0xf0f0f0, dark: 0x222222, len: 2.0, wid: 0.6, hgt: 0.8, legH: 1.0, lw: 0.1, neck: 0.55, nw: 0.22, hw: 0.22, hh: 0.3, hl: 0.5, stripes: true },
  bear:    { col: 0xf5f7fa, dark: 0xdfe5ea, len: 2.4, wid: 1.1, hgt: 1.1, legH: 0.7, lw: 0.3, neck: 0.3, nw: 0.6, hw: 0.55, hh: 0.5, hl: 0.7 },
  panther: { col: 0x1d1d20, dark: 0x111113, len: 1.7, wid: 0.5, hgt: 0.5, legH: 0.55, lw: 0.12, neck: 0.25, nw: 0.3, hw: 0.3, hh: 0.3, hl: 0.4, feline: true },
  wolf:    { col: 0x777b80, dark: 0x34383d, len: 1.8, wid: 0.62, hgt: 0.65, legH: 0.78, lw: 0.12, neck: 0.42, nw: 0.25, hw: 0.25, hh: 0.28, hl: 0.5, pointed: true },
  fox:     { col: 0xc66a27, dark: 0x35251b, len: 1.15, wid: 0.42, hgt: 0.45, legH: 0.48, lw: 0.085, neck: 0.25, nw: 0.22, hw: 0.2, hh: 0.22, hl: 0.38, pointed: true, bushyTail: true },
  boar:    { col: 0x57402e, dark: 0x2c211a, len: 1.55, wid: 0.78, hgt: 0.78, legH: 0.48, lw: 0.15, neck: 0.22, nw: 0.38, hw: 0.32, hh: 0.28, hl: 0.4, tusks: true },
  rabbit:  { col: 0xb7a99a, dark: 0x65574d, len: 0.55, wid: 0.38, hgt: 0.38, legH: 0.22, lw: 0.07, neck: 0.12, nw: 0.17, hw: 0.18, hh: 0.2, hl: 0.23, longEars: true },
  horse:   { col: 0x80502e, dark: 0x211813, len: 1.9, wid: 0.62, hgt: 0.8, legH: 1.0, lw: 0.105, neck: 0.75, nw: 0.28, hw: 0.24, hh: 0.28, hl: 0.42 },
  bison:   { col: 0x493326, dark: 0x241a15, len: 2.0, wid: 1.0, hgt: 1.2, legH: 0.62, lw: 0.2, neck: 0.48, nw: 0.48, hw: 0.42, hh: 0.42, hl: 0.55, hump: true }
};
const SPECIES_BY_BIOME = [
  ['bear', 'wolf', 'rabbit'], ['deer', 'wolf', 'fox'], ['cow', 'sheep', 'horse', 'rabbit'],
  ['deer', 'boar', 'fox'], ['panther', 'boar'], ['zebra', 'horse', 'boar'],
  ['camel', 'rabbit'], ['camel', 'bison'], ['boar', 'deer', 'fox'], ['deer', 'rabbit', 'sheep', 'fox']
];
const HERD = { deer: 3, cow: 4, sheep: 4, camel: 2, zebra: 3, bear: 1, panther: 1, wolf: 2, fox: 2, boar: 2, rabbit: 3, horse: 3, bison: 2 };

// Chaque espèce est fusionnée en UN maillage (corps) + 4 pattes : 5 appels de dessin au lieu d'une trentaine.
const animalMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const sphGeos = new Map();
const animalGeos = new Map();
export function sph(seg) { let g = sphGeos.get(seg); if (!g) { g = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65))); sphGeos.set(seg, g); } return g; }
function buildAnimal(name) {
  let e = animalGeos.get(name); if (e) return e;
  const o = SPECIES[name], parts = [];
  const add = (geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) => { const g = paint(GS.plain(geo), hex); xform(g, x, y, z, rx, ry, rz, sx, sy, sz); parts.push(g); };
  const S = (sx, sy, sz, hex, x, y, z, seg, rx, ry, rz) => add(sph(seg || 10), hex, x, y, z, rx, ry, rz, sx, sy, sz);
  const B = (w, h, d, hex, x, y, z) => add(bgeo(w, h, d), hex, x, y, z);
  const body = o.col, dark = o.dark || o.col, hc = o.headCol || o.col;
  const by = o.legH + o.hgt / 2, topY = o.legH + o.hgt;
  S(o.wid * 0.57, o.hgt * 0.62, o.len * 0.56, body, 0, by, 0, 12);
  S(o.nw * 0.62, o.neck * 0.72, o.nw * 0.62, body, 0, topY + o.neck * 0.42, -o.len / 2 + 0.18, 9);
  const hy = topY + o.neck * 0.82 + o.hh * 0.28, hz = -o.len / 2 - o.hl * 0.28;
  S(o.hw * 0.68, o.hh * 0.7, o.hl * 0.58, hc, 0, hy, hz, 10);
  S(o.hw * 0.42, o.hh * 0.28, o.hl * 0.28, dark, 0, hy - o.hh * 0.16, hz - o.hl * 0.42, 8);
  for (const sx of [-1, 1]) {
    S(0.035, 0.035, 0.025, 0x08090a, sx * o.hw * 0.42, hy + o.hh * 0.08, hz - o.hl * 0.22, 5);
    const earY = hy + o.hh * 0.52;
    if (o.longEars) S(0.065, 0.23, 0.075, dark, sx * o.hw * 0.45, earY + 0.12, hz + 0.015, 6, 0, 0, sx * -0.18);
    else S(0.095, 0.12, 0.09, dark, sx * o.hw * 0.58, earY, hz + 0.02, 6);
  }
  S(o.wid * 0.22, o.hgt * 0.28, o.len * 0.22, dark, 0, by + o.hgt * 0.03, o.len * 0.48, 7);
  if (o.bushyTail) S(0.16, 0.17, 0.42, dark, 0, by + 0.05, o.len * 0.68, 8);
  if (o.feline) S(0.07, 0.07, 0.65, dark, 0, by, o.len * 0.72, 6);
  if (o.pointed) S(o.hw * 0.38, o.hh * 0.25, o.hl * 0.42, hc, 0, hy - 0.03, hz - o.hl * 0.52, 7, -0.12);
  if (o.tusks) for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.055, 0.22, 6), 0xe8dfc9, sx * o.hw * 0.5, hy - 0.06, hz - 0.04, 0, 0, sx * 0.3);
  if (o.antlers) for (const sx of [-1, 1]) { B(0.04, 0.45, 0.04, dark, sx * 0.1, topY + o.neck + o.hh + 0.05, -o.len / 2 - 0.05); B(0.04, 0.04, 0.3, dark, sx * 0.1, topY + o.neck + o.hh + 0.25, -o.len / 2 - 0.15); }
  if (o.hump) S(0.48, 0.42, 0.52, body, 0, topY + 0.12, -0.12, 9);
  if (o.spots) { B(o.wid + 0.02, 0.35, 0.55, dark, 0, by + 0.1, 0.25); B(o.wid + 0.02, 0.3, 0.4, dark, 0, by - 0.05, -0.55); }
  if (o.stripes) for (let i = -3; i <= 2; i++) B(o.wid + 0.02, o.hgt + 0.02, 0.08, dark, 0, by, i * 0.3);
  const leg = paint(GS.plain(new THREE.BoxGeometry(o.lw, o.legH, o.lw)), dark); leg.translate(0, -o.legH / 2, 0);
  const legPos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legPos.push([sx * o.wid * 0.38, o.legH, sz * o.len * 0.36, (sx * sz > 0) ? 0 : Math.PI]);
  e = { geo: GS.mergeGeos(parts), leg, legPos };
  animalGeos.set(name, e);
  return e;
}
export function makeAnimal(name) {
  const e = buildAnimal(name);
  const g = new THREE.Group();
  const body = new THREE.Mesh(e.geo, animalMat); body.castShadow = true; g.add(body);
  const legs = [];
  for (const lp of e.legPos) {
    const pv = new THREE.Group(); pv.position.set(lp[0], lp[1], lp[2]);
    pv.add(new THREE.Mesh(e.leg, animalMat)); g.add(pv);
    legs.push({ pv, ph: lp[3] });
  }
  return { g, legs, body };
}

export const auraGeo = new THREE.SphereGeometry(1, 14, 10);
export const auraMats = [null,
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })];
function spawnAnimalHerd() {
  const ang = Math.random() * Math.PI * 2, dist = 55 + Math.random() * 420;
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
  const n = Math.min(HERD[name] + (Math.random() < 0.7 ? 1 : 0), MAXA - animals.length);
  for (let i = 0; i < n; i++) {
    const m = makeAnimal(name);
    const roll = Math.random(), tier = roll < 0.015 ? 2 : (roll < 0.085 ? 1 : 0);
    const sc = (0.9 + Math.random() * 0.2) * (tier === 2 ? 1.3 : tier === 1 ? 1.12 : 1);
    m.g.scale.setScalar(sc);
    let aura = null;
    if (tier) {
      const S = SPECIES[name], H = S.legH + S.hgt + S.neck * 0.6;
      aura = new THREE.Mesh(auraGeo, auraMats[tier]);
      aura.scale.set(S.wid * 0.9 + 0.5, H * 0.62, S.len * 0.85 + 0.2);
      aura.position.y = H * 0.5;
      m.g.add(aura);
    }
    scene.add(m.g);
    animals.push({
      tier, aura, g: m.g, body: m.body, name, legs: m.legs, x: x + (Math.random() - 0.5) * 10, z: z + (Math.random() - 0.5) * 10, y: h,
      yaw: Math.random() * 6.283, tyaw: 0, sp: 0, state: 'idle', t: Math.random() * 4, phase: Math.random() * 6, sc, legsOn: true, n: 0
    });
  }
}

export function updateAnimals(dt) {
  animalTimer -= dt;
  if (animalTimer <= 0) { animalTimer = 0.42; if (animals.length < MAXA) spawnAnimalHerd(); }
  const pspd = GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz);     // à pied : ni écrasées ni effrayées
  for (let i = animals.length - 1; i >= 0; i--) {
    const a = animals[i];
    const dx = a.x - GS.P.x, dz = a.z - GS.P.z, pd = Math.hypot(dx, dz);
    if (pd > 620) { scene.remove(a.g); animals.splice(i, 1); continue; }
    if (a.dead) { updateCorpse(a, dt); if (a.age > 45) { scene.remove(a.g); animals.splice(i, 1); } continue; }
    if (pd > 180 && (++a.n & 3)) continue;           // les bêtes lointaines se mettent à jour moins souvent
    {
      const sx = GS.P.x - GS.P.px, sz = GS.P.z - GS.P.pz, l2 = sx * sx + sz * sz;
      const tt = l2 > 1e-6 ? clamp(((a.x - GS.P.px) * sx + (a.z - GS.P.pz) * sz) / l2, 0, 1) : 0;
      if (GS.P.alt < 3 && pspd > 5 && Math.hypot(GS.P.px + sx * tt - a.x, GS.P.pz + sz * tt - a.z) < 2.4 * Math.max(0.8, a.sc)) { killAnimal(a, pspd); continue; }
    }
    if (pd < 35 && pspd > 4) {
      if (a.state !== 'flee') { a.state = 'flee'; a.t = 6; }
      a.tyaw = Math.atan2(-dx, -dz); a.sp = 8 * a.sc;
    } else if (a.state === 'flee' && (pd > 90 || a.t <= 0)) { a.state = 'idle'; a.sp = 0; a.t = 2; }
    a.t -= dt;
    if (a.state !== 'flee' && a.t <= 0) {
      a.t = 3 + Math.random() * 6;
      if (Math.random() < 0.55) { a.state = 'walk'; a.tyaw = Math.random() * 6.283; a.sp = 1.1 * a.sc; }
      else { a.state = 'idle'; a.sp = 0; }
    }
    a.yaw += clamp(normAngle(a.tyaw - a.yaw), -2.5 * dt, 2.5 * dt);
    if (a.sp > 0) {
      const nx = a.x - Math.sin(a.yaw) * a.sp * dt, nz = a.z - Math.cos(a.yaw) * a.sp * dt;
      const nh = surfaceAt(nx, nz);
      if (nh < -8 || Math.abs(nh - a.y) > 0.6 + a.sp * dt) { a.tyaw = Math.random() * 6.283; a.t = Math.min(a.t, 1); a.sp *= 0.3; }
      else { a.x = nx; a.z = nz; }
    }
    // la voiture les repousse doucement
    if (pd < 2.8) { const nx = dx / (pd || 1), nz = dz / (pd || 1); a.x += nx * (2.8 - pd); a.z += nz * (2.8 - pd); }
    a.y = surfaceAt(a.x, a.z);
    a.phase += a.sp * dt * 2.2;
    const amp = a.sp > 0.05 ? Math.min(0.7, 0.3 + a.sp * 0.05) : 0;
    for (const l of a.legs) l.pv.rotation.x = Math.sin(a.phase + l.ph) * amp;
  }
}

// ================= mort des animaux =================
GS.animalsKilled = save.a | 0;
export function killAnimal(a, spd) {
  const S = SPECIES[a.name], m = Math.sqrt(S.len * S.wid);
  a.dead = true; a.age = 0; a.state = 'dead'; a.sp = 0; a.bleed = 7; a.bt = 0;
  a.kvx = GS.P.vx * 0.8 + (Math.random() - 0.5) * 4; a.kvz = GS.P.vz * 0.8 + (Math.random() - 0.5) * 4;
  a.kvy = 6 + Math.random() * 8 + Math.min(spd, 60) * 0.15; a.spin = (Math.random() - 0.5) * 12;
  for (const l of a.legs) l.pv.rotation.x = (Math.random() - 0.5) * 1.6;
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
    if (a.y <= sh) { a.y = sh; a.kvy = 0; a.g.rotation.z = Math.PI / 2; if (a.rain && !a.landed) { a.landed = true; bleed(a.x, a.y + 0.5, a.z, 1, 0, 0); } }
  } else {
    a.kvx *= 0.9; a.kvz *= 0.9; a.x += a.kvx * dt; a.z += a.kvz * dt; a.y = surfaceAt(a.x, a.z);
    if (a.bleed > 0) {
      a.bleed -= dt; a.bt -= dt;
      if (a.bt <= 0) { a.bt = 0.15; bleed(a.x, a.y + 0.3, a.z, 0.25, 0, 0); addSplat(a.x + (Math.random() - 0.5) * 1.6, a.z + (Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.6); }
    }
  }
}

