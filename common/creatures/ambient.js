// Faune d'ambiance pour Libre : oiseaux (volées qui tournent, planent et se suivent) et poissons (bancs qui
// fuient et restent dans l'eau), autour du joueur, par biome. Tout est INSTANCIÉ (crowd.js) : quelques appels de rendu
// pour des dizaines d'animaux. Le jeu fournit le monde sous forme de petites fonctions :
//   createAmbientLife({ THREE, style, parent, biomeAt(x,z), groundAt(x,z), waterAt(x,z) → altitude de la surface ou null })
//   life.update(dt, focus { x, y, z, forward? }, { density: 0–1 (ctx.perf.tier), hour | daylight })
// Insectes (papillons, abeilles, libellules au-dessus de l'eau le jour ; lucioles qui clignotent la nuit) dans un rayon plus court (`insectRadius`, 38 m).
// Si tu passes `crowds` (ensemble partagé avec wildlife), c'est toi qui appelles crowds.update(dt, camera.position, forward).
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
/** Insectes par biome : [type, poids, moment] ; moment = 'day' (défaut), 'night' (lucioles), 'water' (libellules, au-dessus de l'eau). */
export const AMBIENT_INSECTS = {
  plains: [['butterfly', 3], ['bee', 3], ['firefly', 2, 'night']], forest: [['butterfly', 2], ['bee', 1], ['firefly', 3, 'night'], ['dragonfly', 2, 'water']],
  birch: [['butterfly', 3], ['bee', 1], ['firefly', 2, 'night']], jungle: [['butterfly', 3], ['bee', 1], ['dragonfly', 3, 'water'], ['firefly', 3, 'night']],
  savanna: [['bee', 2], ['butterfly', 1]], swamp: [['dragonfly', 4, 'water'], ['firefly', 4, 'night']], taiga: [['bee', 1], ['firefly', 1, 'night']],
  mountain: [['butterfly', 1]], city: [['butterfly', 1], ['bee', 1]],
};
const LEASH = { butterfly: 20, bee: 26, dragonfly: 9, firefly: 7 };   // distance max au foyer (m) : ils flânent autour d'un point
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
  const birds = [], schools = [], insects = [], ownsCrowds = !o.crowds;
  const maxInsects = o.maxInsects === undefined ? 40 : o.maxInsects, RI = o.insectRadius || 38;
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
    for (let k = sc.fish.length - 1; k >= 0; k--) { const q = sc.fish[k]; if (q.m.dead && q.m.removable) { q.m.dispose(); sc.fish.splice(k, 1); } }
    for (const q of sc.fish) {
      if (q.m.dead) { q.y = Math.min(surf - 0.05, (q.y === undefined ? surf - 1 : q.y) + 0.6 * dt); q.m.group.position.set(q.x, q.y, q.z); continue; }   // un poisson mort remonte à la surface
      const tx = sc.x + (q.ox * ch + q.oz * sh), tz = sc.z + (-q.ox * sh + q.oz * ch), e = Math.min(1, dt * 3);
      q.x += (tx - q.x) * e; q.z += (tz - q.z) * e; q.h += wrap(sc.h - q.h) * e;
      const y = surf - clamp(depth * q.df, 0.35, Math.max(0.4, depth - 0.3));
      q.y = y; q.m.group.position.set(q.x, y, q.z); q.m.group.rotation.y = q.h; q.m.setSpeed(sp); q.m.bank = 0; q.m.pitch = 0;
    }
  }
  // ---------- insectes : papillons, abeilles, libellules (de jour), lucioles (de nuit) ----------
  function spawnInsect(f, c, n) {
    const a = rng() * TAU, d = lerp(5, RI * 0.95, rng()), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    const biome = o.biomeAt ? o.biomeAt(x, z) : c.biome, key = AMBIENT_INSECTS[biome] ? biome : resolveBiome(biome), list = AMBIENT_INSECTS[key];
    if (!list) return;
    const w = water(x, z), over = w !== null && w !== undefined;
    let tot = 0; const ws = list.map((e) => { let q = e[1]; if (e[2] === 'night') q *= n; else q *= (1 - n); if (e[2] === 'water' ? !over : over) q = 0; tot += q; return q; });
    if (tot <= 0) return;
    let r = rng() * tot, type = list[0][0]; for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) { type = list[i][0]; break; } }
    const m = crowds.acquire(type, Math.floor(rng() * 2)); if (!m) return;
    const s = { m, type, x, z, hx: x, hz: z, h: rng() * TAU, y: surfaceAt(x, z) + 1, seed: rng() * 100, t: rng(), mode: rng() < 0.5, turnTarget: 0, sp: 1, leash: LEASH[type] || 15 };
    m.play('walk', { speed: 1 }); m.group.position.set(s.x, s.y, s.z); insects.push(s);
  }
  function updateInsect(s, dt) {
    const m = s.m, sin = Math.sin, tt = t + s.seed;
    if (m.dead) { s.y = Math.max(surfaceAt(s.x, s.z) + 0.05, s.y - 6 * dt); m.group.position.set(s.x, s.y, s.z); return; }
    let sp, turn, alt;
    if (s.type === 'butterfly') { turn = sin(tt * 1.3) * 1.4 + sin(tt * 0.41); sp = 1.6 + 0.5 * sin(tt * 0.9); alt = 0.8 + 0.9 * (0.5 + 0.5 * sin(tt * 1.9)); m.glide = Math.max(0, sin(tt * 0.8)) * 0.5; }
    else if (s.type === 'bee') {
      s.t -= dt; if (s.t <= 0) { s.mode = !s.mode; s.t = s.mode ? 1 + rng() * 1.5 : 0.3 + rng() * 0.5; s.turnTarget = (rng() - 0.5) * 3; }
      sp = s.mode ? 3.5 : 0.3; turn = s.mode ? sin(tt * 3) * 0.4 : s.turnTarget; alt = 0.6 + 1.2 * (0.5 + 0.5 * sin(tt * 0.7));
    } else if (s.type === 'dragonfly') {
      s.t -= dt; if (s.t <= 0) { s.mode = !s.mode; s.t = s.mode ? 0.35 + rng() * 0.4 : 0.8 + rng() * 1.8; s.turnTarget = (rng() - 0.5) * 3.5; }
      sp = s.mode ? 6 : 0.1; turn = s.mode ? 0 : s.turnTarget; alt = 0.7 + 0.5 * sin(tt * 0.5);
    } else { turn = sin(tt * 0.8) * 0.9; sp = 0.5; alt = 0.9 + 0.8 * sin(tt * 0.6); const g = clamp(sin(tt * 2.2) * 1.6 - 0.2, 0, 1); m.group.scale.set(g, g, g); }   // la luciole clignote
    const dx = s.hx - s.x, dz = s.hz - s.z;
    if (Math.hypot(dx, dz) > s.leash) turn = clamp(wrap(headingTo(dx, dz) - s.h) * 2.5, -2, 2);
    s.h += turn * dt; s.x += -Math.sin(s.h) * sp * dt; s.z += -Math.cos(s.h) * sp * dt;
    s.y += (surfaceAt(s.x, s.z) + alt - s.y) * Math.min(1, dt * 3);
    m.group.position.set(s.x, s.y, s.z); m.group.rotation.y = s.h; m.bank = clamp(turn * 0.25, -0.5, 0.5); m.speed = sp;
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
        if (b.m.dead) { b.y = Math.max(surfaceAt(b.x, b.z) + 0.1, b.y - 10 * dt); b.m.group.position.set(b.x, b.y, b.z); if (b.m.removable) dropBird(i); continue; }   // un oiseau abattu tombe
        updateBird(b, dt, f);
      }
      for (let i = schools.length - 1; i >= 0; i--) {
        const sc = schools[i];
        if (!sc.fish.length) { schools.splice(i, 1); continue; }
        if (Math.hypot(sc.x - f.x, sc.z - f.z) > R * 1.3) { for (const q of sc.fish) q.m.dispose(); schools.splice(i, 1); continue; }
        updateSchool(sc, dt, f);
      }
      if (nBirds() < tb) spawnFlock(f, c);
      else if (nBirds() > tb + 6) dropBird(birds.length - 1);       // la nuit, les oiseaux se posent (disparaissent loin de l'œil)
      if (o.waterAt && nFish() < tf) spawnSchool(f);
      const nn = night(c), ti = Math.round(maxInsects * density * (nn > 0.7 ? 0.6 : 1));          // insectes : de jour papillons et abeilles, de nuit lucioles
      for (let i = insects.length - 1; i >= 0; i--) {
        const s = insects[i];
        if (Math.hypot(s.x - f.x, s.z - f.z) > RI * 1.3 || (i === (insects.length * 7919 + (t * 10 | 0)) % insects.length && ((s.type === 'firefly' && nn < 0.35) || (s.type !== 'firefly' && nn > 0.8)))) { insects[i].m.dispose(); insects.splice(i, 1); continue; }
        updateInsect(s, dt);
        if (s.m.dead && s.m.removable) { s.m.dispose(); insects.splice(i, 1); }
      }
      for (let k = 0; k < 2 && insects.length < ti; k++) spawnInsect(f, c, nn);
      if (ownsCrowds) crowds.update(dt, f, f.forward);
    },
    /** Les bêtes vivantes d'ambiance (oiseaux, poissons, insectes) : pour combat.shoot / explode. */
    targets() { const t = []; for (const b of birds) if (!b.m.dead) t.push(b.m); for (const sc of schools) for (const q of sc.fish) if (!q.m.dead) t.push(q.m); for (const s of insects) if (!s.m.dead) t.push(s.m); return t; },
    stats() { const s = crowds.stats(); return { birds: nBirds(), fish: nFish(), insects: insects.length, drawCalls: s.drawCalls, triangles: s.triangles, lod0: s.lod0, lod1: s.lod1 }; },
    rebase(dx, dz) { for (const s of insects) { s.x -= dx; s.z -= dz; s.hx -= dx; s.hz -= dz; } for (const b of birds) { b.x -= dx; b.z -= dz; } for (const s of schools) { s.x -= dx; s.z -= dz; for (const q of s.fish) { q.x -= dx; q.z -= dz; } } },
    dispose() { if (ownsCrowds) crowds.dispose(); birds.length = 0; schools.length = 0; insects.length = 0; },
  };
}
