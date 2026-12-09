// Génération d'UNE cellule (64 × 64 m) : géométrie en blocs (VB), obstacles, décor, rampes. Pur et déterministe.
import { VB } from '../gfx/voxel.js';
import { hash2, rng } from './noise.js';
import { CELL, ROAD_W, HW_W, SIDEWALK, biomeOf, hasV, hasH, isHw, GROUND, ROAD_COL } from './layout.js';
import { buildBlock } from './blocks.js';
import { PROPS } from './props.js';
import { buildPort } from './port.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const WALL = [0xf4f2e9, 0xe8d9b5, 0xd8c3a5, 0xcfd8dc, 0xe6b8a2, 0xb9d3c2, 0xa9c4e0, 0xe4cf7e, 0xd9d0c4];
const GLASSC = 0x6e8aa0, SAND = 0xe3d3a0;

export function genCell(cx, cz, opts = {}) {
  const biome = biomeOf(cx, cz), id = biome.id;
  const x0 = cx * CELL, z0 = cz * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
  const rnd = rng(hash2(cx, cz, 777) * 4294967296);
  const vb = new VB();
  const inset = ROAD_W / 2 + SIDEWALK;
  const data = { cx, cz, x0, z0, x1, z1, biome, boxes: [], props: [], ramps: [], animals: [], eggSpot: null, vb, roads: [], rails: [] };
  const used = [];
  const G = {
    cx, cz, x0, z0, x1, z1, ix0: x0 + inset, iz0: z0 + inset, ix1: x1 - inset, iz1: z1 - inset, S: CELL - 2 * inset, vb, biome, rnd, data, WALL, GLASSC,
    pick: (a) => a[(rnd() * a.length) | 0],
    chance: (p) => rnd() < p,
    range: (a, b) => a + rnd() * (b - a),
    quad: (x, z, w, d, y, col) => vb.top(x, z, w, d, y, col),
    use(x, z, w, d) { used.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); },
    free(x, z, r) { for (const u of used) if (x + r > u[0] && x - r < u[2] && z + r > u[1] && z - r < u[3]) return false; return true; },
    /** Bâtiment plein (collision) : boîte simple. */
    solid(x, z, w, d, h, col, o) {
      vb.box(x, 0, z, w, h, d, col);
      data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h });
      if (!o || !o.free) G.use(x, z, w, d);
    },
    /** Immeuble : étages alternés mur / bandeau de fenêtres, retrait, toit à rebord blanc, antennes. */
    tower(x, z, w, d, h, col) {
      const floors = Math.max(1, Math.round(h / 3.2)), fh = h / floors;
      for (let f = 0; f < floors; f++) {
        const t = f === floors - 1 && h > 12 ? 0.9 : 1, ww = w * t, dd = d * t;
        vb.box(x, f * fh, z, ww, fh, dd, col);
        if (f > 0 || h > 5) vb.box(x, f * fh + fh * 0.4, z, ww + 0.1, fh * 0.45, dd + 0.1, GLASSC);
      }
      vb.box(x, h, z, w * 0.9 + 0.5, 0.35, d * 0.9 + 0.5, 0xffffff);                    // rebord de toit
      const rw = w * 0.9, rd = d * 0.9;
      if (G.chance(0.7)) vb.box(x + G.range(-rw / 4, rw / 4), h + 0.35, z + G.range(-rd / 4, rd / 4), 1.6, 1.0, 1.6, 0x9aa5a0);
      if (G.chance(0.45)) vb.box(x + G.range(-rw / 3, rw / 3), h + 0.35, z + G.range(-rd / 3, rd / 3), 1.0, 2.4, 1.0, 0xf08a2b);
      if (h > 22 && G.chance(0.6)) vb.box(x, h + 0.35, z, 0.2, 5, 0.2, 0xe24b4b);
      data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h + 0.35 });
      G.use(x, z, w, d);
    },
    prop(type, x, z, yaw = 0, scale = 1) { if (PROPS[type]) data.props.push({ type, key: 'vb:' + type, x, z, yaw, scale, sc: scale }); },
    scatter(type, n, margin = 1.5) {
      for (let i = 0; i < n; i++) {
        const x = G.range(G.ix0 + margin, G.ix1 - margin), z = G.range(G.iz0 + margin, G.iz1 - margin);
        if (G.free(x, z, 1.5)) G.prop(type, x, z, rnd() * 6.28, 0.9 + rnd() * 0.3);
      }
    },
    /** Rampe : (x, z) centre ; dir 0–3 = direction de montée (N, E, S, O). */
    ramp(x, z, dir, w, len, h, col = 0xfad24c) {
      const [dx, dz] = DIRS[dir];
      vb.wedge(x, 0, z, w, h, len, col, { yaw: Math.atan2(dx, dz) });
      for (const s of [-1, 1]) vb.box(x - dz * s * (w / 2 + 0.1), 0, z + dx * s * (w / 2 + 0.1), Math.abs(dz) ? 0.2 : len, h * 0.9 + 0.1, Math.abs(dz) ? len : 0.2, 0xe24b4b);
      data.ramps.push({ x, z, dx, dz, w, len, h });
      G.use(x, z, Math.abs(dx) ? len : w, Math.abs(dx) ? w : len);
    },
    neighbor: (i, j) => biomeOf(i, j).id,
    /** Petites fleurs en blocs (aucun obstacle). */
    deco(n) {
      const FL = [0xe24b4b, 0xfad24c, 0xc77ff0, 0xf4f2e9];
      for (let i = 0; i < n; i++) { const x = G.range(G.ix0 + 2, G.ix1 - 2), z = G.range(G.iz0 + 2, G.iz1 - 2); if (!G.free(x, z, 1.2)) continue; vb.box(x, 0, z, 0.16, 0.45, 0.16, 0x3f8a4a); vb.box(x, 0.45, z, 0.5, 0.32, 0.5, FL[(rnd() * 4) | 0]); }
    },
    wall(x, z, w, d, h, col) { vb.box(x, 0, z, w, h, d, col); data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h }); },
  };

  // ---- sol : 8 × 8 carrés de 8 m, couleur MÉLANGÉE avec les biomes voisins (dégradé lisse près des bords, plage près de la mer) ----
  const sea = id === 'sea', gy = sea ? -0.35 : 0;
  const NB = {};
  const colOf = (i, j, from) => { const k = i * 7919 + j; if (NB[k] !== undefined) return NB[k]; const b = biomeOf(i, j).id; return (NB[k] = b === 'sea' && !sea ? SAND : b === 'sea' ? GROUND.sea : (from === 'sea' ? SAND : GROUND[b])); };
  const lerpC = (a, b, t) => { const f = (n) => Math.round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
  const sm = (t) => t * t * (3 - 2 * t), edge = (u) => 0.5 * sm(Math.max(0, Math.min(1, (Math.abs(u) - 0.1) / 0.4)));
  const N = 8, q = CELL / N;
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const u = (a + 0.5) / N - 0.5, v = (b + 0.5) / N - 0.5, su = u < 0 ? -1 : 1, sv = v < 0 ? -1 : 1, wu = edge(u);
    const c0 = colOf(cx, cz, null), cu = colOf(cx + su, cz, id), cv = colOf(cx, cz + sv, id), cd = colOf(cx + su, cz + sv, id);
    const col = lerpC(lerpC(c0, cu, wu), lerpC(cv, cd, wu), edge(v)), k = (a + b + cx + cz) & 1, f = k ? 1 : 0.972, c = (n) => Math.round(((col >> n) & 255) * f);
    vb.top(x0 + (a + 0.5) * q, z0 + (b + 0.5) * q, q + 0.02, q + 0.02, gy, (c(16) << 16) | (c(8) << 8) | c(0));
  }
  drawRoads(G, sea);
  if (opts.egg) { data.eggSpot = { def: opts.egg, x: x0 + CELL / 2, z: z0 + CELL / 2 }; opts.egg.build(G, x0 + CELL / 2, z0 + CELL / 2); if (!sea) G.scatter(id === 'snow' ? 'pine' : id === 'desert' ? 'cactus' : 'tree', 4); }
  else if (id === 'port') buildPort(G);
  else if (id !== 'sea') buildBlock(G, id);
  return data;
}


/** Tremplin posé SUR la route (accessible) : au milieu d'un tronçon, dans l'axe de la route. */
const RAMP_P = { city: 0.1, suburb: 0.12, country: 0.22, desert: 0.3, snow: 0.2, port: 0.12 };
function roadRamp(G, vertical, hwy) {
  if (hwy || !G.chance(RAMP_P[G.biome.id] || 0)) return;
  const up = G.chance(0.5);
  if (vertical) G.ramp(G.x0, G.z0 + CELL / 2, up ? 0 : 2, 6, 9, 3.4);
  else G.ramp(G.x0 + CELL / 2, G.z0, up ? 1 : 3, 6, 9, 3.4);
}

function drawRoads(G, sea) {
  const { cx, cz, x0, z0, x1, z1, vb, data } = G, y = 0.05;
  const segV = hasV(cx, cz), segH = hasH(cx, cz);
  const city = G.biome.id === 'city' || G.biome.id === 'suburb' || G.biome.id === 'port';
  const road = (x, z, w, d, hw) => {
    if (sea) { vb.box(x, -0.3, z, w, 0.35, d, 0x6d6a6a); } else vb.top(x, z, w, d, y, hw ? 0x6e6159 : ROAD_COL);
  };
  const rails = (x, z, w, d) => { vb.box(x, 0, z, w, 0.9, d, 0xe8e4d8); data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: 0.9 }); };
  if (segV) {
    const hwy = isHw(cx), w = hwy ? HW_W : ROAD_W, X = x0;
    road(X, (z0 + z1) / 2, w, CELL, hwy);
    data.roads.push({ axis: 'v', line: cx, z0, z1 });
    if (!sea) roadRamp(G, true, hwy);
    markV(G, X, z0, z1, hwy, y, hasH(cx - 1, cz) || hasH(cx, cz), hasH(cx - 1, cz + 1) || hasH(cx, cz + 1), city);
    if (sea) { rails(X - w / 2 + 0.15, (z0 + z1) / 2, 0.3, CELL); rails(X + w / 2 - 0.15, (z0 + z1) / 2, 0.3, CELL); }
  }
  if (segH) {
    const hwy = isHw(cz), d = hwy ? HW_W : ROAD_W, Z = z0;
    road((x0 + x1) / 2, Z, CELL, d, hwy);
    data.roads.push({ axis: 'h', line: cz, x0, x1 });
    if (!sea) roadRamp(G, false, hwy);
    markH(G, Z, x0, x1, hwy, y, hasV(cx, cz - 1) || hasV(cx, cz), hasV(cx + 1, cz - 1) || hasV(cx + 1, cz), city);
    if (sea) { rails((x0 + x1) / 2, Z - d / 2 + 0.15, CELL, 0.3); rails((x0 + x1) / 2, Z + d / 2 - 0.15, CELL, 0.3); }
  }
  // trottoirs (bordure du bloc) en ville / banlieue / port
  if (city && G.biome.id !== 'sea') {
    const sw = SIDEWALK, inner = ROAD_W / 2;
    const sc = G.biome.id === 'port' ? 0xb7bcbc : 0xe6dcc2;
    if (hasV(cx, cz)) vb.box(x0 + inner + sw / 2, 0, (z0 + z1) / 2, sw, 0.14, CELL - 2 * inner, sc);
    if (hasV(cx + 1, cz)) vb.box(x1 - inner - sw / 2, 0, (z0 + z1) / 2, sw, 0.14, CELL - 2 * inner, sc);
    if (hasH(cx, cz)) vb.box((x0 + x1) / 2, 0, z0 + inner + sw / 2, CELL - 2 * inner, 0.14, sw, sc);
    if (hasH(cx, cz + 1)) vb.box((x0 + x1) / 2, 0, z1 - inner - sw / 2, CELL - 2 * inner, 0.14, sw, sc);
  }
}

// marquages le long d'une route verticale (x fixe) / horizontale (z fixe), sans entrer dans les croisements
function markV(G, X, z0, z1, hwy, y, endA, endB, city) {
  const { vb } = G, hw = (hwy ? HW_W : ROAD_W) / 2, m = y + 0.04, a = z0 + hw + 3, b = z1 - hw - 3;
  if (hwy) {
    vb.top(X - 0.3, (z0 + z1) / 2, 0.18, CELL, m, 0xfad24c); vb.top(X + 0.3, (z0 + z1) / 2, 0.18, CELL, m, 0xfad24c);
    for (const s of [-1, 1]) { vb.top(X + s * (hw - 0.6), (z0 + z1) / 2, 0.22, CELL, m, 0xf4f2e9); for (let z = a; z < b; z += 7) vb.top(X + s * hw / 2, z + 1.5, 0.2, 3, m, 0xf4f2e9); }
  } else for (let z = a; z < b; z += 6) vb.top(X, z + 1.5, 0.22, 3, m, 0xf4f2e9);
  if (city && !hwy) { if (endA) zebraV(vb, X, z0 + hw + 2.2, hw, m); if (endB) zebraV(vb, X, z1 - hw - 2.2, hw, m); }
}
function markH(G, Z, x0, x1, hwy, y, endA, endB, city) {
  const { vb } = G, hw = (hwy ? HW_W : ROAD_W) / 2, m = y + 0.04, a = x0 + hw + 3, b = x1 - hw - 3;
  if (hwy) {
    vb.top((x0 + x1) / 2, Z - 0.3, CELL, 0.18, m, 0xfad24c); vb.top((x0 + x1) / 2, Z + 0.3, CELL, 0.18, m, 0xfad24c);
    for (const s of [-1, 1]) { vb.top((x0 + x1) / 2, Z + s * (hw - 0.6), CELL, 0.22, m, 0xf4f2e9); for (let x = a; x < b; x += 7) vb.top(x + 1.5, Z + s * hw / 2, 3, 0.2, m, 0xf4f2e9); }
  } else for (let x = a; x < b; x += 6) vb.top(x + 1.5, Z, 3, 0.22, m, 0xf4f2e9);
  if (city && !hwy) { if (endA) zebraH(vb, x0 + hw + 2.2, Z, hw, m); if (endB) zebraH(vb, x1 - hw - 2.2, Z, hw, m); }
}
const zebraV = (vb, X, z, hw, m) => { for (let i = -3; i <= 3; i++) vb.top(X + i * 1.55, z, 0.8, 2.2, m, 0xf4f2e9); };
const zebraH = (vb, x, Z, hw, m) => { for (let i = -3; i <= 3; i++) vb.top(x, Z + i * 1.55, 2.2, 0.8, m, 0xf4f2e9); };
