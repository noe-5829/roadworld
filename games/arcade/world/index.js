// Monde en blocs généré en continu (cellules de 64 m via createStreamer) + obstacles, rampes, décor destructible.
// Coordonnées : celles de la scène = celles du monde (pas d'origine flottante dans Arcade : le noyau ne reçoit jamais update()).
import { createStreamer } from '../../../common/render/index.js';
import { materials } from '../gfx/voxel.js';
import { CELL, ROAD_W, HW_W, biomeOf, hasV, hasH, isHw, roadHalf, roadAt, isWater } from './layout.js';
import { genCell, DIRS } from './gen.js';
import { PROPS, propGeo } from './props.js';
import { hash2 } from './noise.js';

export { CELL, biomeOf, roadAt, isWater, DIRS };
const key = (cx, cz) => cx * 100003 + cz;
const SOFT = new Set(['tree', 'pine', 'palm', 'cactus', 'bush', 'bin', 'cone', 'bench', 'fence', 'hydrant', 'mailbox', 'sign', 'snowman']);

export function createWorld(ctx, opts = {}) {
  const THREE = ctx.THREE, mats = materials();
  const cells = new Map();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const density = () => ctx.perf.tier.density;

  function* build(cx, cz) {
    const egg = opts.eggAt ? opts.eggAt(cx, cz) : null;
    const data = genCell(cx, cz, { egg });
    yield;
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(data.vb.geometry(), mats.solid);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    data.vb = null;
    yield;
    // décor : un InstancedMesh par type
    const byType = {};
    const d = density();
    data.props = data.props.filter((p, i) => !(SOFT.has(p.type) && (i * 0.618034) % 1 > d + 0.25));
    for (const p of data.props) (byType[p.type] = byType[p.type] || []).push(p);
    for (const t in byType) {
      const list = byType[t], im = new THREE.InstancedMesh(propGeo(t), mats.solid, list.length);
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      list.forEach((p, i) => {
        e.set(0, p.yaw, 0); q.setFromEuler(e);
        im.setMatrixAt(i, m4.compose(p3.set(p.x, 0, p.z), q, s3.set(p.scale, p.scale, p.scale)));
        p.inst = im; p.idx = i; p.r = PROPS[t].r * p.scale; p.def = PROPS[t];
      });
      g.add(im);
    }
    data.group = g;
    cells.set(key(cx, cz), data);
    if (opts.onCell) opts.onCell(cx, cz, data);
    return g;
  }

  const streamer = createStreamer(ctx, {
    cell: CELL, build, place: false, loadRadius: opts.loadRadius || 150, backFactor: 0.95, unloadRadius: (opts.loadRadius || 150) * 1.5, maxQueue: 10,
    onUnload: (obj, cx, cz) => { const d = cells.get(key(cx, cz)); if (d && opts.onCellFree) opts.onCellFree(cx, cz, d); cells.delete(key(cx, cz)); },
  });

  const world = {
    streamer, cells,
    update(x, z, fx = 0, fz = -1) { streamer.update(p3.set(x, 0, z), s3.set(fx, 0, fz)); },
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
      for (const b of c.boxes) if (b.top <= y + 0.9 && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = Math.max(h, b.top);
      return h;
    },
    smash(p) {
      if (p.dead) return; p.dead = true;
      p.inst.setMatrixAt(p.idx, zero); p.inst.instanceMatrix.needsUpdate = true;
    },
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
    laneOffset: (line, rnd = Math.random) => (isHw(line) ? (rnd() < 0.5 ? 2.5 : 6.5) : 3),
    dispose() { streamer.dispose(); },
  };
  function lane(rnd, axis, line, along, dir) {
    const [dx, dz] = DIRS[dir], off = world.laneOffset(line, rnd), rx = -dz, rz = dx;
    const x = axis === 'v' ? line * CELL + rx * off : along, z = axis === 'v' ? along : line * CELL + rz * off;
    return { x, z, dir, axis, line, yaw: Math.atan2(-dx, -dz) };
  }
  return world;
}
