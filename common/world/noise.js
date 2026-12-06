// Bruit déterministe (sans état) : tout le monde de Libre se calcule à partir de (x, z), jamais de tableau stocké.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export let SEED = 0;
/** Graine du monde (0 = la carte d'origine). À appeler UNE fois, avant tout calcul : une seule carte par page. */
export function setWorldSeed(s) { SEED = Math.imul(s | 0, 40503); }

/** Hachage entier → [0,1). */
export function hash2(ix, iz, seed = 0) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul((seed | 0) + 0x9e3779b9 + SEED, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Bruit de valeur lissé, [0,1]. */
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Bruit fractal, normalisé dans [0,1]. */
export function fbm(x, z, seed = 0, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, z, seed + i * 17); n += a; x = x * 2.03 + 11.7; z = z * 2.03 - 5.3; a *= 0.5; }
  return s / n;
}

/** Crêtes (montagnes) : 0..1, arêtes vives. */
export function ridged(x, z, seed = 0, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { const r = 1 - Math.abs(noise2(x, z, seed + i * 31) * 2 - 1); s += a * r * r; n += a; x = x * 2.1 + 3.1; z = z * 2.1 + 7.9; a *= 0.5; }
  return s / n;
}

/** Petit générateur pseudo-aléatoire (mulberry32), pour les choix par cellule. */
export function rng(seed) {
  let t = seed >>> 0;
  return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
