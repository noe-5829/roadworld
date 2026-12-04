// Forme naturelle du monde : relief, rivières, climat, biomes. Fonctions pures de (x, z), en mètres.
import { fbm, ridged, ss, clamp, lerp } from './noise.js';

export const SEA = 0;                       // niveau de l'eau (m)
export const BIOMES = ['ocean', 'beach', 'plains', 'forest', 'birch', 'taiga', 'desert', 'savanna', 'jungle', 'snow'];
export const BIOME_FR = { ocean: 'Lac', beach: 'Plage', plains: 'Plaine', forest: 'Forêt', birch: 'Bois de bouleaux', taiga: 'Taïga', desert: 'Désert', savanna: 'Savane', jungle: 'Jungle', snow: 'Montagnes enneigées' };

const cont = (x, z) => fbm(x * 0.0009, z * 0.0009, 1, 4);                       // continents / lacs (≈ 1,1 km)
const mountMask = (x, z) => ss(0.52, 0.70, fbm(x * 0.0007 + 9, z * 0.0007 - 4, 3, 3));
const riverNoise = (x, z) => Math.abs(fbm(x * 0.0011 + 50, z * 0.0011 + 70, 5, 3) - 0.5);

/** Relief naturel (sans routes ni villes), avec rivières creusées. */
export function naturalHeight(x, z) {
  const c = cont(x, z), mm = mountMask(x, z);
  const hills = fbm(x * 0.004, z * 0.004, 2, 4);
  let h = (c - 0.38) * 70 + (hills - 0.5) * 22;
  if (mm > 0) h += mm * (ridged(x * 0.0022, z * 0.0022, 4, 5) * 210 + 18);
  // rivières : sillon étroit, absent en haute montagne
  const rk = (1 - ss(0.0, 0.016, riverNoise(x, z))) * (1 - ss(18, 55, h)) * ss(-12, 2, h + 8);
  if (rk > 0) h = lerp(h, -2.6, rk * 0.97);
  return h;
}

/** Hauteur « de route » : relief très lissé, jamais sous 1,4 m. Les routes suivent cette courbe. */
export function smoothHeight(x, z) {
  const c = cont(x, z), mm = mountMask(x, z);
  const h = (c - 0.38) * 70 + mm * (ridged(x * 0.0022, z * 0.0022, 4, 1) * 120 + 18);
  return Math.max(1.4, h * 0.85 + 1.5);
}

/** 1 là où une route peut exister, 0 en montagne et sur les grands lacs (la route s'efface en douceur). */
export function roadAllowed(x, z) {
  return (1 - ss(0.40, 0.55, mountMask(x, z))) * ss(0.29, 0.35, cont(x, z));
}

/** Climat : t = chaleur 0..1, m = humidité 0..1. */
export function climate(x, z, out) {
  out.t = fbm(x * 0.00045 + 200, z * 0.00045 + 100, 7, 3);
  out.m = fbm(x * 0.0006 - 80, z * 0.0006 + 300, 8, 3);
  return out;
}

const _c = { t: 0, m: 0 };
/** Biome (nom) selon la hauteur h et le climat. */
export function biomeAt(x, z, h) {
  if (h < SEA - 0.2) return 'ocean';
  climate(x, z, _c);
  const t = _c.t - h * 0.0016, m = _c.m;                 // l'altitude refroidit
  if (h < SEA + 1.3) return 'beach';
  if (h > 95 || t < 0.28) return 'snow';
  if (t < 0.40) return 'taiga';
  if (t > 0.62) return m < 0.42 ? 'desert' : m < 0.56 ? 'savanna' : 'jungle';
  if (m > 0.55) return m > 0.66 && fbm(x * 0.003, z * 0.003, 12, 2) > 0.5 ? 'birch' : 'forest';
  if (m > 0.47 && fbm(x * 0.002, z * 0.002, 13, 2) > 0.62) return 'birch';
  return 'plains';
}
