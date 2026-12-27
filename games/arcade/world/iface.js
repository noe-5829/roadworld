// Le « monde » vu par le module de véhicules : v.world = { groundAt, blocked, surface }.
// S.cur = le véhicule en train d'être simulé (renseigné par la boucle de jeu) : donne la hauteur et la vitesse pour les toits et le décor brisable.
import { roadAt, isWater, biomeOf, CELL } from './layout.js';

export function createWorldIface(S) {
  const W = {
    cur: null,
    groundAt(x, z) { const y = W.cur ? W.cur.state.y : 0, h = S.world.groundAt(x, z, y); return S.ramps ? Math.max(h, S.ramps.groundAt(x, z, y)) : h; },
    surface(x, z) {
      if (isWater(x, z)) return 'water';
      if (roadAt(x, z)) return 'road';
      const id = biomeOf(Math.floor(x / CELL), Math.floor(z / CELL)).id;
      return id === 'city' || id === 'port' ? 'road' : id === 'snow' ? 'snow' : id === 'desert' ? 'sand' : 'grass';
    },
    blocked(x, z, r) {
      const v = W.cur, y = v ? v.state.y : 0;
      let nx = 0, nz = 0, hit = false;
      S.world.queryStatic(x, z, r, y, (kind, ref) => {
        if (kind === 'box') {
          const qx = Math.max(ref.x0, Math.min(x, ref.x1)), qz = Math.max(ref.z0, Math.min(z, ref.z1));
          let dx = x - qx, dz = z - qz, d = Math.hypot(dx, dz);
          if (d < 1e-4) { const l = x - ref.x0, rr = ref.x1 - x, t = z - ref.z0, b = ref.z1 - z, m = Math.min(l, rr, t, b); dx = m === l ? -1 : m === rr ? 1 : 0; dz = m === t ? -1 : m === b ? 1 : 0; d = 1; }
          nx += dx / d; nz += dz / d; hit = true; return;
        }
        const def = ref.def, dx = x - ref.x, dz = z - ref.z, d = Math.hypot(dx, dz) || 0.01;
        if (!def.solid && v) {                               // décor brisable : on le casse en passant, on perd un peu de vitesse
          const sp = Math.hypot(v.state.vx, v.state.vz), kin = sp * Math.sqrt(Math.max(0.3, v.mass)) * (1 + (v.def.crush || 0));
          if (kin > 3.2) {
            S.smashProp(ref, v, sp);
            const loss = Math.min(0.5, def.tough * Math.min(1.5, Math.max(0.15, 1 / v.mass)) * (1 - (v.def.crush || 0) * 0.85));
            v.state.vx *= 1 - loss; v.state.vz *= 1 - loss;
            return;
          }
        }
        nx += dx / d; nz += dz / d; hit = true;
      });
      // Tremplin à sens unique : le bout haut est un MUR pour qui arrive du mauvais côté (au sol) ; en l'air ou par le bas on passe
      const cell = S.world.cellOf(x, z);
      if (cell && cell.ramps.length) for (const rp of cell.ramps) {
        const px = x - rp.x, pz = z - rp.z, u = px * rp.dx + pz * rp.dz, vv = px * rp.dz - pz * rp.dx;
        if (Math.abs(vv) < rp.w / 2 + 0.6 && u > rp.len / 2 - 0.3 && u < rp.len / 2 + 0.9 + r && y < rp.h - 0.4) { nx += rp.dx; nz += rp.dz; hit = true; }
      }
      const tr = S.ramps && S.ramps.blockedAt(x, z, r, y);                     // camions-rampes : flancs et cabine
      if (tr) { nx += tr.nx; nz += tr.nz; hit = true; }
      if (!hit) return false;
      const l = Math.hypot(nx, nz) || 1; return { nx: nx / l, nz: nz / l };
    },
  };
  return W;
}
