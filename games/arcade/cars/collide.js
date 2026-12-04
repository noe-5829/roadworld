// Collisions : véhicule ↔ décor (bâtiments, arbres…), véhicule ↔ véhicule (impulsion + dégâts), véhicule ↔ piéton.
import { hurt } from './vehicle.js';
import { PROPS } from '../world/props.js';

const e = 0.28;                                   // rebond
const _hit = { n: 0 };

/** Pousse le véhicule hors des obstacles statiques ; renvoie l'impulsion maximale encaissée. */
export function collideStatic(S, v, dt) {
  const w = S.world, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  let worst = 0, nxw = 0, nzw = 0, px = 0, pz = 0;
  const sp = Math.hypot(v.vx, v.vz);
  for (let k = -1; k <= 1; k += 2) {
    const cx = v.x + fx * v.cz * k, cz = v.z + fz * v.cz * k;
    let ax = 0, az = 0;
    w.queryStatic(cx, cz, v.r, v.y, (kind, ref, cell) => {
      if (kind === 'box') {
        const qx = Math.max(ref.x0, Math.min(cx + ax, ref.x1)), qz = Math.max(ref.z0, Math.min(cz + az, ref.z1));
        let dx = cx + ax - qx, dz = cz + az - qz, d = Math.hypot(dx, dz), nx, nz, pen;
        if (d < 1e-4) {                                       // centre dans la boîte : sortir par le côté le plus proche
          const l = cx + ax - ref.x0, r = ref.x1 - cx - ax, t = cz + az - ref.z0, b = ref.z1 - cz - az, m = Math.min(l, r, t, b);
          nx = m === l ? -1 : m === r ? 1 : 0; nz = m === t ? -1 : m === b ? 1 : 0; pen = m + v.r;
        } else { nx = dx / d; nz = dz / d; pen = v.r - d; }
        if (pen <= 0) return;
        ax += nx * pen; az += nz * pen;
        const vn = v.vx * nx + v.vz * nz;
        if (vn < 0) { const imp = -vn; v.vx += nx * imp * (1 + e); v.vz += nz * imp * (1 + e); if (imp > worst) { worst = imp; nxw = nx; nzw = nz; px = cx - nx * v.r; pz = cz - nz * v.r; } }
      } else {                                                // décor
        const def = ref.def, dx = cx + ax - ref.x, dz = cz + az - ref.z, d = Math.hypot(dx, dz) || 0.01, nx = dx / d, nz = dz / d;
        const vn = -(v.vx * nx + v.vz * nz);                  // vitesse d'approche
        const kin = Math.max(vn, 0) * Math.sqrt(Math.max(400, v.mass) / 1500) * (1 + v.crush);
        if (!def.solid && kin > 2.2) {                        // on le brise, on perd un peu de vitesse
          S.smashProp(ref, v, vn);
          const loss = Math.min(0.6, def.tough * Math.max(0.15, 1500 / Math.max(500, v.mass)) * (1 - v.crush * 0.85));
          v.vx *= 1 - loss; v.vz *= 1 - loss;
          if (loss > 0.05 && v.isPlayer) S.shake(0.12);
        } else {
          const pen = v.r + ref.r - d; if (pen <= 0) return;
          ax += nx * pen; az += nz * pen;
          if (vn > 0) { v.vx += nx * vn * (1 + e * 0.5); v.vz += nz * vn * (1 + e * 0.5); if (vn > worst) { worst = vn; nxw = nx; nzw = nz; px = ref.x; pz = ref.z; } }
        }
      }
    });
    v.x += ax; v.z += az;
  }
  if (worst > 3.5 && v.hitCd <= 0) {
    v.hitCd = 0.18;
    const armor = Math.max(0.35, 1 - Math.log10(v.mass / 800) * 0.35) * (1 - v.crush * 0.5);
    hurt(S, v, Math.max(0, worst - 6) * 2.1 * armor * (v.sturdy || 1), null);
    S.fx.sparks(px, v.y + 0.6, pz, Math.min(14, 3 + worst));
    S.events.emit('vehicle:crash', { vehicle: v, impulse: worst, point: { x: px, z: pz } });
    if (v.isPlayer) S.shake(Math.min(0.8, worst / 22));
  }
  return worst;
}

const A = [0, 0];
/** Véhicule ↔ véhicule : séparation + échange d'impulsion + dégâts selon la masse. */
export function collideVehicles(S, v) {
  if (v.state === 'wreck' && Math.hypot(v.vx, v.vz) < 0.4) return;
  S.grid.forEachInRadius(v.x, v.z, 9, (o) => {
    if (o === v || o.id < v.id || v.fly || o.fly) return;     // chaque paire une seule fois
    if (Math.abs(o.y - v.y) > 1.8) return;
    const vfx = -Math.sin(v.yaw), vfz = -Math.cos(v.yaw), ofx = -Math.sin(o.yaw), ofz = -Math.cos(o.yaw);
    for (let a = -1; a <= 1; a += 2) for (let b = -1; b <= 1; b += 2) {
      const ax = v.x + vfx * v.cz * a, az = v.z + vfz * v.cz * a, bx = o.x + ofx * o.cz * b, bz = o.z + ofz * o.cz * b;
      let dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); const rr = v.r + o.r;
      if (d >= rr) continue;
      if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      const nx = dx / d, nz = dz / d, pen = rr - d;
      const im1 = 1 / v.mass, im2 = 1 / o.mass, tot = im1 + im2;
      v.x -= nx * pen * (im1 / tot); v.z -= nz * pen * (im1 / tot); o.x += nx * pen * (im2 / tot); o.z += nz * pen * (im2 / tot);
      const rvn = (o.vx - v.vx) * nx + (o.vz - v.vz) * nz;
      if (rvn >= 0) continue;
      const j = -(1 + e + 0.15) * rvn / tot;
      v.vx -= nx * j * im1; v.vz -= nz * j * im1; o.vx += nx * j * im2; o.vz += nz * j * im2;
      const imp = -rvn;
      if (imp > 3 && v.hitCd <= 0 && o.hitCd <= 0) {
        v.hitCd = o.hitCd = 0.2;
        // les dégâts vont aux plus légers, les écrasants (monstre, char) encaissent peu
        const dv = Math.max(0, imp - 3) * 2.4 * Math.sqrt(o.mass / v.mass) * (1 - v.crush * 0.8) * policeBoost(o, v);
        const dO = Math.max(0, imp - 3) * 2.4 * Math.sqrt(v.mass / o.mass) * (1 - o.crush * 0.8) * policeBoost(v, o);
        hurt(S, v, dv, o); hurt(S, o, dO, v);
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        S.fx.sparks(mx, Math.max(v.y, o.y) + 0.7, mz, 6 + imp * 0.5);
        S.events.emit('vehicle:crash', { vehicle: v, other: o, impulse: imp, point: { x: mx, z: mz } });
        S.onVehicleHit(v, o, imp);
        if (v.isPlayer || o.isPlayer) S.shake(Math.min(0.8, imp / 20));
      }
    }
  });
}
const policeBoost = (att, vic) => (att.team === 'law' && vic.team === 'player' ? 1.25 : 1);   // « les véhicules de police font mal »

/** Véhicule ↔ piétons / animaux. */
export function collidePeds(S, v) {
  const sp = Math.hypot(v.vx, v.vz);
  if (v.fly) return;
  S.pgrid.forEachInRadius(v.x, v.z, v.m.l * 0.7 + 1, (p) => {
    if (p.state === 'dead' || Math.abs(p.y - v.y) > 1.6) return;
    const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    for (let k = -1; k <= 1; k += 2) {
      const cx = v.x + fx * v.cz * k, cz = v.z + fz * v.cz * k, dx = p.x - cx, dz = p.z - cz, rr = v.r + 0.45;
      if (dx * dx + dz * dz < rr * rr) {
        if (sp > 3.2) S.killPed(p, v, sp);
        else { const d = Math.hypot(dx, dz) || 1; p.x += dx / d * 0.15; p.z += dz / d * 0.15; }
        return;
      }
    }
  });
}
