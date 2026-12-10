// Gore : violent, réaliste, « un peu horrible » (règle de Noé du 9 déc.), RÉSERVÉ À GOOFY. Pas de censure douce.
//   createGore({ game: 'goofy', THREE, parent, style, quality, groundAt })
// Sans `game: 'goofy'` on obtient une version INERTE (mêmes méthodes, ne dessine rien) : Libre et Arcade ne peuvent pas en afficher par erreur.
// Ce que ça fait : jets de sang qui giclent par saccades à la blessure, gouttes qui retombent et tachent, blessés qui saignent en
// marchant (traînée de gouttes et de taches), flaques sous les corps qui s'agrandissent, éclaboussures en éventail, viscères et
// os qui giclent, membres / tête / queue arrachés (même sans mort si le coup est très fort) qui volent, rebondissent et laissent des traces.
// Coût borné (on optimise, on ne retire rien) : UN InstancedMesh pour toutes les gouttes, UN pour toutes les taches, 8 morceaux au plus ;
// pools fixes, aucune allocation par image ; `quality` (0,15–1) réduit les nombres selon le palier (ctx.perf.tier).
//   combat = createCombat({ gore })  → les coups appellent gore.hit / gore.kill tout seuls ; gore.update(dt) à chaque image.
import { sharedMaterial } from './creature.js';

const TAU = Math.PI * 2;
const FLESH = [0xb03040, 0x8a1424, 0x6a0c18, 0xe8dcc8];        // viscères, chair, os : mélangés aux gerbes

function inert() {
  const stats = { drops: 0, decals: 0, chunks: 0, jets: 0, bleeding: 0, pools: 0, drawCalls: 0, enabled: false, capacity: { drops: 0, decals: 0, chunks: 0 } };
  return { enabled: false, root: null, hit() {}, kill() {}, splat() {}, bleed() {}, update() {}, stats() { return stats; }, clear() {}, dispose() {} };
}

export function createGore(opts) {
  const o = opts || {};
  if (o.game !== 'goofy') return inert();
  const THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined), q = Math.max(0.15, Math.min(1, o.quality === undefined ? 1 : o.quality));
  const ground = o.groundAt || (() => 0), rnd = o.rng || Math.random, voxel = o.style === 'voxel';
  const NP = Math.round(260 * q), ND = Math.round(64 * q) + 10 + Math.round(26 * q) + 6, NC = Math.max(3, Math.round(8 * q)), NB = Math.round(26 * q) + 6, DECAL_LIFE = 50;   // NB = emplacements réservés aux grandes flaques
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), eul = new THREE.Euler(), axis = new THREE.Vector3(), qd = new THREE.Quaternion();
  const root = new THREE.Group(); root.name = 'gore'; if (o.parent) o.parent.add(root);
  // Three r128 : la couleur par instance (setColorAt) n'agit que si le matériau a vertexColors ET que la géométrie porte un attribut `color` (blanc ici)
  const whiten = (geo) => { geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); return geo; };

  // ---------- gouttes, viscères ----------
  const P = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), s: new Float32Array(NP), age: new Float32Array(NP), life: new Float32Array(NP), st: new Uint8Array(NP), hex: new Uint32Array(NP), big: new Uint8Array(NP) };
  const pm = new THREE.InstancedMesh(whiten(new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshLambertMaterial({ vertexColors: true }), NP);
  pm.frustumCulled = false; pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NP; i++) { pm.setMatrixAt(i, m4.makeScale(0, 0, 0)); pm.setColorAt(i, col.set(0xffffff)); }
  pm.count = 0;                                                    // après setColorAt : il alloue le tableau de couleurs avec `count`
  root.add(pm);
  let pHead = 0, pHi = 0;
  function drop(x, y, z, vx, vy, vz, s, hex, life, big) {
    const i = pHead; pHead = (pHead + 1) % NP;
    P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.s[i] = s; P.age[i] = 0; P.life[i] = life; P.st[i] = 1; P.hex[i] = hex; P.big[i] = big ? 1 : 0;
    const k = 0.75 + rnd() * 0.4; col.set(hex); col.r = Math.min(1, col.r * k); col.g = Math.min(1, col.g * k); col.b = Math.min(1, col.b * k); pm.setColorAt(i, col);
    if (i + 1 > pHi) pHi = i + 1;
  }

  // ---------- taches au sol, flaques ----------
  const SZ = voxel ? 16 : 64, data = new Uint8Array(SZ * SZ * 4);
  (function makeSplat() {                                         // masque procédural : flaque centrale irrégulière + gouttelettes et traînées autour
    const blobs = [[0.5, 0.5, 0.27]]; for (let i = 0; i < 6; i++) { const a = rnd() * TAU, d = 0.12 + rnd() * 0.2; blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.08 + rnd() * 0.1]); }
    for (let i = 0; i < 14; i++) { const a = rnd() * TAU, d = 0.3 + rnd() * 0.17; blobs.push([0.5 + Math.cos(a) * d, 0.5 + Math.sin(a) * d, 0.015 + rnd() * 0.03]); }
    for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
      let a = 0; const u = (x + 0.5) / SZ, v = (y + 0.5) / SZ;
      for (const b of blobs) { const d = Math.hypot(u - b[0], v - b[1]) / b[2]; a = Math.max(a, d < 1 ? (voxel ? 1 : Math.min(1, (1 - d) * 4)) : 0); }
      const i = (y * SZ + x) * 4; data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = Math.round(a * 240);
    }
  })();
  const tex = new THREE.DataTexture(data, SZ, SZ, THREE.RGBAFormat); tex.needsUpdate = true; if (voxel) { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; }
  const plane = whiten(new THREE.PlaneGeometry(1, 1)); plane.rotateX(-Math.PI / 2);
  const dm = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ vertexColors: true, map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), ND);
  dm.frustumCulled = false; dm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < ND; i++) { dm.setMatrixAt(i, m4.makeScale(0, 0, 0)); dm.setColorAt(i, col.set(0xffffff)); }
  dm.count = 0; root.add(dm);
  const D = { x: new Float32Array(ND), y: new Float32Array(ND), z: new Float32Array(ND), r: new Float32Array(ND), sx: new Float32Array(ND), sz: new Float32Array(ND), age: new Float32Array(ND), on: new Uint8Array(ND), grow: new Float32Array(ND) };
  let dHeadS = NB, dHeadB = 0, dHi = 0, dDirty = false;           // deux anneaux : grandes flaques [0, NB) et petites traces [NB, ND) : les gouttes ne recyclent plus les flaques
  const pools = [];                                                // flaques qui s'agrandissent sous les corps
  function decal(x, z, size, hex, stretchX, stretchZ, dark, big) {
    let i;
    if (big) { i = dHeadB; dHeadB = (dHeadB + 1) % NB; } else { i = dHeadS; dHeadS = NB + ((dHeadS - NB + 1) % (ND - NB)); }
    for (let k = pools.length - 1; k >= 0; k--) if (pools[k].i === i) pools.splice(k, 1);   // la plus ancienne tache est recyclée : elle ne grandit plus
    D.x[i] = x; D.y[i] = ground(x, z) + 0.03 + (i % 5) * 0.004; D.z[i] = z; D.r[i] = rnd() * TAU; D.sx[i] = size * (stretchX || 1); D.sz[i] = size * (stretchZ || 1); D.age[i] = 0; D.on[i] = 1; D.grow[i] = 0;
    col.set(hex); const k = dark || 0.78; col.r *= k; col.g *= k; col.b *= k; dm.setColorAt(i, col); if (i + 1 > dHi) dHi = i + 1; dDirty = true;
    return i;
  }
  function pool(x, z, rmax, hex) { if (pools.length >= 10) pools.shift(); const i = decal(x, z, rmax * 0.25, hex, 1, 1, 0.62, true); pools.push({ i, rmax, age: 0 }); }

  // ---------- morceaux arrachés ----------
  const mat = sharedMaterial(THREE), C = [];
  for (let i = 0; i < NC; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.visible = false; m.matrixAutoUpdate = true; root.add(m); C.push({ m, on: false, vx: 0, vy: 0, vz: 0, w: 0, wx: 0, wy: 0, wz: 0, age: 0, rest: 0, r: 0.2, s0: 1, blood: 0xa01818, landed: false, trail: 0 }); }
  let cHead = 0;
  function chunk(piece, vx, vy, vz, hex) {
    if (!piece) return;
    const c = C[cHead]; cHead = (cHead + 1) % NC;
    c.m.geometry = piece.geo; piece.matrix.decompose(c.m.position, c.m.quaternion, c.m.scale);
    const sc = c.m.scale.x; c.s0 = sc; c.r = Math.max(0.12, Math.min(0.7, sc * 0.35)); c.m.visible = true;
    c.on = true; c.age = 0; c.rest = 0; c.vx = vx; c.vy = vy; c.vz = vz; c.w = 4 + rnd() * 8; c.wx = rnd() - 0.5; c.wy = rnd() - 0.5; c.wz = rnd() - 0.5; c.blood = hex; c.landed = false; c.trail = 0;
  }

  // ---------- jets, saignement ----------
  const J = [], MAXJ = 6, B = [], MAXB = 12;
  function jet(p, dir, power, hex, dur, target) {
    if (J.length >= MAXJ) J.shift();
    const g = target ? target.group.position : null;
    J.push({ x: p.x, y: p.y, z: p.z, ox: g ? p.x - g.x : 0, oy: g ? p.y - g.y : 0, oz: g ? p.z - g.z : 0, t: target || null, dx: dir.x, dy: Math.max(0.2, dir.y), dz: dir.z, power, hex, dur, age: 0 });
  }
  function bleed(target) { if (B.length < MAXB && !B.some((b) => b.t === target)) B.push({ t: target, acc: 0, dist: 0, lx: target.group.position.x, lz: target.group.position.z }); }

  function burst(x, y, z, dx, dy, dz, n, power, size, hex, big) {
    for (let i = 0; i < n; i++) {
      const sp = power * (0.5 + rnd()), sx = (rnd() - 0.5) * 2.4, sy = rnd() * 2.4, sz = (rnd() - 0.5) * 2.4;
      drop(x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, z + (rnd() - 0.5) * 0.2, dx * sp + sx, dy * sp + sy + 1.2, dz * sp + sz, size * (0.5 + rnd()), hex, 0.9 + rnd() * 1.0, big);
    }
  }
  function gibs(x, y, z, dx, dz, n) {                              // viscères, chair, os : gros fragments
    for (let i = 0; i < n; i++) { const sp = 3 + rnd() * 7, a = rnd() * TAU; drop(x, y, z, dx * sp * 0.6 + Math.cos(a) * 3, 2 + rnd() * 6, dz * sp * 0.6 + Math.sin(a) * 3, 0.1 + rnd() * 0.13, FLESH[(rnd() * FLESH.length) | 0], 1.6 + rnd() * 1.4, true); }
  }

  return {
    enabled: true, root,
    /** Impact : gouttes, jet de sang qui gicle par saccades, tache ; un coup très fort arrache un membre même sans tuer. */
    hit(target, p, dir, dmg) {
      const hex = target.blood === undefined ? 0xa01818 : target.blood, g = target.group.position;
      burst(p.x, p.y, p.z, dir.x, Math.max(0, dir.y), dir.z, Math.max(2, Math.round(Math.min(16, 3 + dmg * 0.22) * q)), 4.5, 0.05 + Math.min(0.09, dmg * 0.0009), hex);
      if (dmg >= 6) jet(p, dir, Math.min(1.5, 0.4 + dmg * 0.02), hex, 0.35 + Math.min(1.2, dmg * 0.012), target);
      if (rnd() < 0.35 + dmg * 0.005) decal(g.x + dir.x * 0.8 + (rnd() - 0.5), g.z + dir.z * 0.8 + (rnd() - 0.5), 0.3 + Math.min(0.8, dmg * 0.012), hex);
      if (target.hp < target.maxHp * 0.5) bleed(target);
      if (dmg > target.maxHp * 0.3 && target.detach && rnd() < 0.45) { const s = 3 + rnd() * 5; chunk(target.detach(), dir.x * s, 3 + rnd() * 4, dir.z * s, hex); gibs(p.x, p.y, p.z, dir.x, dir.z, Math.round(5 * q)); }
    },
    /** Mort : grande gerbe, viscères et os, éclaboussures en éventail, flaque qui s'agrandit, membres arrachés (plus nombreux : roquette, lame, choc). */
    kill(target, p, dir, kind) {
      const hex = target.blood === undefined ? 0xa01818 : target.blood, g = target.group.position, r = Math.max(0.4, target.info.radius);
      burst(p.x, p.y, p.z, dir.x, Math.max(0.25, dir.y), dir.z, Math.round(26 * q), 6.5, 0.085, hex);
      gibs(p.x, p.y, p.z, dir.x, dir.z, Math.round(10 * q) + 3);
      jet(p, dir, 1.3, hex, 1.2, target);                                           // l'artère : plusieurs saccades
      pool(g.x, g.z, r * 2.6, hex);
      for (let i = 0; i < 4; i++) { const a = Math.atan2(dir.z, dir.x) + (rnd() - 0.5) * 2.2, d = r * (0.8 + rnd() * 2.2); decal(g.x + Math.cos(a) * d, g.z + Math.sin(a) * d, r * (0.45 + rnd() * 0.8), hex, 1 + rnd() * 0.8, 0.7, 0.8, true); }   // éventail d'éclaboussures
      const heavy = kind === 'rocket' || kind === 'blade' || kind === 'ram', nc = Math.min(NC, heavy ? 3 + Math.round(3 * q) : 1 + (rnd() < 0.5 ? 1 : 0));
      for (let i = 0; i < nc && target.detach; i++) {
        const s = 4 + rnd() * 7; chunk(target.detach(), dir.x * s + (rnd() - 0.5) * 3, 3 + rnd() * 6, dir.z * s + (rnd() - 0.5) * 3, hex);
        burst(g.x, g.y + r, g.z, dir.x, 0.5, dir.z, Math.round(6 * q), 3.5, 0.07, hex);
      }
    },
    /** Saigne (une bête blessée laisse une traînée de gouttes et de taches en bougeant). Appelé tout seul par hit(). */
    bleed,
    /** Tache et gouttes à un point quelconque (voiture qui écrase une bête, etc.). */
    splat(p, hex, size) { const h = hex === undefined ? 0xa01818 : hex; burst(p.x, p.y, p.z, 0, 1, 0, Math.round(12 * q), 3.5, 0.07, h); gibs(p.x, p.y, p.z, 0, 0, Math.round(4 * q)); decal(p.x, p.z, size || 1, h); },
    update(dt) {
      // jets : émettent des gouttes par saccades (battement) tant que dure la blessure, en suivant la bête
      for (let i = J.length - 1; i >= 0; i--) {
        const j = J[i]; j.age += dt;
        if (j.age >= j.dur) { J.splice(i, 1); continue; }
        if (j.t && !(j.t.active === false)) { const g = j.t.group.position; j.x = g.x + j.ox; j.y = g.y + j.oy; j.z = g.z + j.oz; }
        const k = 1 - j.age / j.dur, pulse = 0.5 + 0.5 * Math.sin(j.age * 15), n = Math.round(60 * dt * j.power * k * (0.3 + pulse) * q + rnd());
        for (let n2 = 0; n2 < n; n2++) { const sp = (3 + rnd() * 5) * (0.6 + 0.6 * k) * (0.7 + 0.5 * pulse); drop(j.x, j.y, j.z, j.dx * sp + (rnd() - 0.5) * 1.2, j.dy * sp * 0.6 + rnd() * 1.5, j.dz * sp + (rnd() - 0.5) * 1.2, 0.045 + rnd() * 0.05, j.hex, 0.7 + rnd() * 0.7); }
      }
      // blessés : traînée de gouttes et de taches
      for (let i = B.length - 1; i >= 0; i--) {
        const b = B[i], t = b.t;
        if (t.dead || t.active === false) { B.splice(i, 1); continue; }
        const g = t.group.position; b.acc += dt; b.dist += Math.hypot(g.x - b.lx, g.z - b.lz); b.lx = g.x; b.lz = g.z;
        if (b.acc > 0.12) { b.acc = 0; drop(g.x, g.y + t.info.height * 0.4, g.z, (rnd() - 0.5), 0.5, (rnd() - 0.5), 0.045 + rnd() * 0.04, t.blood === undefined ? 0xa01818 : t.blood, 0.8); }
        if (b.dist > 1.3) { b.dist = 0; decal(g.x + (rnd() - 0.5) * 0.4, g.z + (rnd() - 0.5) * 0.4, 0.22 + rnd() * 0.2, t.blood === undefined ? 0xa01818 : t.blood); }
      }
      // gouttes et viscères
      let any = false, hi = 0;
      for (let i = 0; i < pHi; i++) {
        if (!P.st[i]) continue;
        P.age[i] += dt; const a = P.age[i], l = P.life[i];
        if (a >= l) { P.st[i] = 0; pm.setMatrixAt(i, m4.makeScale(0, 0, 0)); any = true; continue; }
        if (P.st[i] === 1) {
          P.vy[i] -= 15 * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
          const gy = ground(P.x[i], P.z[i]) + P.s[i] * 0.5;
          if (P.y[i] <= gy) { P.y[i] = gy; P.st[i] = 2; if (rnd() < (P.big[i] ? 0.4 : 0.15) && P.s[i] > 0.06) decal(P.x[i], P.z[i], P.s[i] * (P.big[i] ? 6 : 5), P.hex[i], 1, 1); }
        }
        const f = a > l * 0.7 ? Math.max(0, 1 - (a - l * 0.7) / (l * 0.3)) : 1, s = P.s[i] * f * (P.st[i] === 2 ? 1.4 : 1);
        m4.makeScale(s, s * (P.st[i] === 2 ? 0.35 : 1), s); m4.setPosition(P.x[i], P.y[i], P.z[i]); pm.setMatrixAt(i, m4); any = true; hi = i + 1;
      }
      pHi = hi; pm.count = pHi; if (any) { pm.instanceMatrix.needsUpdate = true; pm.instanceColor.needsUpdate = true; }
      // flaques qui grandissent
      for (let i = pools.length - 1; i >= 0; i--) { const p = pools[i]; p.age += dt; const u = Math.min(1, p.age / 7), s = p.rmax * (0.25 + 0.75 * (1 - (1 - u) * (1 - u))); D.sx[p.i] = s; D.sz[p.i] = s; D.age[p.i] = Math.min(D.age[p.i], 0.31); dDirty = true; if (u >= 1) pools.splice(i, 1); }
      // taches
      if (dHi) {
        let dh = 0;
        for (let i = 0; i < dHi; i++) {
          if (!D.on[i]) continue;
          D.age[i] += dt; const k = D.age[i] > DECAL_LIFE - 6 ? Math.max(0, (DECAL_LIFE - D.age[i]) / 6) : 1;
          if (D.age[i] >= DECAL_LIFE) { D.on[i] = 0; dm.setMatrixAt(i, m4.makeScale(0, 0, 0)); dDirty = true; continue; }
          if (D.age[i] < 0.3 || k < 1 || dDirty) { pos.set(D.x[i], D.y[i], D.z[i]); eul.set(0, D.r[i], 0); quat.setFromEuler(eul); const gr = 0.4 + 0.6 * Math.min(1, D.age[i] * 4); scl.set(D.sx[i] * gr * k, 1, D.sz[i] * gr * k); m4.compose(pos, quat, scl); dm.setMatrixAt(i, m4); }
          dh = i + 1;
        }
        dm.count = dh; dHi = dh; if (dDirty || dh) { dm.instanceMatrix.needsUpdate = true; dm.instanceColor.needsUpdate = true; } dDirty = false;
      }
      // morceaux : volent, rebondissent, laissent des traces
      for (let i = 0; i < NC; i++) {
        const c = C[i]; if (!c.on) continue;
        c.age += dt; const m = c.m;
        if (c.rest < 1) {
          c.vy -= 15 * dt; m.position.x += c.vx * dt; m.position.y += c.vy * dt; m.position.z += c.vz * dt;
          axis.set(c.wx, c.wy, c.wz).normalize(); qd.setFromAxisAngle(axis, c.w * dt); m.quaternion.premultiply(qd);
          c.trail += dt; if (c.trail > 0.07) { c.trail = 0; drop(m.position.x, m.position.y, m.position.z, (rnd() - 0.5), 0.3, (rnd() - 0.5), 0.05 + rnd() * 0.04, c.blood, 0.7); }   // le membre arraché saigne en volant
          const gy = ground(m.position.x, m.position.z) + c.r;
          if (m.position.y < gy) { m.position.y = gy; if (!c.landed) { c.landed = true; decal(m.position.x, m.position.z, c.r * 4, c.blood, 1.3, 1, 0.8, true); burst(m.position.x, gy, m.position.z, 0, 1, 0, Math.round(6 * q), 2.5, 0.06, c.blood); } c.vy = -c.vy * 0.3; c.vx *= 0.6; c.vz *= 0.6; c.w *= 0.6; if (Math.abs(c.vy) < 0.8) { c.vy = 0; c.rest = 1; } }
        }
        if (c.age > 9) { const s = Math.max(0, 1 - (c.age - 9) / 1.2); m.scale.setScalar(c.s0 * s); if (c.age > 10.2) { c.on = false; m.visible = false; m.scale.setScalar(c.s0); } }
      }
    },
    stats() {
      let p = 0, d = 0, c = 0; for (let i = 0; i < pHi; i++) if (P.st[i]) p++; for (let i = 0; i < dHi; i++) if (D.on[i]) d++; for (const k of C) if (k.on) c++;
      return { enabled: true, drops: p, decals: d, chunks: c, jets: J.length, bleeding: B.length, pools: pools.length, drawCalls: (p ? 1 : 0) + (d ? 1 : 0) + c, capacity: { drops: NP, decals: ND, chunks: NC } };
    },
    clear() { for (let i = 0; i < NP; i++) { P.st[i] = 0; pm.setMatrixAt(i, m4.makeScale(0, 0, 0)); } for (let i = 0; i < ND; i++) { D.on[i] = 0; dm.setMatrixAt(i, m4.makeScale(0, 0, 0)); } for (const c of C) { c.on = false; c.m.visible = false; } J.length = 0; B.length = 0; pools.length = 0; pm.count = 0; dm.count = 0; pHi = 0; dHi = 0; },
    dispose() { if (root.parent) root.parent.remove(root); pm.geometry.dispose(); pm.material.dispose(); pm.dispose(); plane.dispose(); dm.material.dispose(); dm.dispose(); tex.dispose(); },
  };
}
