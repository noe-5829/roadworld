// Villageois : des habitants qui marchent sur les trottoirs des villages et des villes quand on s'en approche (common/people, foule instanciée : très peu d'appels de rendu).
// Ils font des allers-retours le long des rues, s'arrêtent de temps en temps. Rien ne leur fait de mal. Ils disparaissent quand on s'éloigne.
import { createCrowd } from '../../common/people/index.js';
import { settlementAt, heightAt, HWY_HALF, S } from '../../common/world/index.js';

const CITY_P = 60;         // pas des rues d’une ville (common/world/cities : P)
export function createVillagers(ctx) {
  const maxPeople = Math.max(6, Math.min(36, Math.round((ctx.perf.tier.maxPeople || 16) * 1.5)));
  const crowd = createCrowd(ctx, { max: maxPeople, style: 'lowpoly' });
  const folk = new Map();            // clé « i,j » du lieu → { s, list: [personne] }
  let scanT = 0;
  const rnd = Math.random;

  function spawn(s) {
    const city = s.kind === 'city', n = Math.round((city ? 16 : 5) + rnd() * (city ? 6 : 3)), list = [];
    for (let k = 0; k < n; k++) {
      const vertical = rnd() < 0.5, line = city ? Math.floor(rnd() * 5 - 2) * CITY_P : 0, side = rnd() < 0.5 ? -1 : 1;
      const ext = city ? 230 : 55, a = (rnd() * 2 - 1) * ext, fixed = (vertical ? s.x : s.z) + line + side * (HWY_HALF + 2.6 + rnd() * 1.2);
      const id = crowd.add({ x: 0, y: -999, z: 0, yaw: 0, speed: 0 });
      if (id < 0) break;
      list.push({ id, vertical, fixed, t: a, dir: rnd() < 0.5 ? -1 : 1, ext, speed: 1.1 + rnd() * 0.6, pause: rnd() * 4, c: vertical ? s.z : s.x });
    }
    return { s, list };
  }
  function drop(g) { for (const p of g.list) crowd.remove(p.id); }

  return {
    group: crowd.group,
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
        const x = p.vertical ? p.fixed : p.c + p.t, z = p.vertical ? p.c + p.t : p.fixed;
        const moving = p.pause <= 0;
        const fx = p.vertical ? 0 : p.dir, fz = p.vertical ? p.dir : 0;
        crowd.set(p.id, x, heightAt(x, z) + 0.05, z, Math.atan2(-fx, -fz), moving ? p.speed : 0);
      }
      crowd.update(dt);
    },
  };
}
