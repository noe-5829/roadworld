// Monde en blocs généré en continu (cellules de 64 m via createStreamer) + obstacles, rampes, décor destructible.
// Coordonnées : celles de la scène = celles du monde (pas d'origine flottante dans Arcade : le noyau ne reçoit jamais update()).
import { createStreamer } from '../../../common/render/index.js';
import { materials } from '../gfx/voxel.js';
import { CELL, TILE, biomeOf, hasV, hasH, isHw, roadHalf, roadAt, isWater } from './layout.js';
import { genCell, DIRS } from './gen.js';
import { PROPS, propGeo } from './props.js';
import { createPool } from './pool.js';

export { CELL, biomeOf, roadAt, isWater, DIRS };
const key = (cx, cz) => cx * 100003 + cz;
const SOFT = new Set(['tree', 'pine', 'palm', 'cactus', 'bush', 'bin', 'cone', 'bench', 'fence', 'hydrant', 'mailbox', 'sign', 'snowman']);

export function createWorld(ctx, opts = {}) {
  const THREE = ctx.THREE, mats = materials(), assets = opts.assets || null;
  const cells = new Map();
  const pool = createPool(ctx);
  if (assets) for (const id of opts.modelIds || []) { const a = assets.get(id); if (a) pool.register(id, a.geo, a.mat, /road-/.test(id) ? 520 : /tree|palm|pine|cactus|bush|rock|fence|lamp|light|cone|dumpster|flower|grass/.test(id) ? 420 : 160); }
  for (const t of Object.keys(PROPS)) if (PROPS[t].make) pool.register('vb:' + t, propGeo(t), mats.solid, 120);
  const density = () => ctx.perf.tier.density;

  function* build(cx, cz) {
    const egg = opts.eggAt ? opts.eggAt(cx, cz) : null;
    const data = genCell(cx, cz, { egg, assets });
    yield;
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(data.vb.geometry(), mats.solid);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    data.vb = null;
    yield;
    // décor : on retire une partie des éléments mous quand la qualité est basse (moins d'objets plutôt que moins de qualité)
    const d = density();
    data.props = data.props.filter((p, i) => !(SOFT.has(p.type) && (i * 0.618034) % 1 > d + 0.25));
    data.slots = [];
    for (const it of data.inst) { const i = pool.add(it.key, it.x, it.y, it.z, it.yaw, it.sc); if (i >= 0) data.slots.push([it.key, i]); }
    for (const p of data.props) {
      p.def = PROPS[p.type]; p.r = p.def.r * p.scale; p.slot = pool.add(p.key, p.x, 0, p.z, p.yaw, p.sc);
      if (p.slot < 0) p.dead = true;                       // pool plein : l'objet n'existe pas (et n'a pas d'obstacle)
    }
    data.group = g;
    cells.set(key(cx, cz), data);
    if (opts.onCell) opts.onCell(cx, cz, data);
    return g;
  }

  const streamer = createStreamer(ctx, {
    cell: CELL, build, place: false, loadRadius: opts.loadRadius || 150, backFactor: 0.95, unloadRadius: (opts.loadRadius || 150) * 1.5, maxQueue: 10,
    onUnload: (obj, cx, cz) => { const d = cells.get(key(cx, cz)); if (d) { if (opts.onCellFree) opts.onCellFree(cx, cz, d); for (const [k, i] of d.slots) pool.remove(k, i); for (const p of d.props) if (!p.dead) pool.remove(p.key, p.slot); } cells.delete(key(cx, cz)); },
  });

  const world = {
    streamer, cells,
    pool,
    update(x, z, fx = 0, fz = -1) { streamer.update(new THREE.Vector3(x, 0, z), new THREE.Vector3(fx, 0, fz)); pool.flush(); },
    cellOf: (x, z) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))),
    loaded: (x, z) => cells.has(key(Math.floor(x / CELL), Math.floor(z / CELL))),
    /** Appelle fn(kind, ref) pour chaque obstacle statique qui chevauche le disque (x, z, r) à la hauteur y.
     *  kind = 'box' (bâtiment, ref = {x0,z0,x1,z1,top}) ou 'prop' (ref = décor vivant). */
    queryStatic(x, z, r, y, fn) {
      const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), d0 = Math.floor((z - r) / CELL), d1 = Math.floor((z + r) / CELL);
      for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) {
        const c = cells.get(key(i, j)); if (!c) continue;
        for (const b of c.boxes) if (y < b.top - 0.35 && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) fn('box', b);
        for (const p of c.props) { if (p.dead || y > p.def.top - 0.2) continue; const dx = x - p.x, dz = z - p.z, rr = r + p.r; if (dx * dx + dz * dz < rr * rr) fn('prop', p, c); }
      }
    },
    /** Hauteur du sol à (x, z) pour un véhicule à la hauteur y : rampes et toits qu'il peut atteindre. */
    groundAt(x, z, y = 0) {
      const c = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (!c) return 0;
      let h = 0;
      for (const r of c.ramps) {
        const px = x - r.x, pz = z - r.z, u = px * r.dx + pz * r.dz, v = px * r.dz - pz * r.dx;
        if (Math.abs(v) < r.w / 2 && u > -r.len / 2 && u < r.len / 2) h = Math.max(h, r.h * (u + r.len / 2) / r.len);
      }
      for (const b of c.boxes) if (b.roof !== false && b.top <= y + 0.9 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = Math.max(h, b.top);
      return h;
    },
    /** Un tremplin à moins de 7 m (x, z) ? (pour récompenser les sauts) */
    nearRamp(x, z) { for (let i = Math.floor((x - 7) / CELL); i <= Math.floor((x + 7) / CELL); i++) for (let j = Math.floor((z - 7) / CELL); j <= Math.floor((z + 7) / CELL); j++) { const c = cells.get(key(i, j)); if (c) for (const r of c.ramps) if (Math.abs(x - r.x) < Math.abs(r.dx) * r.len / 2 + Math.abs(r.dz) * r.w / 2 + 7 && Math.abs(z - r.z) < Math.abs(r.dz) * r.len / 2 + Math.abs(r.dx) * r.w / 2 + 7) return true; } return false; },
    smash(p) { if (p.dead) return; p.dead = true; pool.remove(p.key, p.slot); },
    /** Position et cap sur une route, dans l'anneau [minR, maxR] autour de (x, z) ; null si rien de chargé. */
    roadSpawn(x, z, minR, maxR, rnd = Math.random) {
      for (let t = 0; t < 10; t++) {
        const a = rnd() * 6.283, rr = minR + rnd() * (maxR - minR), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
        const vert = rnd() < 0.5;
        if (vert) {
          for (const di of [0, 1, -1]) {
            const i = Math.round(px / CELL) + di, j = Math.floor(pz / CELL);
            if (hasV(i, j) && world.loaded(i * CELL, pz)) return lane(rnd, 'v', i, pz, rnd() < 0.5 ? 0 : 2);
          }
        } else {
          for (const dj of [0, 1, -1]) {
            const j = Math.round(pz / CELL) + dj, i = Math.floor(px / CELL);
            if (hasH(i, j) && world.loaded(px, j * CELL)) return lane(rnd, 'h', j, px, rnd() < 0.5 ? 1 : 3);
          }
        }
      }
      return null;
    },
    laneOffset: () => TILE * 0.15,                       // milieu d'une voie : l'asphalte fait 0,6 tuile de large
    dispose() { streamer.dispose(); pool.dispose(); },
  };
  function lane(rnd, axis, line, along, dir) {
    const [dx, dz] = DIRS[dir], off = world.laneOffset(line, rnd), rx = -dz, rz = dx;
    const x = axis === 'v' ? line * CELL + rx * off : along, z = axis === 'v' ? along : line * CELL + rz * off;
    return { x, z, dir, axis, line, yaw: Math.atan2(-dx, -dz) };
  }
  return world;
}
