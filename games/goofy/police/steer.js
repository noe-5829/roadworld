// Conduite de la police : sonder devant et contourner le décor (arbres, rochers, immeubles, eau), reculer si coincée.
import { GS } from '../engine/shared.js';
import { WATER, clamp, surfaceAt } from '../world/world-1.js';

const TURNS = [0, 0.45, 0.9, 1.4, 1.95];
export const steering = { on: true, route: true };   // coupés seulement par les mesures comparatives

// plan des villes : axes des rues dans le repère (u, v) de la ville — mêmes valeurs que C_US / C_VS de world/world-5.js
const US = [-260, -180, -100, 0, 100, 180, 260], VS = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360];
const near = (list, x) => list.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
const AHEAD = 18, ON = 7.5;

function hidden(x, z, tx, tz) {
  const n = Math.ceil(Math.hypot(tx - x, tz - z) / 3);
  for (let k = 1; k < n - 1; k++) if (GS.CITY.blocked(x + (tx - x) * k / n, z + (tz - z) * k / n, 1.4)) return true;
  return false;
}

/**
 * En ville, quand un immeuble cache le joueur : point à viser en suivant les rues.
 * Renvoie null hors ville ou si le chemin direct est libre.
 */
export function streetAim(c, tx, tz, dt) {
  if (!steering.on || !steering.route) return null;
  c.routeT = (c.routeT || 0) - dt;
  if (c.routeT <= 0) {
    c.routeT = 0.2; c.city = null;
    for (const city of GS.CITY.live.values()) {
      if (!city.group) continue;
      const dx = c.x - city.x, dz = c.z - city.z, u = dx * city.cs - dz * city.sn, v = dx * city.sn + dz * city.cs;
      if (Math.abs(u) < 280 && Math.abs(v) < 380 && hidden(c.x, c.z, tx, tz)) { c.city = city; break; }
    }
  }
  const C = c.city; if (!C) return null;
  const local = (x, z) => [(x - C.x) * C.cs - (z - C.z) * C.sn, (x - C.x) * C.sn + (z - C.z) * C.cs];
  const [u, v] = local(c.x, c.z), [pu, pv] = local(tx, tz);
  const su = near(US, u), sv = near(VS, v), goalU = near(US, pu), goalV = near(VS, pv);
  const onNS = Math.abs(u - su) < ON, onEW = Math.abs(v - sv) < ON;
  const along = (from, to) => from + clamp(to - from, -AHEAD, AHEAD);
  let au, av;
  if (onEW && (sv === goalV || !onNS)) { au = along(u, sv === goalV ? pu : goalU); av = sv; }      // rue est-ouest
  else if (onNS) { au = su; av = along(v, su === goalU ? pv : goalV); }                           // rue nord-sud
  else if (Math.abs(u - su) < Math.abs(v - sv)) { au = su; av = v; }                              // hors rue : la plus proche
  else { au = u; av = sv; }
  return [C.x + au * C.cs + av * C.sn, C.z - au * C.sn + av * C.cs];
}

function clear(x, z, heading, len, r) {
  const fx = -Math.sin(heading), fz = -Math.cos(heading);
  for (let d = 4; d <= len; d += 3.5) {
    const px = x + fx * d, pz = z + fz * d;
    if (GS.solidBlocked(px, pz, r) || GS.CITY.blocked(px, pz, r) || surfaceAt(px, pz) < WATER + 0.2) return false;
  }
  return true;
}

/** Cap à suivre pour aller vers « want » sans rentrer dans le décor. Recalculé 7 fois par seconde. */
export function steer(c, want, dist, dt) {
  if (!steering.on || dist < 12) return want;   // tout près : elle fonce
  c.avoidT = (c.avoidT || 0) - dt;
  if (c.avoidT <= 0) {
    c.avoidT = 0.14;
    const len = Math.min(clamp(c.v * 0.7, 9, 22), dist - 4), r = c.car.bake.width / 2 + 0.6, side = c.side || 1;
    let pick = null;
    for (const a of TURNS) {
      if (clear(c.x, c.z, want + a * side, len, r)) pick = a * side;
      else if (a && clear(c.x, c.z, want - a * side, len, r)) { pick = -a * side; c.side = -side; }
      if (pick !== null) break;
    }
    c.avoid = pick === null ? 1.95 * side : pick;
  }
  return want + c.avoid;
}

/** Vrai pendant une marche arrière de dégagement. */
export function backingUp(c, dist, dt) {
  if (!steering.on) return false;
  if (c.back > 0) { c.back -= dt; return true; }
  c.jam = dist > 14 && Math.abs(c.v) < 4 ? (c.jam || 0) + dt : 0;
  if (c.jam > 0.9) { c.jam = 0; c.back = 0.8; c.side = -(c.side || 1); c.avoidT = 0; }
  return false;
}
