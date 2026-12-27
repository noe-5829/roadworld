// Camions-rampes : des camions-bennes en blocs roulent sur les routes, benne relevée vers l'avant. On monte par l'ARRIÈRE et on s'envole
// par-dessus la cabine ; les flancs et la cabine sont pleins. Ils remplacent les tremplins fixes. Entités cinématiques (pas de physique) :
// le monde des véhicules les voit par groundAt / blockedAt (world/iface.js).
import { VB, materials } from '../gfx/voxel.js';
import { CELL, hasV, hasH } from '../world/layout.js';
import { DIRS } from '../world/gen.js';

export const L = 11, W = 3.4, H = 3.4;              // longueur, largeur, hauteur du bout haut de la benne
const SPEED = 7;
const yawOf = (d) => Math.atan2(-DIRS[d][0], -DIRS[d][1]);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function truckGeometry() {
  const b = new VB();                                                     // repère local : avant = −Z
  b.box(0, 0.55, 0, 2.6, 0.4, L - 0.6, 0x23242a);                          // châssis
  for (const z of [-L / 2 + 1.3, 0.8, L / 2 - 1.6]) for (const s of [-1, 1]) { b.box(s * 1.55, 0, z, 0.6, 1.25, 1.25, 0x1b1b20); b.box(s * 1.88, 0.4, z, 0.08, 0.45, 0.45, 0xc9ced4); }
  b.box(0, 0.95, -L / 2 + 1.25, 2.8, 1.35, 2.2, 0xf08a2b); b.box(0, 1.7, -L / 2 + 0.12, 2.5, 0.55, 0.1, 0x3b5368);      // cabine et pare-brise
  for (const s of [-1, 1]) b.box(s * 1.0, 1.05, -L / 2 + 0.12, 0.4, 0.22, 0.1, 0xfff3b0);
  b.wedge(0, 0.12, 0, W, H - 0.12, L, 0xfad24c, { yaw: Math.PI });         // benne : monte vers l'avant (−Z)
  for (let i = 0; i < 8; i++) {                                            // ridelles rouges en escalier et bandes de guidage
    const u = -L / 2 + (i + 0.5) * L / 8, h = H * (i + 0.5) / 8;
    for (const s of [-1, 1]) b.box(s * (W / 2 + 0.08), Math.max(0.05, h - 0.45), -u, 0.18, 0.75, L / 8, 0xe26858);
    b.box(0, h + 0.02, -u, 0.5, 0.06, L / 16, 0x23242a);
  }
  b.box(0, 0.02, L / 2 - 0.15, W, 0.16, 0.3, 0xf4f2e9);                     // lèvre arrière (l'entrée)
  for (const s of [-1, 1]) b.box(s * 1.3, 0.35, L / 2 + 0.02, 0.4, 0.2, 0.1, 0xff3b30);
  const g = b.geometry(); g.userData.shared = true; return g;
}

export function createRampTrucks(S) {
  const THREE = S.ctx.THREE, list = [];
  let geo = null, spawnT = 1.5;
  const max = () => (S.ctx.perf.tier.maxCars >= 14 ? 3 : 2);

  function local(t, x, z) {                                                 // coordonnées du point dans le repère du camion : u = vers l'avant, v = vers la droite
    const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw), dx = x - t.x, dz = z - t.z;
    return { u: dx * fx + dz * fz, v: -dx * fz + dz * fx, fx, fz };
  }
  const heightAt = (u) => H * Math.max(0, Math.min(1, (u + L / 2) / L));

  function spawn() {
    const p = S.player.pos(), sp = S.world.roadSpawn(p.x, p.z, list.length ? 55 : 35, 105);
    if (!sp) return;
    for (const o of list) if (Math.hypot(o.x - sp.x, o.z - sp.z) < 45) return;
    for (const v of S.vehicles) if (Math.hypot(v.x - sp.x, v.z - sp.z) < 10) return;
    if (!geo) geo = truckGeometry();
    const mesh = new THREE.Mesh(geo, materials().solid); mesh.castShadow = true; S.scene.add(mesh);
    const off = S.world.laneOffset(sp.line);
    const t = { mesh, x: sp.x, z: sp.z, dir: sp.dir, yaw: yawOf(sp.dir), line: sp.line, off, next: 0 };
    t.next = nextCross(t); mesh.position.set(t.x, 0, t.z); mesh.rotation.y = t.yaw; list.push(t);
  }
  function nextCross(t) {
    const [dx, dz] = DIRS[t.dir], a = dx ? t.x : t.z, s = dx || dz;
    return (s > 0 ? Math.floor(a / CELL + 0.01) + 1 : Math.ceil(a / CELL - 0.01) - 1) * CELL;
  }
  function turnAt(t) {                                                      // au croisement : tout droit si possible, sinon on tourne, sinon demi-tour
    const horizontal = DIRS[t.dir][0] !== 0, i = horizontal ? Math.round(t.next / CELL) : t.line, j = horizontal ? t.line : Math.round(t.next / CELL);
    const arm = [hasV(i, j - 1), hasH(i, j), hasV(i, j), hasH(i - 1, j)];    // N E S O
    const turns = [1, 3].map((k) => (t.dir + k) % 4).filter((d) => arm[d]);
    let nd = t.dir;
    if (!arm[t.dir] || (turns.length && Math.random() < 0.2)) nd = turns.length ? turns[(Math.random() * turns.length) | 0] : (t.dir + 2) % 4;
    t.dir = nd; t.line = nd % 2 ? j : i; t.off = S.world.laneOffset(t.line);
    const [dx, dz] = DIRS[nd];
    t.next = dx ? (i + (dx > 0 ? 1 : -1)) * CELL : (j + (dz > 0 ? 1 : -1)) * CELL;
  }

  function shove(api, v) {
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    for (const k of [-1, 0, 1]) {
      const h = api.blockedAt(v.x + fx * v.cz * k, v.z + fz * v.cz * k, v.r, v.y);
      if (!h) continue;
      v.x += h.nx * 0.14; v.z += h.nz * 0.14;
      const vn = v.vx * h.nx + v.vz * h.nz;
      if (vn < SPEED * 0.8) { v.vx += h.nx * (SPEED * 0.8 - vn); v.vz += h.nz * (SPEED * 0.8 - vn); }
    }
  }

  return {
    list,
    /** Hauteur de la benne sous (x, z) pour un véhicule à la hauteur y (0 si on n'est pas dessus). */
    groundAt(x, z, y) {
      let h = 0;
      for (const t of list) {
        const { u, v } = local(t, x, z);
        if (Math.abs(v) > W / 2 || u < -L / 2 || u > L / 2) continue;
        const k = heightAt(u); if (k <= y + 0.9) h = Math.max(h, k);
      }
      return h;
    },
    /** Flancs et cabine pleins : normale de sortie pour un point qui heurte un camion par le côté ou par l'avant. */
    blockedAt(x, z, r, y) {
      for (const t of list) {
        const { u, v, fx, fz } = local(t, x, z);
        if (Math.abs(v) >= W / 2 + r || u <= -L / 2 + 2.6 || u >= L / 2 + r) continue;
        if (y >= heightAt(Math.min(u, L / 2)) - 0.9) continue;              // on est dessus (ou au-dessus) : rien n'arrête
        const side = W / 2 + r - Math.abs(v), front = L / 2 + r - u, s = v >= 0 ? 1 : -1;
        return side < front ? { nx: -fz * s, nz: fx * s } : { nx: fx, nz: fz };
      }
      return null;
    },
    near: (x, z) => list.some((t) => Math.hypot(t.x - x, t.z - z) < L),
    update(dt) {
      const p = S.player.pos();
      spawnT -= dt; if (spawnT <= 0) { spawnT = 1.2; if (list.length < max()) spawn(); }
      for (let n = list.length - 1; n >= 0; n--) {
        const t = list[n];
        if (Math.hypot(t.x - p.x, t.z - p.z) > 170) { S.scene.remove(t.mesh); list.splice(n, 1); continue; }
        const [dx, dz] = DIRS[t.dir], s = dx || dz;
        if (s * ((dx ? t.x : t.z) - t.next) >= 0) turnAt(t);
        const [ndx, ndz] = DIRS[t.dir];
        t.x += ndx * SPEED * dt; t.z += ndz * SPEED * dt;
        const lane = t.line * CELL + (ndx ? ndx * t.off : -ndz * t.off);     // voie de droite
        if (ndx) t.z += Math.max(-5 * dt, Math.min(5 * dt, lane - t.z)); else t.x += Math.max(-5 * dt, Math.min(5 * dt, lane - t.x));
        t.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, wrap(yawOf(t.dir) - t.yaw)));
        t.mesh.position.set(t.x, 0, t.z); t.mesh.rotation.y = t.yaw;
      }
      for (const v of S.vehicles) if (!v.fly && !v.dead) shove(this, v);     // le camion roule : il repousse ce qu'il percute (sinon on le traverse)
    },
    clear() { for (const t of list) S.scene.remove(t.mesh); list.length = 0; spawnT = 1.5; },
  };
}
