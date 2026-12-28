// Pas d'attroupement : quand le joueur est arrêté, chaque voiture a sa place en anneau autour de lui ;
// en route, deux véhicules ne se chevauchent pas (séparation selon leur vraie forme).
import { GS } from '../engine/shared.js';
import { WATER, surfaceAt } from '../world/world-1.js';

const TAU = Math.PI * 2;
const free = (x, z) => !GS.solidBlocked(x, z, 1.8) && !GS.CITY.blocked(x, z, 1.8) && surfaceAt(x, z) > WATER + 0.2;

/** Donne à chaque voiture en poursuite un point c.slot, réparti autour du joueur sans que les trajets se croisent. */
export function assignSlots(cops) {
  const P = GS.P, list = cops.filter(c => !c.air && !c.dead && !c.block && !c.leave && c.state !== 'abandon');
  if (!list.length) return;
  for (const c of list) c.bearing = Math.atan2(c.x - P.x, c.z - P.z);
  list.sort((a, b) => a.bearing - b.bearing);
  const step = TAU / Math.max(list.length, 4);
  let prev = list[0].bearing - step;
  for (const c of list) {
    const a = Math.max(c.bearing, prev + step); prev = a;
    const radius = c.T.gun ? 30 : c.car.bake.length > 6 ? 14 : 11;
    let slot = null;
    for (let i = 0; i < 5 && !slot; i++) {              // place prise par le décor : on essaie à côté, puis plus loin
      const t = a + [0, 0.3, -0.3, 0, 0][i], r = radius + [0, 0, 0, 4, 8][i];
      const x = P.x + Math.sin(t) * r, z = P.z + Math.cos(t) * r;
      if (free(x, z)) slot = { x, z };
    }
    c.slot = slot || { x: c.x, z: c.z };
  }
}

const pts = c => c.circles.map(q => [c.x + Math.sin(c.yaw) * q.z, c.z + Math.cos(c.yaw) * q.z, q.r * 0.8]);

export function separate(cops) {
  for (let i = 0; i < cops.length; i++) for (let j = i + 1; j < cops.length; j++) {
    const a = cops[i], b = cops[j];
    if (a.air || b.air || Math.abs(a.x - b.x) > 12 || Math.abs(a.z - b.z) > 12) continue;
    let px = 0, pz = 0, deep = 0;
    for (const u of pts(a)) for (const v of pts(b)) {
      const ex = v[0] - u[0], ez = v[1] - u[1], d = Math.hypot(ex, ez) || 0.01, over = u[2] + v[2] - d;
      if (over > deep) { deep = over; px = ex / d; pz = ez / d; }
    }
    if (!deep) continue;
    const wa = a.block ? 0 : b.block ? 1 : 0.5, wb = 1 - wa;       // un véhicule de barrage ne bouge pas
    a.x -= px * deep * wa; a.z -= pz * deep * wa; b.x += px * deep * wb; b.z += pz * deep * wb;
  }
}
