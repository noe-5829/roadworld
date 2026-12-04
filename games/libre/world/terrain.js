// Relief final (relief naturel + routes + villes aplatis), pentes et couleur du sol. Fonctions pures de (x, z).
import { lerp, ss, noise2 } from './noise.js';
import { naturalHeight, climate, biomeAt, SEA } from './shape.js';
import { nearestRoad, roadHeight, roadAllowed, settlementNear, settlementWeight } from './roads.js';
import { lin, mix } from './builder.js';

/** Hauteur du sol (m) : ce que touchent les roues et les pieds. */
export function heightAt(x, z) {
  let h = naturalHeight(x, z);
  const r = nearestRoad(x, z);
  if (r.d < r.half + 24) {
    const k = (1 - ss(r.half + 2, r.half + 22, r.d)) * roadAllowed(x, z);
    if (k > 0) h = lerp(h, roadHeight(x, z), k);
  }
  const s = settlementNear(x, z);
  if (s) h = lerp(h, s.h, settlementWeight(x, z, s));
  return h;
}

/** Normale (unitaire) du relief, par différences finies, écrite dans out {x,y,z}. */
export function normalAt(x, z, out, e = 1.2) {
  const hx = heightAt(x + e, z) - heightAt(x - e, z), hz = heightAt(x, z + e) - heightAt(x, z - e);
  const l = Math.hypot(hx, 2 * e, hz);
  out.x = -hx / l; out.y = 2 * e / l; out.z = -hz / l;
  return out;
}

/** Biome en (x, z) tenant compte des villes (« plaine »). */
export function biomeOf(x, z, h = heightAt(x, z)) {
  const s = settlementNear(x, z);
  if (s && settlementWeight(x, z, s) > 0.6 && h > SEA + 0.5) return 'plains';
  return biomeAt(x, z, h);
}

const P = {
  plains: lin(0x78b552), forest: lin(0x4c9142), jungle: lin(0x2e8c3c), savanna: lin(0xb9ab55), taiga: lin(0x48795a),
  desert: lin(0xe0c47e), sand: lin(0xeadfa9), seabed: lin(0xb9ad84), snow: lin(0xf3f7fb), rock: lin(0x7f7b74), dirt: lin(0x8c6c48),
  bank: lin(0x7a7156), concrete: lin(0x8d9094), verge: lin(0x6f6a4d),
};
const _c = { t: 0, m: 0 };

/** Couleur (linéaire) du sol : continue entre biomes. ny = composante verticale de la normale. */
export function groundColor(x, z, h, ny, out) {
  climate(x, z, _c);
  const tt = _c.t - h * 0.0016, m = _c.m;
  let c = mix(P.plains, P.forest, ss(0.5, 0.62, m));
  const hot = ss(0.55, 0.68, tt);
  c = mix(c, P.savanna, hot * (1 - ss(0.5, 0.6, m)));
  c = mix(c, P.jungle, hot * ss(0.55, 0.7, m));
  c = mix(c, P.taiga, 1 - ss(0.30, 0.42, tt));
  c = mix(c, P.desert, hot * (1 - ss(0.40, 0.48, m)));
  c = mix(c, P.sand, 1 - ss(SEA + 0.5, SEA + 1.9, h));
  if (h < SEA) c = mix(c, P.seabed, ss(SEA, SEA - 3, h) * 0.9 + 0.1);
  const slope = 1 - ny;
  const rockF = Math.min(1, ss(0.22, 0.5, slope) + ss(55, 110, h) * 0.25);
  c = mix(c, P.rock, rockF);
  const snowF = Math.max(1 - ss(0.22, 0.31, tt), ss(78, 104, h)) * (1 - ss(0.55, 0.8, slope));
  c = mix(c, P.snow, snowF);
  const v = 0.93 + noise2(x * 0.08, z * 0.08, 5) * 0.14;           // légères taches
  out[0] = c[0] * v; out[1] = c[1] * v; out[2] = c[2] * v;
  // abords de route : herbe usée ; villes : sol bétonné
  const r = nearestRoad(x, z);
  if (r.d < r.half + 3.5) { const k = 1 - ss(r.half, r.half + 3.5, r.d); const a = mix(out, P.verge, k * 0.8 * roadAllowed(x, z)); out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; }
  const s = settlementNear(x, z);
  if (s) { const w = s.kind === 'city' ? ss(s.r0 + 10, s.r0 - 40, Math.hypot(x - s.x, z - s.z)) : ss(s.r0, s.r0 - 30, Math.hypot(x - s.x, z - s.z)) * 0.5; const a = mix(out, P.concrete, w); out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; }
  return out;
}
