// Génération d'UNE cellule (64 × 64 m = 6 × 6 tuiles de route) : sol en aplats (VB), modèles GLB à instancier (routes, maisons, décor),
// obstacles, rampes. Pur et déterministe (mêmes coordonnées → même cellule).
import { VB } from '../gfx/voxel.js';
import { hash2, rng } from './noise.js';
import { CELL, TILE, biomeOf, hasV, hasH, isHw, GROUND, ROAD_COL } from './layout.js';
import { PROPS } from './props.js';
import { buildBlock } from './blocks.js';
import { buildPort } from './port.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];      // N, E, S, O (dx, dz)
const SAND = 0xe3d3a0;
const ROAD_Y = 0;                                               // l'asphalte des tuiles est à y = 0 ; le sol en aplats est juste dessous

// bras des tuiles de base (0 = N, 1 = E, 2 = S, 3 = O) ; une rotation de k quarts de tour fait passer le bras d à (d − k) mod 4
const BASE = { straight: [1, 3], bend: [3, 2], T: [3, 1, 2], end: [1] };
function tileFor(arms, barrier) {
  const set = arms.map((a, d) => (a ? d : -1)).filter((d) => d >= 0), n = set.length;
  if (n === 0) return null;
  const same = (b, k) => b.length === set.length && b.every((d) => set.includes((d - k + 4) % 4));
  let kind = n === 4 ? 'crossroad' : n === 3 ? 'intersection' : n === 1 ? 'end' : set[0] % 2 === set[1] % 2 ? 'straight' : 'bend';
  const base = kind === 'crossroad' ? [0, 1, 2, 3] : BASE[kind === 'intersection' ? 'T' : kind];
  let k = 0; while (k < 4 && !same(base, k)) k++;
  return { key: 'roads/road-' + kind + (barrier ? (kind === 'straight' ? '-barrier' : '-barrier') : ''), yaw: k * Math.PI / 2 };
}

export function genCell(cx, cz, opts = {}) {
  const assets = opts.assets, biome = biomeOf(cx, cz), id = biome.id;
  const x0 = cx * CELL, z0 = cz * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
  const rnd = rng(hash2(cx, cz, 777) * 4294967296);
  const vb = new VB();
  const half = TILE / 2, inset = half + 1.2;                       // le bloc commence après la route
  const data = { cx, cz, x0, z0, x1, z1, biome, boxes: [], props: [], inst: [], ramps: [], animals: [], eggSpot: null, vb, roads: [] };
  const used = [];
  const G = {
    cx, cz, x0, z0, x1, z1, ix0: x0 + inset, iz0: z0 + inset, ix1: x1 - inset, iz1: z1 - inset, S: CELL - 2 * inset, vb, biome, rnd, data, assets,
    pick: (a) => a[(rnd() * a.length) | 0],
    chance: (p) => rnd() < p,
    range: (a, b) => a + rnd() * (b - a),
    asset: (key) => (assets ? assets.get(key) : null),
    neighbor: (i, j) => biomeOf(i, j).id,
    quad: (x, z, w, d, y, col) => vb.top(x, z, w, d, y, col),
    use(x, z, w, d) { used.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); },
    free(x, z, r) { for (const u of used) if (x + r > u[0] && x - r < u[2] && z + r > u[1] && z - r < u[3]) return false; return true; },
    /** Petits détails sans obstacle ni destruction (fleurs, herbes, souches) : n éléments au hasard dans le bloc. */
    deco(models, n, sc, margin = 2) {
      for (let i = 0; i < n; i++) {
        const x = G.range(G.ix0 + margin, G.ix1 - margin), z = G.range(G.iz0 + margin, G.iz1 - margin);
        if (G.free(x, z, 1.2)) G.model(models[(rnd() * models.length) | 0], x, z, rnd() * 6.28, sc * (0.8 + rnd() * 0.5));
      }
    },
    /** Instance d'un modèle GLB (sans obstacle). sc = échelle uniforme. */
    model(key, x, z, yaw = 0, sc = 1, y = 0) { if (assets && assets.has(key)) data.inst.push({ key, x, y, z, yaw, sc }); },
    /** Bâtiment GLB avec obstacle rectangulaire (yaw en quarts de tour). */
    solidModel(key, x, z, yaw, sc, o) {
      const inf = assets && assets.get(key); if (!inf) return null;
      const swap = Math.abs(Math.sin(yaw)) > 0.5, w = (swap ? inf.d : inf.w) * sc, d = (swap ? inf.w : inf.d) * sc, h = inf.h * sc;
      data.inst.push({ key, x, y: 0, z, yaw, sc });
      data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h, roof: false });
      if (!o || !o.free) used.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
      return { w, d, h };
    },
    /** Bloc en couleurs unies avec obstacle (plateformes d'easter eggs, port, station-service). */
    solid(x, z, w, d, h, col, o) {
      vb.box(x, 0, z, w, h, d, col);
      data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h, roof: true });
      if (!o || !o.free) G.use(x, z, w, d);
    },
    wall(x, z, w, d, h, col) { vb.box(x, 0, z, w, h, d, col); data.boxes.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top: h, roof: true }); },
    /** Décor destructible : un modèle GLB (ou une silhouette en code) choisi au hasard dans la définition du type. */
    prop(type, x, z, yaw = 0, scale = 1) {
      const def = PROPS[type]; if (!def) return;
      const key = def.models ? def.models[(rnd() * def.models.length) | 0] : 'vb:' + type;
      if (def.models && !(assets && assets.has(key))) return;
      data.props.push({ type, key, x, z, yaw, scale, sc: (def.sc || 1) * scale });
    },
    scatter(type, n, margin = 1.5) {
      for (let i = 0; i < n; i++) {
        const x = G.range(G.ix0 + margin, G.ix1 - margin), z = G.range(G.iz0 + margin, G.iz1 - margin);
        if (G.free(x, z, 1.8)) G.prop(type, x, z, rnd() * 6.28, 0.9 + rnd() * 0.3);
      }
    },
    /** Rampe : (x, z) centre ; dir 0–3 = direction de montée (N, E, S, O). */
    ramp(x, z, dir, w, len, h, col = 0xfad24c) {
      const [dx, dz] = DIRS[dir];
      vb.wedge(x, 0, z, w, h, len, col, { yaw: Math.atan2(dx, dz) });
      for (const s of [-1, 1]) vb.box(x - dz * s * (w / 2 + 0.1), 0, z + dx * s * (w / 2 + 0.1), Math.abs(dz) ? 0.2 : len, h * 0.9 + 0.1, Math.abs(dz) ? len : 0.2, 0xe26858);
      data.ramps.push({ x, z, dx, dz, w, len, h });
      G.use(x, z, Math.abs(dx) ? len : w, Math.abs(dx) ? w : len);
    },
  };

  // ---- sol : 8 × 8 carrés de 8 m, couleur MÉLANGÉE avec les biomes voisins (dégradé lisse près des bords, plage près de la mer) ----
  const sea = id === 'sea', gy = sea ? -0.35 : -0.06;
  const NB = {};                                                      // couleurs des cellules voisines (mémorisées)
  const colOf = (i, j, from) => { const k = i * 7919 + j; if (NB[k] !== undefined) return NB[k]; const b = biomeOf(i, j).id; return (NB[k] = b === 'sea' && !sea ? SAND : b === 'sea' ? GROUND.sea : (from === 'sea' ? SAND : GROUND[b])); };
  const lerpC = (a, b, t) => { const f = (n) => Math.round(((a >> n) & 255) * (1 - t) + ((b >> n) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
  const sm = (t) => t * t * (3 - 2 * t), edge = (u) => 0.5 * sm(Math.max(0, Math.min(1, (Math.abs(u) - 0.1) / 0.4)));
  const N = 8, q = CELL / N;
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    const u = (a + 0.5) / N - 0.5, v = (b + 0.5) / N - 0.5, su = u < 0 ? -1 : 1, sv = v < 0 ? -1 : 1, wu = edge(u), wv = edge(v);
    const c0 = colOf(cx, cz, null), cu = colOf(cx + su, cz, id), cv = colOf(cx, cz + sv, id), cd = colOf(cx + su, cz + sv, id);
    const top = lerpC(c0, cu, wu), bot = lerpC(cv, cd, wu), col = lerpC(top, bot, wv), k = (a + b + cx + cz) & 1, f = k ? 1 : 0.972, c = (n) => Math.round(((col >> n) & 255) * f);
    vb.top(x0 + (a + 0.5) * q, z0 + (b + 0.5) * q, q + 0.02, q + 0.02, gy, (c(16) << 16) | (c(8) << 8) | c(0));
  }
  drawRoads(G, assets);
  if (opts.egg) { data.eggSpot = { def: opts.egg, x: x0 + CELL / 2, z: z0 + CELL / 2 }; opts.egg.build(G, x0 + CELL / 2, z0 + CELL / 2); if (!sea) G.scatter(id === 'snow' ? 'pine' : id === 'desert' ? 'cactus' : 'tree', 4); }
  else if (id === 'port') buildPort(G);
  else if (id !== 'sea') buildBlock(G, id);
  return data;
}

/** Routes : le nœud (coin de la cellule) choisit sa tuile d'après ses bras ; 5 tuiles droites par tronçon ; lampadaires et plots. */
/** Tremplin posé SUR la route (accessible, comme dans le jeu d'origine) : au milieu d'un tronçon, dans l'axe de la route. */
const RAMP_P = { city: 0.1, suburb: 0.12, country: 0.22, desert: 0.3, snow: 0.2, port: 0.12 };
function roadRamp(G, vertical, hw) {
  if (hw || !G.chance(RAMP_P[G.biome.id] || 0)) return;
  const { x0, z0 } = G, up = G.chance(0.5);
  if (vertical) G.ramp(x0, z0 + 3.5 * TILE, up ? 0 : 2, 5.2, TILE * 0.85, 3.4);
  else G.ramp(x0 + 3.5 * TILE, z0, up ? 1 : 3, 5.2, TILE * 0.85, 3.4);
}

function drawRoads(G, assets) {
  const { cx, cz, x0, z0, data, vb } = G, segV = hasV(cx, cz), segH = hasH(cx, cz);
  const arms = [hasV(cx, cz - 1), hasH(cx, cz), segV, hasH(cx - 1, cz)];     // N E S O au nœud (x0, z0)
  const have = !!(assets && assets.has('roads/road-straight'));
  const place = (key, x, z, yaw) => { if (have) data.inst.push({ key, x, y: ROAD_Y, z, yaw, sc: TILE }); };
  const flat = (x, z, w, d) => { if (!have) vb.top(x, z, w, d, 0.05, ROAD_COL); };       // secours : routes plates si les modèles manquent
  const nodeBarrier = (arms[0] || arms[2] ? isHw(cx) : true) && (arms[1] || arms[3] ? isHw(cz) : true);
  const t = tileFor(arms, nodeBarrier);
  if (t) {
    place(t.key, x0, z0, t.yaw); flat(x0, z0, TILE, TILE);
    const n = arms.filter(Boolean).length;
    if (n >= 3 && !nodeBarrier) {                                                   // carrefour : deux feux tricolores en diagonale et un panneau
      const o = TILE * 0.47;
      G.model('roads/traffic-light', x0 + o, z0 + o, Math.PI * 0.75, TILE * 0.9); G.model('roads/traffic-light', x0 - o, z0 - o, -Math.PI * 0.25, TILE * 0.9);
      if (G.chance(0.6)) G.model('roads/road-sign-stop', x0 - o, z0 + o, Math.PI * 0.25, TILE * 0.8);
    } else if (n === 1) G.model('roads/road-sign-street', x0 + TILE * 0.45, z0 + TILE * 0.45, 0, TILE * 0.8);
  }
  if (segV) {
    data.roads.push({ axis: 'v', line: cx, z0, z1: z0 + CELL });
    for (let k = 1; k < 6; k++) place('roads/road-straight' + (isHw(cx) ? '-barrier' : ''), x0, z0 + k * TILE, Math.PI / 2);
    flat(x0, z0 + CELL / 2, TILE, CELL);
    for (const k of [2, 5]) { const s = k === 2 ? 1 : -1; G.prop('lamp', x0 + s * TILE * 0.43, z0 + k * TILE, s > 0 ? Math.PI / 2 : -Math.PI / 2); }
    roadRamp(G, true, isHw(cx));
  }
  if (segH) {
    data.roads.push({ axis: 'h', line: cz, x0, x1: x0 + CELL });
    for (let k = 1; k < 6; k++) place('roads/road-straight' + (isHw(cz) ? '-barrier' : ''), x0 + k * TILE, z0, 0);
    flat(x0 + CELL / 2, z0, CELL, TILE);
    for (const k of [3, 6]) { const s = k === 3 ? 1 : -1; G.prop('lamp', x0 + (k - 0.5) * TILE, z0 + s * TILE * 0.43, s > 0 ? 0 : Math.PI); }
    roadRamp(G, false, isHw(cz));
  }
}
