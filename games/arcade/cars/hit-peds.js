// Véhicule ↔ piétons / animaux (la collision voiture-voiture est dans common/vehicles : vehicleCollisions).
/** Cercles de contact le long de la carrosserie : 2 pour une voiture, jusqu'à 5 pour un bus ou un camion (plus de recouvrement au milieu). */
function spine(v) { const n = Math.max(2, Math.min(5, Math.ceil(v.m.l / (v.r * 1.7)))), out = [], fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); for (let i = 0; i < n; i++) { const t = (i / (n - 1) * 2 - 1) * v.cz; out.push(v.x + fx * t, v.z + fz * t); } return out; }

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
