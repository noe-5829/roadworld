// Villageois : des habitants qui marchent sur les trottoirs des villages et des villes quand on s'en approche (common/people, foule instanciée : très peu d'appels de rendu).
// Ils font des allers-retours le long des rues, s'arrêtent de temps en temps. Rien ne leur fait de mal. Ils disparaissent quand on s'éloigne.
import { createCrowd } from '../../common/people/index.js';
import { createVehicle, createTrafficPicker } from '../../common/vehicles/index.js';
import { settlementAt, heightAt, roadX, roadZ, HWY_HALF, S } from '../../common/world/index.js';

const CITY_P = 60;         // pas des rues d’une ville (common/world/cities : P)
// La rue centrale est la grande route, qui serpente : on la suit. Les autres rues de ville sont droites.
function street(s, vertical, line, z) {
  if (line !== 0) return (vertical ? s.x : s.z) + line;
  return vertical ? roadX(Math.round(s.x / S), z) : roadZ(Math.round(s.z / S), z);       // z = coordonnée le long de la rue
}

export function createVillagers(ctx) {
  const maxPeople = Math.max(6, Math.min(36, Math.round((ctx.perf.tier.maxPeople || 16) * 1.5)));
  const crowd = createCrowd(ctx, { max: maxPeople, style: 'lowpoly' });
  const folk = new Map();            // clé « i,j » du lieu → { s, list: [personne] }
  let scanT = 0, picker = null;
  const maxParked = Math.max(2, Math.min(10, Math.round((ctx.perf.tier.maxCars || 8) * 0.7)));
  let parkedCount = 0;
  const rnd = Math.random;

  function spawn(s) {
    const city = s.kind === 'city', n = Math.round((city ? 16 : 5) + rnd() * (city ? 6 : 3)), list = [];
    for (let k = 0; k < n; k++) {
      const vertical = rnd() < 0.5, line = city ? Math.floor(rnd() * 5 - 2) * CITY_P : 0, side = rnd() < 0.5 ? -1 : 1;
      const ext = city ? 230 : 55, a = (rnd() * 2 - 1) * ext, off = side * (HWY_HALF + 2.6 + rnd() * 1.2);
      const id = crowd.add({ x: 0, y: -999, z: 0, yaw: 0, speed: 0 });
      if (id < 0) break;
      list.push({ id, s, vertical, line, off, t: a, dir: rnd() < 0.5 ? -1 : 1, ext, speed: 1.1 + rnd() * 0.6, pause: rnd() * 4, c: vertical ? s.z : s.x });
    }
    // voitures garées le long du trottoir (immobiles, avec collision)
    let sd = (s.seed | 0) + 12345; const prnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // même emplacement à chaque visite
    const parked = [], np = Math.min(city ? 7 : 3, maxParked - parkedCount);
    if (!picker) picker = createTrafficPicker({ originals: true });
    for (let k = 0; k < np; k++) {
      const vertical = prnd() < 0.5, side = prnd() < 0.5 ? -1 : 1, a = (prnd() * 2 - 1) * (city ? 200 : 45);
      // les deux grandes routes serpentent : on se gare le long de leur vrai tracé (les rues à ±60 et ±120 n’en sont pas)
      const i = Math.round(s.x / S), j = Math.round(s.z / S), bord = side * (HWY_HALF - 1.1);
      const x = vertical ? roadX(i, s.z + a) + bord : s.x + a, z = vertical ? s.z + a : roadZ(j, s.x + a) + bord;
      if (Math.abs(vertical ? z - roadZ(j, x) : x - roadX(i, z)) < 14) continue;          // pas au carrefour
      if (parked.some((c) => Math.hypot(c.x - x, c.z - z) < 12)) continue;                // pas l’une dans l’autre
      const yaw = vertical ? Math.atan2(roadX(i, z + 3) - roadX(i, z - 3), 6) : Math.atan2(6, roadZ(j, x + 3) - roadZ(j, x - 3));
      try {
        const pk = picker.next(), v = createVehicle(ctx, { model: pk.model, style: 'lowpoly', color: pk.color, physics: 'realistic', detail: 'low', collide: false });   // garées : bloquées par blocked(), hors du registre des collisions
        v.group.position.set(x, heightAt(x, z), z); v.group.rotation.y = yaw + (prnd() < 0.5 ? 0 : Math.PI);
        v.setHeadlights && v.setHeadlights(false); ctx.scene.add(v.group); parked.push({ v, x, z }); parkedCount++;
      } catch (e) { break; }
    }
    return { s, list, parked };
  }
  function drop(g) { for (const p of g.list) crowd.remove(p.id); for (const c of g.parked) { ctx.scene.remove(c.v.group); c.v.dispose && c.v.dispose(); parkedCount--; } }

  return {
    group: crowd.group,
    /** Collision avec les voitures garées (cercle de 2,3 m). */
    blocked(x, z, r) { for (const g of folk.values()) for (const c of g.parked) { const d = r + 2.3; if ((c.x - x) ** 2 + (c.z - z) ** 2 < d * d) return true; } return false; },
    /** px, pz : position du joueur. */
    update(dt, px, pz) {
      scanT -= dt;
      if (scanT <= 0) {
        scanT = 1;
        const i0 = Math.round(px / S), j0 = Math.round(pz / S);
        const seen = new Set();
        for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
          const s = settlementAt(i, j); if (!s) continue;
          const key = i + ',' + j, d = Math.hypot(px - s.x, pz - s.z), reach = (s.kind === 'city' ? 300 : 120) + 60;
          if (d < reach) { seen.add(key); if (!folk.has(key)) folk.set(key, spawn(s)); }
        }
        for (const [key, g] of folk) if (!seen.has(key) && Math.hypot(px - g.s.x, pz - g.s.z) > (g.s.kind === 'city' ? 420 : 200)) { drop(g); folk.delete(key); }
      }
      for (const g of folk.values()) for (const p of g.list) {
        if (p.pause > 0) { p.pause -= dt; }
        else {
          p.t += p.dir * p.speed * dt;
          if (Math.abs(p.t) > p.ext) { p.t = Math.sign(p.t) * p.ext; p.dir = -p.dir; p.pause = 1 + rnd() * 3; }
          else if (rnd() < dt * 0.01) p.pause = 2 + rnd() * 5;
        }
        const along = p.c + p.t, across = street(p.s, p.vertical, p.line, along) + p.off;
        const x = p.vertical ? across : along, z = p.vertical ? along : across;
        const moving = p.pause <= 0;
        const fx = p.vertical ? 0 : p.dir, fz = p.vertical ? p.dir : 0;
        crowd.set(p.id, x, heightAt(x, z) + 0.05, z, Math.atan2(-fx, -fz), moving ? p.speed : 0);
      }
      crowd.update(dt);
    },
  };
}
