// Collisions véhicule contre véhicule, explosions en chaîne et réparation par pièces.
//  - vehicleCollisions(ctx) : registre unique par ctx ; tout véhicule créé s'y inscrit seul (sauf `parent: false` ou `collide: false`) ;
//    le jeu appelle `vehicleCollisions(ctx).update(dt)` UNE fois par pas, après avoir avancé les véhicules.
//  - choc : cercles le long de chaque caisse, séparation selon les masses, impulsion avec rebond, puis `a.ram(b, …)` : les DEUX encaissent
//    (selon la masse de l'autre et leur `contactDamage` : lames et pointes montées le font grimper).
//  - explosion : `splash()` blesse et repousse les voisins (appelé par v.explode()) ; une épave qui explose peut en achever d'autres : réaction en chaîne.
import { weaponSystem } from './weapons.js';
const regs = new WeakMap();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function vehicleCollisions(ctx) {
  let r = regs.get(ctx); if (r) return r;
  const set = new Set(), cool = new Map();
  const tmp = { x: 0, y: 0, z: 0 }, nrm = { x: 0, y: 0, z: 0 };
  /** cercles de collision d'un véhicule (monde) : [{x, z, r}] */
  function circles(v, out) {
    const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    out.length = 0;
    for (let i = 0; i < n; i++) { const zl = z0 + (z1 - z0) * (i / (n - 1)); out.push({ x: s.x + sn * zl, z: s.z + cs * zl, r: rad }); }
    return out;
  }
  const ca = [], cb = [];
  function pair(a, b, dt) {
    const sa = a.state, sb = b.state, reach = (a.dims.length + b.dims.length) / 2 + 1.5;
    if ((sa.x - sb.x) ** 2 + (sa.z - sb.z) ** 2 > reach * reach) return;
    if (Math.abs(sa.y - sb.y) > 1.9 + (a.kind === 'heli' || b.kind === 'heli' ? 0 : 0)) return;       // l'un survole l'autre
    if ((a.kind === 'heli' && a.state.alt > 3) || (b.kind === 'heli' && b.state.alt > 3)) return;
    circles(a, ca); circles(b, cb);
    let best = 0, bi = -1, bj = -1;
    for (let i = 0; i < ca.length; i++) for (let j = 0; j < cb.length; j++) { const dx = ca[i].x - cb[j].x, dz = ca[i].z - cb[j].z, rr = ca[i].r + cb[j].r, d2 = dx * dx + dz * dz; if (d2 < rr * rr) { const pen = rr - Math.sqrt(d2); if (pen > best) { best = pen; bi = i; bj = j; } } }
    if (bi < 0) return;
    let nx = ca[bi].x - cb[bj].x, nz = ca[bi].z - cb[bj].z; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;      // de b vers a
    const ma = a.mass, mb = b.mass, tot = ma + mb, ia = 1 / ma, ib = 1 / mb;
    // séparation : le plus léger recule le plus
    const pa = best * (mb / tot) * 1.02, pb = best * (ma / tot) * 1.02;
    sa.x += nx * pa; sa.z += nz * pa; sb.x -= nx * pb; sb.z -= nz * pb;
    const vn = (sa.vx - sb.vx) * nx + (sa.vz - sb.vz) * nz;
    if (vn < 0) {
      const e = (a.P.restitution + b.P.restitution) / 2, j = -(1 + e) * vn / (ia + ib);
      sa.vx += j * ia * nx; sa.vz += j * ia * nz; sb.vx -= j * ib * nx; sb.vz -= j * ib * nz;
      const key = a.group.id < b.group.id ? a.group.id + ':' + b.group.id : b.group.id + ':' + a.group.id, t = cool.get(key) || 0;
      if (-vn > 1.5 && t <= 0) {
        cool.set(key, 0.2);
        const px = (ca[bi].x + cb[bj].x) / 2, pz = (ca[bi].z + cb[bj].z) / 2;
        tmp.x = px; tmp.y = (sa.y + sb.y) / 2 + 0.6; tmp.z = pz; nrm.x = nx; nrm.y = 0; nrm.z = nz;
        a.ram(b, tmp, nrm, -vn);
        if (ctx.events) ctx.events.emit('vehicle:collision', { a, b, relSpeed: -vn, point: { x: px, y: tmp.y, z: pz } });
      }
    }
    a.group.position.set(sa.x, a.group.position.y, sa.z); b.group.position.set(sb.x, b.group.position.y, sb.z);
  }
  const wsys = weaponSystem(ctx); wsys.vehicles = set;
  r = {
    vehicles: set,
    add(v) { set.add(v); }, remove(v) { set.delete(v); },
    /** Une fois par pas, après avoir avancé les véhicules. */
    update(dt) {
      wsys.update(dt);                                                    // projectiles des armes montées
      for (const [k, t] of cool) { if (t - dt <= 0) cool.delete(k); else cool.set(k, t - dt); }
      const list = [...set];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) pair(list[i], list[j], dt);
    },
    /** Explosion en (x, y, z) : blesse et repousse les voisins (chute linéaire jusqu'à `radius`). from = le véhicule qui explose (épargné). */
    splash(x, y, z, radius, maxImpulse, from) {
      for (const v of set) {
        if (v === from) continue;
        const s = v.state, dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) - v.dims.width * 0.5;
        if (d > radius) continue;
        const k = 1 - clamp(d, 0, radius) / radius, imp = maxImpulse * k, nx = dx / (Math.hypot(dx, dz) || 1), nz = dz / (Math.hypot(dx, dz) || 1);
        s.vx += nx * imp * 0.6 / Math.sqrt(v.mass); s.vz += nz * imp * 0.6 / Math.sqrt(v.mass); if (s.onGround) s.vy = Math.max(s.vy, imp * 0.18 / Math.sqrt(v.mass));
        v.damage({ point: { x: s.x - nx * v.dims.width * 0.4, y: s.y + 0.7, z: s.z - nz * v.dims.width * 0.4 }, normal: { x: nx, y: 0.2, z: nz }, impulse: imp });
      }
    },
  };
  regs.set(ctx, r); return r;
}
