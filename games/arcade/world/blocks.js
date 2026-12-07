// Contenu des blocs entre les routes, par biome : couronne de maisons GLB tournées vers la rue, parcs, stations-service, fermes, désert, neige.
import { TILE } from './layout.js';
import { HOUSE } from './assets.js';

const Q = Math.PI / 2;
const FRONT = { N: Math.PI, S: 0, W: -Q, E: Q };            // les maisons Kenney regardent +Z : on les tourne vers la rue

/** Couronne de maisons autour du bloc, façade vers la rue ; renvoie le nombre posé. */
function ring(G, o) {
  const { ix0, iz0, ix1, iz1 } = G, gap = o.gap ?? 2, keys = o.keys || HOUSE;
  const draw = () => { const key = G.pick(keys), inf = G.asset(key); if (!inf) return null; const sc = G.range(o.sc[0], o.sc[1]) * TILE; return { key, inf, sc, w: inf.w * sc, d: inf.d * sc }; };
  let dN = 0, dS = 0, n = 0;
  for (const side of ['N', 'S']) {
    let x = ix0 + gap / 2;
    for (let i = 0; i < 6; i++) {
      const h = draw(); if (!h || x + h.w > ix1 - gap / 2 + 0.01) break;
      if (!G.chance(o.skip || 0)) { G.solidModel(h.key, x + h.w / 2, side === 'N' ? iz0 + h.d / 2 : iz1 - h.d / 2, FRONT[side], h.sc); if (side === 'N') dN = Math.max(dN, h.d); else dS = Math.max(dS, h.d); n++; }
      x += h.w + gap;
    }
  }
  for (const side of ['W', 'E']) {
    let z = iz0 + dN + gap;
    for (let i = 0; i < 4; i++) {
      const h = draw(); if (!h || z + h.w > iz1 - dS - gap + 0.01) break;
      if (!G.chance(o.skip || 0)) { G.solidModel(h.key, side === 'W' ? ix0 + h.d / 2 : ix1 - h.d / 2, z + h.w / 2, FRONT[side], h.sc); n++; }
      z += h.w + gap;
    }
  }
  return n;
}

// Lisière : près d'un bord, quelques éléments caractéristiques du biome voisin (pins vers la neige, cactus vers le désert…) → transition douce.
const FRINGE = { country: ['tree', 'bush'], suburb: ['tree', 'bush'], desert: ['cactus', 'rock'], snow: ['pine', 'pine', 'rock'], city: [], port: [] };
function fringe(G, id) {
  const { x0, z0, x1, z1 } = G, cx = G.cx, cz = G.cz, R = G.rnd;
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const nb = G.neighbor(cx + dx, cz + dz); if (!nb || nb === id || !(FRINGE[nb] || []).length) continue;
    for (let i = 0; i < 6; i++) {
      const t = R(), d = 4 + R() * 16;                                  // distance au bord commun
      const x = dx ? (dx < 0 ? x0 + d : x1 - d) : x0 + 8 + t * (x1 - x0 - 16), z = dz ? (dz < 0 ? z0 + d : z1 - d) : z0 + 8 + t * (z1 - z0 - 16);
      if (R() < d / 22) continue;                                        // de plus en plus rare en s'éloignant du bord
      if (G.free(x, z, 2)) G.prop(FRINGE[nb][(R() * FRINGE[nb].length) | 0], x, z, R() * 6.28, 0.9 + R() * 0.3);
    }
  }
}

const FLOWERS = ['nature/flower_redA', 'nature/flower_yellowA', 'nature/flower_purpleA'], TUFTS = ['nature/grass_large', 'nature/grass_large', 'nature/flower_yellowA'];
export function buildBlock(G, id) {
  buildBlock0(G, id); if (id !== 'city') fringe(G, id);
  // détails de sol : fleurs et touffes (prés, parcs, jardins), souches et champignons en lisière
  if (id === 'country') { G.deco(FLOWERS, 14, 3.2); G.deco(TUFTS, 22, 3.2); G.deco(['nature/stump_round', 'nature/log', 'nature/mushroom_redGroup'], 2, 3.2); }
  else if (id === 'suburb') { G.deco(FLOWERS, 10, 3.2); G.deco(TUFTS, 10, 3.2); }
  else if (id === 'city') G.deco(FLOWERS, 3, 3.2);
  else if (id === 'snow') G.deco(['nature/stump_round', 'nature/log'], 2, 3.2);
  else if (id === 'desert') G.deco(['nature/stump_round'], 1, 3.0);
}
function buildBlock0(G, id) {
  const { ix0, iz0, ix1, iz1, vb } = G, mx = (ix0 + ix1) / 2, mz = (iz0 + iz1) / 2;
  if (id === 'city') {
    const r = G.rnd();
    if (r < 0.14) {                                                 // parc
      G.quad(mx, mz, G.S, G.S, 0.06, 0x72b95c); G.quad(mx + 8, mz - 6, 14, 10, 0.1, 0x47d6fd); G.use(mx + 8, mz - 6, 14, 10);
      G.scatter('tree', 12, 2); G.scatter('bush', 5, 2); G.scatter('bench', 4, 2); G.scatter('bin', 2, 2);
    } else if (r < 0.28) {                                          // station-service (codée en aplats : pas de modèle dans le kit)
      vb.top(mx, mz, G.S, G.S, 0.06, 0x5b5f66);
      const cw = 16, cd = 9, cz = mz + 4;
      for (const a of [-1, 1]) for (const b of [-1, 1]) G.solid(mx + a * (cw / 2 - 0.5), cz + b * (cd / 2 - 0.5), 0.5, 0.5, 4.6, 0xe8e4d8, { free: true });
      vb.box(mx, 4.6, cz, cw + 1, 0.5, cd + 1, 0xe26858); vb.box(mx, 5.1, cz, cw + 1.2, 0.2, cd + 1.2, 0xf4f2e9); G.use(mx, cz, cw, cd);
      for (const a of [-1, 1]) { G.prop('pump', mx + a * 3.5, cz - 1.2, 0); G.prop('pump', mx + a * 3.5, cz + 1.2, Math.PI); }
      G.solid(mx, iz0 + 5, 18, 7, 3.6, 0xf4f2e9); vb.box(mx, 3.6, iz0 + 5, 19, 0.4, 8, 0xe26858);
      G.prop('barrel', ix1 - 3, iz1 - 3); G.prop('barrel', ix1 - 4.2, iz1 - 3.2); G.scatter('cone', 4, 2);
    } else {
      ring(G, { sc: [1.1, 1.45], gap: 2.5, skip: 0.06 });           // maisons hautes et serrées
      if (G.chance(0.4)) { G.ramp(mx - 6, mz, 0, 7, 10, 3.1); G.ramp(mx + 8, mz + 2, 2, 7, 10, 3.1); }
      G.quad(mx, mz, G.S - 30, G.S - 30, 0.06, 0xcfc8b6);
      G.scatter('tree', 3, 2); G.scatter('bin', 2, 2); G.scatter('cone', 3, 2);
    }
    return;
  }
  if (id === 'suburb') {
    ring(G, { sc: [0.85, 1.05], gap: 3.5, skip: 0.12 });
    G.quad(mx, mz, G.S - 24, G.S - 24, 0.06, 0x7fcb68);
    G.scatter('tree', 7, 2); G.scatter('bush', 4, 2); G.scatter('mailbox', 2, 2);
    if (G.chance(0.4)) { vb.top(mx, mz, 8, 5, 0.1, 0x47d6fd); G.use(mx, mz, 8, 5); }
    if (G.chance(0.35)) G.ramp(mx, mz - 8, G.chance(0.5) ? 0 : 1, 6, 9, 2.0);
    return;
  }
  if (id === 'country') {
    if (G.chance(0.6)) for (let i = 0; i < 4; i++) vb.top(mx, iz0 + 6 + i * 12, G.S, 6, 0.08, i & 1 ? 0xe0b94a : 0x8ccf5a);
    const n = G.chance(0.5) ? 1 + (G.chance(0.3) ? 1 : 0) : 0;
    for (let i = 0; i < n; i++) { const inf = G.asset(G.pick(HOUSE)); if (inf) { const sc = G.range(0.9, 1.1) * TILE, side = G.pick(['N', 'S']); G.solidModel(inf.id, G.range(ix0 + 12, ix1 - 12), side === 'N' ? iz0 + inf.d * sc / 2 : iz1 - inf.d * sc / 2, FRONT[side], sc); } }
    for (let i = 0; i < 4; i++) G.prop('hay', G.range(ix0 + 4, ix1 - 4), G.range(iz0 + 18, iz1 - 6));
    for (let i = 0; i < 3; i++) G.data.animals.push({ x: G.range(ix0 + 4, ix1 - 4), z: G.range(mz, iz1 - 4), kind: i % 3 ? 'sheep' : 'cow' });
    G.scatter('tree', 9, 2); G.scatter('bush', 4, 2); G.scatter('rock', 2, 2); G.scatter('fence', 3, 2);
    if (G.chance(0.4)) G.ramp(G.range(ix0 + 8, ix1 - 8), G.range(iz0 + 8, iz1 - 8), (G.rnd() * 4) | 0, 6, 9, 2.0);
    return;
  }
  if (id === 'desert') {
    const r = G.rnd();
    if (r < 0.28) for (let i = 0; i < 3; i++) G.ramp(ix0 + 8 + i * 15, mz + (i - 1) * 6, 1, 8, 12, 2.6, 0xd4a96a);        // dunes-tremplins
    else if (r < 0.42) {                                                                                                  // piste d'atterrissage
      vb.top(mx, mz, G.S, 12, 0.07, 0x4a4f55); for (let x = ix0 + 2; x < ix1 - 4; x += 6) vb.top(x + 1.5, mz, 3, 0.4, 0.11, 0xf4f2e9); G.use(mx, mz, G.S, 12);
      G.prop('barrel', ix1 - 4, iz0 + 5); G.prop('barrel', ix1 - 5.2, iz0 + 5.4);
    } else if (r < 0.54) { vb.top(mx, mz, 16, 12, 0.1, 0x47d6fd); G.use(mx, mz, 16, 12); for (let i = 0; i < 6; i++) G.prop('palm', mx + Math.cos(i * 1.05) * 10, mz + Math.sin(i * 1.05) * 8); }
    else if (r < 0.66) { G.solid(mx, mz, 2, 2, 14, 0x23242a); vb.box(mx, 14, mz, 5, 0.6, 1, 0x23242a); for (let i = 0; i < 5; i++) G.prop('barrel', mx + G.range(-8, 8), mz + G.range(6, 14)); }
    else if (r < 0.78) { const inf = G.asset(G.pick(HOUSE)); if (inf) G.solidModel(inf.id, mx, mz, FRONT.S, 0.9 * TILE); }
    G.scatter('cactus', 8, 2); G.scatter('rock', 3, 2); G.scatter('boulder', 1, 4);
    return;
  }
  // neige
  if (G.chance(0.45)) { const inf = G.asset(G.pick(HOUSE)); if (inf) G.solidModel(inf.id, mx, mz, FRONT[G.pick(['N', 'S', 'E', 'W'])], 0.85 * TILE); G.prop('snowman', mx + 10, mz + 6); }
  if (G.chance(0.18)) { vb.top(mx + 6, mz + 8, 22, 14, 0.09, 0xcfe9f4); G.use(mx + 6, mz + 8, 22, 14); }
  G.scatter('pine', 14, 2); G.scatter('rock', 3, 2); G.scatter('snowman', 1, 3);
  if (G.chance(0.4)) G.ramp(G.range(ix0 + 8, ix1 - 8), G.range(iz0 + 8, iz1 - 8), (G.rnd() * 4) | 0, 7, 10, 2.4, 0xcfe9f4);
}
