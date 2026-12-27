// Objets cassables d'Arcade posés autour du joueur : cartons, bottes de foin (campagne), bonshommes de neige (neige), quilles géantes
// et, rarement, une tirelire-cochon. Les morceaux volent, rebondissent puis disparaissent. Exploits : « Strike ! », « Cochon doré »,
// « Carton plein ». Placés hors des voies (trottoirs, terrain nu), jamais dans un bâtiment (eggs/dropzone.js).
import { VB, materials } from '../gfx/voxel.js';
import { CELL, ROAD_W, SIDEWALK, biomeOf, roadAt, isWater, isHw } from '../world/layout.js';
import { createDropZone } from './dropzone.js';

const GRAVITY = 22, LIFE = 2.6, MAX_GROUPS = 4;
const BUILD = {
  carton: (b) => { b.box(0, 0, 0, 0.95, 0.85, 0.95, 0xb98a55); b.box(0, 0.85, 0, 0.97, 0.05, 0.2, 0xd8b98a); b.box(0, 0.35, 0.48, 0.3, 0.25, 0.02, 0xf4f2e9); },
  hay: (b) => { b.box(0, 0, 0, 1.3, 0.8, 0.9, 0xe0bd4f); b.box(-0.35, 0, 0, 0.1, 0.82, 0.92, 0x9c7a2e); b.box(0.35, 0, 0, 0.1, 0.82, 0.92, 0x9c7a2e); },
  snowBody: (b) => b.box(0, 0, 0, 1.3, 1.1, 1.3, 0xf2f6f8),
  snowHead: (b) => { b.box(0, 0, 0, 0.8, 0.75, 0.8, 0xf2f6f8); b.box(0, 0.3, -0.5, 0.14, 0.14, 0.35, 0xf08a2b); b.box(-0.18, 0.48, -0.41, 0.1, 0.1, 0.02, 0x23242a); b.box(0.18, 0.48, -0.41, 0.1, 0.1, 0.02, 0x23242a); b.box(0, 0.75, 0, 0.55, 0.45, 0.55, 0x23242a); },
  pin: (b) => { b.box(0, 0, 0, 0.55, 0.9, 0.55, 0xf4f2e9); b.box(0, 0.9, 0, 0.3, 0.2, 0.3, 0xe2453c); b.box(0, 1.1, 0, 0.42, 0.4, 0.42, 0xf4f2e9); },
  piggy: (b) => {
    b.box(0, 0.45, 0, 1.6, 1.3, 2.2, 0xf29bb0); b.box(0, 0.75, -1.3, 0.8, 0.6, 0.4, 0xe57d97); for (const x of [-0.5, 0.5]) b.box(x, 1.75, -0.8, 0.35, 0.35, 0.2, 0xe57d97);
    for (const x of [-0.55, 0.55]) for (const z of [-0.75, 0.75]) b.box(x, 0, z, 0.35, 0.5, 0.35, 0xe57d97);
    b.box(0, 1.76, 0.1, 0.18, 0.05, 0.8, 0x23242a); b.box(0, 1.8, 0.1, 0.1, 0.45, 0.45, 0xfad24c);
  },
};

export function createSmash(S, grant) {
  const zone = createDropZone(S), groups = [], geos = {};
  const geo = (k) => { if (!geos[k]) { const b = new VB(); BUILD[k](b); geos[k] = b.geometry(); } return geos[k]; };
  /** Un tas au repos = UN seul maillage (un appel de dessin) ; il ne se sépare en morceaux qu'au premier choc. */
  function pile(g) {
    const key = 'tas-' + g.kind;
    if (!geos[key]) {
      const b = new VB();
      for (const q of g.pieces) { const ox = q.x - g.x, oy = q.y, oz = q.z - g.z; BUILD[q.kind]({ box: (x, y, z, ...rest) => b.box(x + ox, y + oy, z + oz, ...rest) }); }
      geos[key] = b.geometry();
    }
    g.idle = new S.THREE.Mesh(geos[key], materials().solid); g.idle.position.set(g.x, 0, g.z); S.scene.add(g.idle);
  }
  function split(g) {
    if (!g.idle) return;
    S.scene.remove(g.idle); g.idle = null;
    for (const q of g.pieces) { q.m = new S.THREE.Mesh(geo(q.kind), materials().solid); q.m.position.set(q.x, q.y, q.z); S.scene.add(q.m); }
  }
  let spawnT = 4, stacks = 0;

  /** Hors des voies : trottoir ou terrain nu, au sec, sans rien de dur à moins de `clear` mètres. */
  function spot(px, pz, clear) {
    for (let n = 0; n < 40; n++) {
      const a = Math.random() * 6.283, d = 48 + Math.random() * 50, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      if (isWater(x, z) || !zone.free(x, z, clear)) continue;
      const r = roadAt(x, z);
      if (r && (isHw(r.line) || Math.abs((r.axis === 'v' ? x : z) - r.line * CELL) < ROAD_W / 2 - SIDEWALK)) continue;
      return { x, z };
    }
    return null;
  }
  function piece(g, kind, x, y, z) { g.pieces.push({ m: null, kind, x, y, z, vx: 0, vy: 0, vz: 0, spin: 0, age: -1 }); }
  /** Construit un groupe ; `kind` : 'cartons' | 'hay' | 'snow' | 'pins' | 'piggy'. */
  function add(kind, x, z) {
    const g = { kind, x, z, pieces: [], hits: 0, first: 0, clock: 0, done: false };
    if (kind === 'cartons' || kind === 'hay') {
      const k = kind === 'hay' ? 'hay' : 'carton', w = kind === 'hay' ? 1.35 : 1, h = kind === 'hay' ? 0.8 : 0.86;
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) piece(g, k, x + (i - (2 - row) / 2) * w, row * h, z);
    } else if (kind === 'snow') { piece(g, 'snowBody', x, 0, z); piece(g, 'snowHead', x, 1.1, z); }
    else if (kind === 'pins') { for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) piece(g, 'pin', x + (i - row / 2) * 0.95, 0, z + (row - 1.5) * 0.85); }
    else piece(g, 'piggy', x, 0, z);
    pile(g); groups.push(g); return g;
  }
  function spawn() {
    const p = S.player.pos(), here = biomeOf(Math.floor(p.x / CELL), Math.floor(p.z / CELL)).id, r = Math.random();
    const kind = r < 0.06 ? 'piggy' : r < 0.3 ? 'pins' : here === 'snow' ? 'snow' : here === 'country' ? 'hay' : 'cartons';
    const at = spot(p.x, p.z, kind === 'pins' ? 2.6 : 1.8);   // assez loin pour ne pas apparaître à l'écran
    if (at) add(kind, at.x, at.z);
  }
  function burst(g, q, v) {
    split(g); q.age = 0; const s = Math.hypot(v.vx, v.vz);
    q.vx = v.vx * (0.8 + Math.random() * 0.5) + (Math.random() - 0.5) * 5; q.vz = v.vz * (0.8 + Math.random() * 0.5) + (Math.random() - 0.5) * 5;
    q.vy = 3 + Math.random() * 3 + s * 0.12; q.spin = (Math.random() - 0.5) * 14;
    if (g.kind !== 'piggy') { v.vx *= 0.985; v.vz *= 0.985; }
  }
  function reward(g, v) {
    if (v !== S.player.vehicle) return;                                 // renversé par le trafic ou la police : ça vole, mais ça ne paie pas

    S.events.emit('arcade:prop', { type: g.kind === 'cartons' ? 'box' : g.kind, explosive: false });
    if (g.kind === 'piggy') {
      S.econ.earn(1500, { x: g.x, y: 2, z: g.z }, { noMul: true }); S.fx.debris(g.x, 1.6, g.z, [0xfad24c, 0xfff1b0], 40, 1.6);
      S.ctx.ui.toast('Tirelire cassée : +1 500 $ !', { kind: 'good', duration: 3000 }); grant('tirelire');
    } else {
      S.econ.earn(g.kind === 'pins' ? 120 : 40, { x: v.x, y: 1.5, z: v.z });
      if ((g.kind === 'cartons' || g.kind === 'hay') && ++stacks >= 8) grant('cartons');
    }
  }
  function hit(g, v) {
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), hl = v.m.l / 2 + 0.5, hw = v.m.w / 2 + 0.5;
    for (const q of g.pieces) {
      if (q.age >= 0) continue;
      const dx = q.x - v.x, dz = q.z - v.z;
      if (Math.abs(dx * fx + dz * fz) > hl || Math.abs(dx * fz - dz * fx) > hw) continue;
      for (const o of g.pieces) if (o.age < 0 && (o === q || (g.kind !== 'pins' && g.kind !== 'piggy'))) burst(g, o, v);   // une pile s'écroule d'un bloc
      if (!g.hits++) g.first = g.clock;
      S.fx.debris(q.x, q.y + 0.6, q.z, [0xf4f2e9, 0xb98a55], 5, 0.5);
      if (!g.done && g.kind !== 'pins') { g.done = true; reward(g, v); }
      // (un tas entamé par un autre véhicule est perdu : il s'écroule d'un bloc)
    }
    if (g.kind === 'pins' && !g.done && g.hits && g.pieces.every((q) => q.age >= 0)) {
      g.done = true; reward(g, v);
      if (v === S.player.vehicle && g.clock - g.first < 1.5) { S.ctx.ui.toast('STRIKE !', { kind: 'good', duration: 2500 }); S.econ.earn(500, { x: v.x, y: 2, z: v.z }, { noMul: true }); grant('strike'); }
    }
  }
  /** Une quille renversée fait tomber ses voisines, comme au bowling. */
  function chain(g) {
    for (const a of g.pieces) {
      if (a.age < 0 || a.age > 0.45) continue;
      for (const q of g.pieces) if (q.age < 0 && Math.hypot(q.x - a.x, q.z - a.z) < 0.75) { q.age = 0; q.vx = a.vx * 0.6; q.vz = a.vz * 0.6; q.vy = 2 + Math.random() * 2; q.spin = (Math.random() - 0.5) * 10; }
    }
  }
  function drop(i) { const g = groups[i]; if (g.idle) S.scene.remove(g.idle); for (const q of g.pieces) if (q.m) S.scene.remove(q.m); groups.splice(i, 1); }

  return {
    add, groups,
    update(dt) {
      if (S.mode !== 'play') return;
      const p = S.player.pos();
      spawnT -= dt;
      if (spawnT <= 0) { spawnT = 3.5; if (groups.length < MAX_GROUPS) spawn(); }
      for (let i = groups.length - 1; i >= 0; i--) {
        const g = groups[i]; g.clock += dt;
        if (Math.hypot(g.x - p.x, g.z - p.z) > 160) { drop(i); continue; }
        for (const o of S.vehicles) {                                   // tout véhicule au sol qui roule les bouscule
          if (o.destroyed || o.dead || o.fly || Math.abs(o.y) > 2 || Math.abs(g.x - o.x) > 14 || Math.abs(g.z - o.z) > 14) continue;
          if (Math.hypot(o.vx, o.vz) > 3) hit(g, o);
        }
        if (g.kind === 'pins' && g.hits) chain(g);
        for (let k = g.pieces.length - 1; k >= 0; k--) {
          const q = g.pieces[k]; if (q.age < 0) continue;
          q.age += dt; q.vy -= GRAVITY * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt;
          if (q.y < 0) { q.y = 0; q.vy = -q.vy * 0.35; q.vx *= 0.7; q.vz *= 0.7; q.spin *= 0.6; }
          q.m.position.set(q.x, q.y, q.z); q.m.rotation.x += q.spin * dt; q.m.rotation.z += q.spin * 0.6 * dt;
          if (q.age > LIFE - 0.5) q.m.scale.setScalar(Math.max(0.01, (LIFE - q.age) * 2));
          if (q.age > LIFE) { S.scene.remove(q.m); g.pieces.splice(k, 1); }
        }
        if (!g.pieces.length) groups.splice(i, 1);
      }
    },
    clear() { while (groups.length) drop(0); spawnT = 4; stacks = 0; },
  };
}
