// Collisions entre véhicules et avec les personnages. Le décor est géré par le module de véhicules (via S.wif.blocked) ;
// ici : séparation + échange d'impulsion + `ram` du module (chacun encaisse selon la masse de l'autre : la police fait mal).
const e = 0.3;                                    // rebond
/** Cercles de contact le long de la carrosserie : 2 pour une voiture, jusqu'à 5 pour un bus ou un camion (plus de recouvrement au milieu). */
function spine(v) { const n = Math.max(2, Math.min(5, Math.ceil(v.m.l / (v.r * 1.7)))), out = [], fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); for (let i = 0; i < n; i++) { const t = (i / (n - 1) * 2 - 1) * v.cz; out.push(v.x + fx * t, v.z + fz * t); } return out; }

/** Véhicule ↔ véhicule. Une paire n'est traitée qu'une fois (l'identifiant le plus petit parle). */
export function collideVehicles(S, v) {
  if (v.destroyed && Math.hypot(v.vx, v.vz) < 0.4) return;
  S.grid.forEachInRadius(v.x, v.z, 9, (o) => {
    if (o === v || o.id < v.id || v.fly || o.fly || o.dead) return;
    if (Math.abs(o.y - v.y) > 1.8) return;
    const SA = spine(v), SB = spine(o);
    for (let ia = 0; ia < SA.length; ia += 2) for (let ib = 0; ib < SB.length; ib += 2) {
      const ax = SA[ia], az = SA[ia + 1], bx = SB[ib], bz = SB[ib + 1];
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
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, pt = { x: mx, y: Math.max(v.y, o.y) + 0.7, z: mz };
        const boost = (att, vic) => (att.team === 'law' && vic.team === 'player' ? 1.25 : 1) * (1 + (att.def.crush || 0) * 0.8) * (1 - (vic.def.crush || 0) * 0.6);
        v.lastHitBy = o; o.lastHitBy = v;
        v.ram(o, pt, { x: nx, y: 0, z: nz }, imp * boost(o, v) * 0.5 + imp * boost(v, o) * 0.5);
        S.onVehicleHit(v, o, imp);
        if (v.isPlayer || o.isPlayer) S.shake(Math.min(0.8, imp / 20));
      }
    }
  });
}

/** Véhicule ↔ piétons / animaux. */
export function collidePeds(S, v) {
  const sp = Math.hypot(v.vx, v.vz);
  if (v.fly) return;
  S.pgrid.forEachInRadius(v.x, v.z, v.m.l * 0.7 + 1, (p) => {
    if (p.rescue || p.state === 'dead' || p.state === 'fly' || Math.abs(p.y - v.y) > 1.6) return;
    const S2 = spine(v);
    for (let k = 0; k < S2.length; k += 2) {
      const cx = S2[k], cz = S2[k + 1], dx = p.x - cx, dz = p.z - cz, rr = v.r + 0.45;
      if (dx * dx + dz * dz < rr * rr) {
        if (sp > 3.2) S.killPed(p, v, sp);
        else { const d = Math.hypot(dx, dz) || 1; p.x += dx / d * 0.15; p.z += dz / d * 0.15; }
        return;
      }
    }
  });
}
