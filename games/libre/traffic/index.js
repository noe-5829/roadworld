// Trafic : des voitures du module 4 (createVehicle, detail 'low', jamais le modèle ni la couleur du joueur) roulent à droite sur les
// grandes routes autour du joueur. Pilotage simple (cap vers un point devant, vitesse régulée, distance de sécurité).
// Le nombre de voitures suit ctx.perf.tier.maxCars × le facteur d'allègement (thin) : si le jeu rame, on retire des voitures.
import { createVehicle, createTrafficPicker } from '../../../common/vehicles/index.js';
import { redAhead } from '../../../common/world/city-lights.js';
import { LANE_HALF, S, isHwy, roadAllowed, roadTangent, roadX, roadZ } from '../../../common/world/index.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const tt = { x: 0, z: 0 };

export function createTraffic(ctx, world) {
  const vworld = world.vehicleWorld({ solid: false });
  const cars = [];
  let picker = null, thin = 1, spawnT = 1, player = null;
  const api = {
    cars,
    setThin(k) { thin = k; },
    setPlayer(model, color) { picker = createTrafficPicker({ player: { model, color }, originals: true }); },
    get count() { return cars.length; },
  };

  const pointAt = (c, t, out) => {                    // point de la voie de la voiture c à l'abscisse t
    roadTangent(c.vertical, c.idx, t, tt);
    const wx = c.vertical ? roadX(c.idx, t) : t, wz = c.vertical ? t : roadZ(c.idx, t), k = -c.dir * LANE_HALF * 0.55;
    out.x = wx + tt.z * k; out.z = wz - tt.x * k; return out;
  };
  const P = { x: 0, z: 0 };

  function spawn(px, pz) {
    if (!picker) return;
    const vertical = Math.random() < 0.5, base = Math.round((vertical ? px : pz) / S) + (Math.random() < 0.5 ? -1 : 0) + (Math.random() < 0.5 ? 0 : 1);
    if (!isHwy(base)) return;
    const dir = Math.random() < 0.5 ? 1 : -1, along = (vertical ? pz : px) + (Math.random() < 0.5 ? -1 : 1) * (130 + Math.random() * 190);
    const c = { vertical, idx: base, dir, t: along, v: null, want: 13 + Math.random() * 9 };
    pointAt(c, along, P);
    if (roadAllowed(P.x, P.z) < 0.97 || Math.hypot(P.x - px, P.z - pz) < 110) return;
    for (const o of cars) if (Math.hypot(o.v.state.x - P.x, o.v.state.z - P.z) < 30) return;
    const pick = picker.next();
    const v = createVehicle(ctx, { model: pick.model, style: 'lowpoly', color: pick.color, physics: 'realistic', detail: 'low', world: vworld });
    v.damageScale = 0.4;
    roadTangent(vertical, base, along, tt);
    v.place(P.x, P.z, Math.atan2(-tt.x * dir, -tt.z * dir), world.groundAt(P.x, P.z));
    v.state.speed = c.want * 0.8;
    v.setHeadlights(false);
    ctx.scene.add(v.group); c.v = v; cars.push(c);
  }
  const remove = (i) => { const c = cars[i]; ctx.scene.remove(c.v.group); c.v.dispose && c.v.dispose(); cars.splice(i, 1); };

  /** pl : voiture du joueur { state, ram } ; night : 0..1. */
  api.update = (dt, pl, night) => {
    player = pl;
    const tier = ctx.perf.tier, target = Math.max(0, Math.round(Math.min(tier.maxCars || 6, 10) * thin)), ps = pl.state;
    const far = Math.min(520, tier.viewDistance * 0.9);
    for (let i = cars.length - 1; i >= 0; i--) {                      // trop loin, route finie, ou trop nombreux : on retire
      const s = cars[i].v.state, d = Math.hypot(s.x - ps.x, s.z - ps.z);
      if (cars[i].wreckT > 25 || d > far || roadAllowed(s.x, s.z) < 0.9 || cars.length > target + 1) remove(i);   // une épave reste 25 s (flammes) puis disparaît
    }
    spawnT -= dt;
    if (spawnT <= 0) { spawnT = 0.6; if (cars.length < target) spawn(ps.x, ps.z); }
    for (const c of cars) {
      const s = c.v.state, d2 = Math.hypot(s.x - ps.x, s.z - ps.z);
      if (c.v.destroyed) {                                              // voiture détruite : explosion déjà jouée par le module véhicules, aucun argent versé ; elle freine et ne repart plus
        c.wreckT = (c.wreckT || 0) + dt;
        c.v.step(dt, { throttle: 0, steer: 0, brake: 1, handbrake: true, nitro: false, jump: false });
        c.v.setHeadlights(false);
      } else {
        c.t = c.vertical ? s.z : s.x;
        pointAt(c, c.t + c.dir * (8 + Math.abs(s.speed) * 0.5), P);
        const want = Math.atan2(-(P.x - s.x), -(P.z - s.z)), err = wrap(want - s.yaw);
        // distance de sécurité : on regarde devant (autres voitures et joueur)
        const hx = -Math.sin(s.yaw), hz = -Math.cos(s.yaw);
        let gap = 1e9;
        const look = (ox, oz) => { const dx = ox - s.x, dz = oz - s.z, f = dx * hx + dz * hz, l = Math.abs(-dx * hz + dz * hx); if (f > 0 && l < 3 && f < gap) gap = f; };
        for (const o of cars) if (o !== c) look(o.v.state.x, o.v.state.z);
        look(ps.x, ps.z);
        let tv = c.want * thinSpeed(d2); if (gap < 28) tv = Math.min(tv, Math.max(0, (gap - 8) * 0.6));
        const red = redAhead(s.x, s.z, hx, hz, Math.abs(s.speed));        // feux des villes : arrêt quelques mètres avant le poteau
        if (red < Infinity) tv = Math.min(tv, Math.max(0, (red - 3.5) * 0.55));
        const diff = tv - s.speed;
        c.v.step(dt, { throttle: diff > 0 ? Math.min(1, diff * 0.3) : 0, steer: Math.max(-1, Math.min(1, -err * 1.8)), brake: red < 7 && s.speed > 0.3 ? 0.7 : diff < -1.5 ? Math.min(1, -diff * 0.15) : 0, handbrake: red < 7 && Math.abs(s.speed) <= 0.3, nitro: false, jump: false });
        c.v.setHeadlights(night > 0.45);
      }
      // choc avec la voiture du joueur : deux disques de 1,9 m
      const dx = ps.x - s.x, dz = ps.z - s.z, dd = Math.hypot(dx, dz);
      if (dd < 3.8 && dd > 0.01) {
        const nx = dx / dd, nz = dz / dd, rel = (ps.vx - s.vx) * -nx + (ps.vz - s.vz) * -nz;
        if (rel > 1) { const pt = { x: s.x + nx * 1.9, y: s.y + 0.6, z: s.z + nz * 1.9 }; pl.ram(c.v, pt, { x: nx, y: 0, z: nz }, rel); }
        const push = (3.8 - dd) * 0.5; ps.x += nx * push; ps.z += nz * push; s.x -= nx * push; s.z -= nz * push;
      }
    }
  };
  const thinSpeed = () => 1;
  api.dispose = () => { while (cars.length) remove(cars.length - 1); };
  return api;
}
