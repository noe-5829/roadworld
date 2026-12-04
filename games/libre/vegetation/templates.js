// Modèles d'arbres, rochers et cactus (low-poly, couleurs de sommets). Fabriqués UNE fois, copiés dans chaque cellule.
// Règle de Noé : jamais d'arbres roses ou violets — les feuillages sont tous dans les verts, jaunes et ocres.
import { template, blob, cyl, box, lin, shade, mix } from '../world/builder.js';

const V = 3;                                              // variantes par espèce
const rnd = (i, k) => { const s = Math.sin((i + 1) * 91.7 + k * 17.3) * 43758.5453; return s - Math.floor(s); };
const pick = (arr, i, k) => arr[Math.floor(rnd(i, k) * arr.length) % arr.length];

const BARK = [lin(0x6b4a2f), lin(0x5d4129), lin(0x78553a)];
const OAK = [lin(0x4f9a3e), lin(0x5aa646), lin(0x438836), lin(0x6ab04a)];
const BIRCH_BARK = lin(0xe9e6dc), BIRCH = [lin(0x8fbf4f), lin(0xa5c75a), lin(0x7db046)];
const PINE = [lin(0x2f6b45), lin(0x2a6140), lin(0x37744b)];
const SNOWCAP = lin(0xe4edf2);
const ACACIA = [lin(0x93a23d), lin(0x86963a), lin(0xa0a844)];
const JUNGLE = [lin(0x1f7a34), lin(0x2a8e3c), lin(0x187030)];
const FROND = [lin(0x3fa04a), lin(0x4bb055), lin(0x35903f)];
const CACTUS = lin(0x58954c), ROCK = [lin(0x85817a), lin(0x7a766f), lin(0x908c84)], BUSH = [lin(0x4c8a3c), lin(0x5a9a46), lin(0x3f7a34)], DRY = lin(0x9a8a4a);

/** Renvoie { oak, birch, pine, snowpine, acacia, jungle, palm, cactus, bush, drybush, rock : [modèle × V] } ; chaque modèle a { n, pos, nor, col, r (rayon de collision), h }. */
export function makeTemplates() {
  const T = {};
  const make = (name, r, h, fn) => { T[name] = []; for (let i = 0; i < V; i++) { const t = template((b) => fn(b, i)); t.r = r; t.h = h; T[name].push(t); } };
  make('oak', 0.55, 7, (b, i) => {
    const bark = pick(BARK, i, 1), g = pick(OAK, i, 2), h = 2.6 + rnd(i, 3) * 1.2;
    cyl(b, 0, 0, 0, 0.42, 0.28, h, 5, bark);
    blob(b, 0, h + 1.6, 0, 3.2, 2.5, 3.2, g, i * 2 + 1);
    blob(b, 1.4, h + 0.7, 0.6, 2.1, 1.7, 2.1, shade(g, 0.94), i * 2 + 2);
  });
  make('birch', 0.4, 9, (b, i) => {
    const h = 5 + rnd(i, 4) * 1.5, g = pick(BIRCH, i, 5);
    cyl(b, 0, 0, 0, 0.26, 0.2, h, 5, BIRCH_BARK);
    for (let k = 0; k < 3; k++) box(b, 0, 0.8 + k * 1.5, 0, 0.5, 0.12, 0.5, lin(0x3a3a36));
    blob(b, 0, h + 1.2, 0, 1.9, 2.8, 1.9, g, i + 7, 0.14);
  });
  make('pine', 0.45, 10, (b, i) => {
    const g = pick(PINE, i, 6), s = 0.9 + rnd(i, 7) * 0.4;
    cyl(b, 0, 0, 0, 0.35, 0.25, 2.2, 4, pick(BARK, i, 8));
    cyl(b, 0, 1.6, 0, 2.7 * s, 0, 3.6, 6, g);
    cyl(b, 0, 3.6, 0, 2.1 * s, 0, 3.2, 6, shade(g, 1.06));
    cyl(b, 0, 5.5, 0, 1.4 * s, 0, 3.0, 6, shade(g, 1.12));
  });
  make('snowpine', 0.45, 10, (b, i) => {
    const g = pick(PINE, i, 9), s = 0.9 + rnd(i, 10) * 0.4;
    cyl(b, 0, 0, 0, 0.35, 0.25, 2.2, 4, pick(BARK, i, 8));
    cyl(b, 0, 1.6, 0, 2.7 * s, 0, 3.6, 6, mix(g, SNOWCAP, 0.45));
    cyl(b, 0, 3.6, 0, 2.1 * s, 0, 3.2, 6, mix(g, SNOWCAP, 0.6));
    cyl(b, 0, 5.5, 0, 1.4 * s, 0, 3.0, 6, SNOWCAP);
  });
  make('acacia', 0.4, 6, (b, i) => {
    const h = 3.6 + rnd(i, 11) * 1.4, g = pick(ACACIA, i, 12);
    cyl(b, 0, 0, 0, 0.3, 0.2, h, 5, lin(0x7a5a3a));
    blob(b, 0, h + 0.5, 0, 4.4, 1.0, 4.4, g, i + 3, 0.12);
  });
  make('jungle', 0.7, 14, (b, i) => {
    const h = 6 + rnd(i, 13) * 3, g = pick(JUNGLE, i, 14);
    cyl(b, 0, 0, 0, 0.6, 0.38, h, 6, lin(0x5f4630));
    blob(b, 0, h + 2.2, 0, 4.2, 3.1, 4.2, g, i + 5);
    blob(b, 2.6, h + 0.6, 1, 2.6, 2.1, 2.6, shade(g, 1.08), i + 6);
    blob(b, -2.2, h + 1.0, -1.4, 2.4, 2.0, 2.4, shade(g, 0.92), i + 8);
  });
  make('palm', 0.3, 9, (b, i) => {
    const h = 5.5 + rnd(i, 15) * 2, lean = 0.5 + rnd(i, 16) * 0.5, tr = lin(0x9d7d55);
    cyl(b, 0, 0, 0, 0.26, 0.2, h * 0.5, 5, tr);
    cyl(b, lean * 0.4, h * 0.5, 0, 0.2, 0.16, h * 0.5, 5, tr);
    const tx = lean * 0.8, ty = h;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.2832, c = Math.cos(a), s = Math.sin(a), g = FROND[k % 3];
      b.tri(tx, ty, 0, tx + c * 3.4 - s * 0.55, ty - 1.0, s * 3.4 + c * 0.55, tx + c * 3.4 + s * 0.55, ty - 1.0, s * 3.4 - c * 0.55, g);
      b.tri(tx, ty, 0, tx + c * 3.4 + s * 0.55, ty - 1.0, s * 3.4 - c * 0.55, tx + c * 3.4 - s * 0.55, ty - 1.0, s * 3.4 + c * 0.55, shade(g, 0.8));
    }
  });
  make('cactus', 0.5, 4, (b, i) => {
    const h = 2.2 + rnd(i, 17) * 1.8;
    cyl(b, 0, 0, 0, 0.36, 0.3, h, 6, CACTUS);
    cyl(b, 0.9, h * 0.45, 0, 0.2, 0.18, 1.2, 5, CACTUS); cyl(b, 0.55, h * 0.45, 0, 0.2, 0.2, 0.6, 5, CACTUS);
    if (i !== 1) { cyl(b, -0.85, h * 0.6, 0, 0.18, 0.16, 1.0, 5, CACTUS); cyl(b, -0.5, h * 0.6, 0, 0.18, 0.18, 0.5, 5, CACTUS); }
  });
  make('bush', 0, 1.4, (b, i) => blob(b, 0, 0.55, 0, 1.2 + rnd(i, 18) * 0.5, 0.85, 1.2, pick(BUSH, i, 19), i + 20, 0.2));
  make('drybush', 0, 1.0, (b, i) => blob(b, 0, 0.4, 0, 1.0 + rnd(i, 21) * 0.4, 0.6, 1.0, shade(DRY, 0.9 + rnd(i, 22) * 0.2), i + 30, 0.25));
  make('rock', 1.2, 2, (b, i) => {
    const g = pick(ROCK, i, 23), s = 1 + rnd(i, 24) * 1.2;
    blob(b, 0, 0.5 * s, 0, 1.6 * s, 1.0 * s, 1.3 * s, g, i + 40, 0.3);
    if (i !== 0) blob(b, 1.3 * s, 0.3 * s, 0.5, 0.9 * s, 0.6 * s, 0.8 * s, shade(g, 1.08), i + 50, 0.3);
  });
  T.rock.forEach((t, i) => { t.r = 1.4 + i * 0.4; });
  return T;
}
