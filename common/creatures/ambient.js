// Faune d'ambiance pour Libre : oiseaux (volées qui tournent, planent et se suivent) et poissons (bancs qui
// fuient et restent dans l'eau), autour du joueur, par biome. Tout est INSTANCIÉ (crowd.js) : quelques appels de rendu
// pour des dizaines d'animaux. Le jeu fournit le monde sous forme de petites fonctions :
//   createAmbientLife({ THREE, style, parent, biomeAt(x,z), groundAt(x,z), waterAt(x,z) → altitude de la surface ou null })
//   life.update(dt, focus { x, y, z }, { density: 0–1 (ctx.perf.tier), hour | daylight })
// Deux variantes de couleur par espèce au plus (moins de foules = moins d'appels de rendu).
// Rien n'apparaît ni ne disparaît à l'écran : les animaux naissent et meurent entre 0,3 et 1,3 fois `radius` autour du focus.
import { createCrowdSet } from './crowd.js';
import { resolveBiome } from './biomes.js';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
const headingTo = (dx, dz) => Math.atan2(-dx, -dz);               // avant du modèle = −Z

/** Oiseaux par biome du monde (ids de common/world) ou du module : [type, poids]. Les ids absents n'ont pas d'oiseaux. */
export const AMBIENT_BIRDS = {
  plains: [['sparrow', 3], ['crow', 1]], forest: [['sparrow', 3], ['crow', 2]], birch: [['sparrow', 3]], taiga: [['crow', 3], ['sparrow', 1]],
  desert: [['eagle', 1]], savanna: [['eagle', 2], ['sparrow', 2]], jungle: [['parrot', 4], ['sparrow', 1]], snow: [['crow', 2], ['eagle', 1]],
  badlands: [['eagle', 2], ['crow', 1]], swamp: [['crow', 3], ['sparrow', 1]], beach: [['gull', 1]], ocean: [['gull', 1]],
  mountain: [['eagle', 2], ['crow', 2]], city: [['sparrow', 3], ['crow', 1]],
};
const GLIDE = { eagle: 0.75, gull: 0.55, crow: 0.3, parrot: 0.1, sparrow: 0.2 };   // part de vol plané

function pick(list, rng) {
  let s = 0; for (const e of list) s += e[1];
  let r = rng() * s;
  for (const e of list) { r -= e[1]; if (r <= 0) return e[0]; }
  return list[list.length - 1][0];
}
function night(c) { return typeof c.daylight === 'number' ? clamp(1 - c.daylight, 0, 1) : 0.5 + 0.5 * Math.cos((typeof c.hour === 'number' ? c.hour : 12) / 24 * TAU); }

export function createAmbientLife(opts) {
  const o = opts || {}, THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined), rng = o.rng || Math.random;
  const R = o.radius || 120, maxBirds = o.maxBirds === undefined ? 24 : o.maxBirds, maxFish = o.maxFish === undefined ? 40 : o.maxFish;
  const crowds = o.crowds || createCrowdSet({ THREE, style: o.style, parent: o.parent, shadows: o.shadows === true, capacity: o.capacity || 48 });
  const ground = o.groundAt || (() => 0), water = o.waterAt || (() => null);
  const birds = [], schools = [];
  let t = 0;

  const surfaceAt = (x, z) => { const w = water(x, z); return w === null || w === undefined ? ground(x, z) : w; };
  const nBirds = () => birds.length;
  const nFish = () => { let n = 0; for (const s of schools) n += s.fish.length; return n; };

  // ---------- oiseaux ----------
  function spawnFlock(f, ctx) {
    const a = rng() * TAU, d = lerp(R * 0.3, R * 0.95, rng()), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    const biome = o.biomeAt ? o.biomeAt(x, z) : ctx.biome, key = AMBIENT_BIRDS[biome] ? biome : resolveBiome(biome), list = AMBIENT_BIRDS[key];
    if (!list) return;
    const type = pick(list, rng), variant = Math.floor(rng() * 2), size = type === 'eagle' ? 1 : 1 + Math.floor(rng() * 4), h = rng() * TAU, alt0 = 6 + rng() * 16;
    let leader = null;
    for (let k = 0; k < size; k++) {
      const m = crowds.acquire(type, variant); if (!m) break;
      const b = { m, type, leader, ox: k ? (rng() - 0.5) * 5 : 0, oz: k ? 1 + rng() * 4 : 0, oy: k ? (rng() - 0.5) * 2 : 0, h, sp: m.info.walkSpeed * (0.85 + rng() * 0.25), alt0, x: x + (k ? (rng() - 0.5) * 4 : 0), z: z + (k ? (rng() - 0.5) * 4 : 0), y: surfaceAt(x, z) + alt0,
        turn: 0, turnTarget: 0, turnT: 0, seed: rng() * TAU };
      m.play('walk', { speed: b.sp }); m.group.position.set(b.x, b.y, b.z); m.group.rotation.y = h;
      birds.push(b); if (!leader) leader = b;
    }
  }
  function updateBird(b, dt, f) {
    const m = b.m, sin = Math.sin, cos = Math.cos;
    let tx = null, tz = null, turnGain = 1.2;
    if (b.leader && !b.leader.dead) {                              // suit son chef de volée, à sa place
      const L = b.leader, ch = cos(L.h), sh = sin(L.h);
      tx = L.x + (b.ox * ch + b.oz * sh); tz = L.z + (-b.ox * sh + b.oz * ch);
      const dx = tx - b.x, dz = tz - b.z, dist = Math.hypot(dx, dz);
      b.sp = L.sp * (1 + clamp((dist - 1) * 0.15, -0.25, 0.4)); turnGain = 2.4;
      if (dist < 0.6) { tx = null; b.h += wrap(L.h - b.h) * Math.min(1, dt * 3); }
    } else {
      b.leader = null;
      b.turnT -= dt;
      if (b.turnT <= 0) { b.turnT = 2 + rng() * 4; b.turnTarget = (rng() - 0.5) * 0.8; }
      if (Math.hypot(b.x - f.x, b.z - f.z) > R * 0.9) { tx = f.x; tz = f.z; }   // revient vers le joueur s'il s'éloigne trop
    }
    let turn;
    if (tx !== null) turn = clamp(wrap(headingTo(tx - b.x, tz - b.z) - b.h) * turnGain, -1, 1);
    else turn = b.turnTarget;
    b.turn += (turn - b.turn) * Math.min(1, dt * 2);
    b.h += b.turn * dt;
    b.x += -sin(b.h) * b.sp * dt; b.z += -cos(b.h) * b.sp * dt;
    const target = surfaceAt(b.x, b.z) + b.alt0 + (b.leader ? b.oy : 0), vy = (target - b.y) * 0.8;
    b.y += vy * dt;
    m.group.position.set(b.x, b.y, b.z); m.group.rotation.y = b.h;
    m.bank = clamp(b.turn * 0.9, -0.7, 0.7); m.pitch = clamp(vy / b.sp, -0.5, 0.5);
    m.glide = clamp((GLIDE[b.type] || 0.2) + 0.4 * sin(t * 0.5 + b.seed), 0, 1);
    m.speed = b.sp;
  }

  // ---------- poissons ----------
  function spawnSchool(f) {
    for (let tries = 0; tries < 10; tries++) {
      const a = rng() * TAU, d = lerp(R * 0.25, R * 0.95, rng()), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d, s = water(x, z);
      if (s === null || s === undefined) continue;
      const depth = s - ground(x, z); if (depth < 1.2) continue;
      const big = depth > 6 && rng() < 0.3, type = big ? 'fish_big' : 'fish_small', variant = Math.floor(rng() * 2), n = big ? 1 + Math.floor(rng() * 3) : 4 + Math.floor(rng() * 6);
      const sc = { x, z, h: rng() * TAU, sp: (big ? 1.8 : 1.3) + rng() * 0.6, turnT: 0, fish: [], big };
      for (let k = 0; k < n; k++) {
        const m = crowds.acquire(type, variant); if (!m) break;
        const q = { m, ox: (rng() - 0.5) * (big ? 4 : 2.5), oz: (rng() - 0.5) * (big ? 4 : 2.5), df: 0.15 + rng() * 0.7, x, z, h: sc.h };
        m.play('walk', { speed: sc.sp }); sc.fish.push(q);
      }
      if (sc.fish.length) { schools.push(sc); return; }
    }
  }
  function updateSchool(sc, dt, f) {
    const sin = Math.sin, cos = Math.cos;
    sc.turnT -= dt;
    if (sc.turnT <= 0) { sc.turnT = 3 + rng() * 5; sc.h += (rng() - 0.5) * 1.2; }
    let sp = sc.sp;
    const fx = sc.x - f.x, fz = sc.z - f.z;
    if (fx * fx + fz * fz < 64) { sc.h += wrap(headingTo(fx, fz) - sc.h) * Math.min(1, dt * 4); sp = sc.sp * 2.4; }   // fuit le joueur
    const nx = sc.x - sin(sc.h) * 4, nz = sc.z - cos(sc.h) * 4, s = water(nx, nz);
    if (s === null || s === undefined || s - ground(nx, nz) < 0.8) sc.h += PI * (0.5 + rng() * 0.5) * Math.min(1, dt * 6);   // la rive : demi-tour
    sc.x += -sin(sc.h) * sp * dt; sc.z += -cos(sc.h) * sp * dt;
    const surf = water(sc.x, sc.z);
    if (surf === null || surf === undefined) return;
    const ch = cos(sc.h), sh = sin(sc.h), depth = Math.max(0.4, surf - ground(sc.x, sc.z));
    for (const q of sc.fish) {
      const tx = sc.x + (q.ox * ch + q.oz * sh), tz = sc.z + (-q.ox * sh + q.oz * ch), e = Math.min(1, dt * 3);
      q.x += (tx - q.x) * e; q.z += (tz - q.z) * e; q.h += wrap(sc.h - q.h) * e;
      const y = surf - clamp(depth * q.df, 0.35, Math.max(0.4, depth - 0.3));
      q.m.group.position.set(q.x, y, q.z); q.m.group.rotation.y = q.h; q.m.setSpeed(sp); q.m.bank = 0; q.m.pitch = 0;
    }
  }
  function dropBird(i) { birds[i].dead = true; birds[i].m.dispose(); birds.splice(i, 1); }

  return {
    crowds,
    /** À chaque pas. focus = position du joueur/caméra ; ctx : { density 0–1, hour | daylight, biome (si pas de biomeAt) }. */
    update(dt, focus, ctx) {
      const c = ctx || {}, f = focus, density = clamp(c.density === undefined ? 1 : c.density, 0, 1);
      t += dt;
      const tb = Math.round(maxBirds * density * (1 - 0.7 * night(c))), tf = Math.round(maxFish * density);
      for (let i = birds.length - 1; i >= 0; i--) {
        const b = birds[i];
        if (Math.hypot(b.x - f.x, b.z - f.z) > R * 1.3) { dropBird(i); continue; }
        updateBird(b, dt, f);
      }
      for (let i = schools.length - 1; i >= 0; i--) {
        const sc = schools[i];
        if (Math.hypot(sc.x - f.x, sc.z - f.z) > R * 1.3) { for (const q of sc.fish) q.m.dispose(); schools.splice(i, 1); continue; }
        updateSchool(sc, dt, f);
      }
      if (nBirds() < tb) spawnFlock(f, c);
      else if (nBirds() > tb + 6) dropBird(birds.length - 1);       // la nuit, les oiseaux se posent (disparaissent loin de l'œil)
      if (o.waterAt && nFish() < tf) spawnSchool(f);
      crowds.update(dt, f);
    },
    stats() { const s = crowds.stats(); return { birds: nBirds(), fish: nFish(), drawCalls: s.drawCalls, triangles: s.triangles }; },
    rebase(dx, dz) { for (const b of birds) { b.x -= dx; b.z -= dz; } for (const s of schools) { s.x -= dx; s.z -= dz; for (const q of s.fish) { q.x -= dx; q.z -= dz; } } },
    dispose() { crowds.dispose(); birds.length = 0; schools.length = 0; },
  };
}
