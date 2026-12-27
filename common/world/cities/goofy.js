// VILLE DE GOOFY portée dans le monde commun : même plan (avenue centrale, 7 rues nord-sud, rues est-ouest tous les 80 m, îlots de 64 m, 4 lots par îlot),
// mêmes bâtiments (tours à socle et couronne, immeubles, commerces à enseigne néon, parcs, lampadaires, climatiseurs sur les toits) et mêmes couleurs.
// Construits en code dans la cellule (aucun fichier) ; les fenêtres sont des bandes dans le maillage « fenêtres » (sombres le jour, allumées la nuit).
// Adaptations : plan aligné sur les axes (le quadrillage de routes du monde commun l'est) ; les deux grandes routes qui se croisent au centre sont l'avenue et la rue est-ouest.
import { mulberry32, clamp, B_PLAINS } from '../relief.js';
import { nearestRoad } from '../roads.js';
import { box, lin } from '../builder.js';
import { lightPoles } from '../city-lights.js';
import { openSpace } from './open-space.js';

const G = (c) => [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];      // couleurs de Goofy (sans gamma) → linéaire
const WALL = [[0.8, 0.76, 0.7], [0.66, 0.7, 0.76], [0.74, 0.52, 0.44], [0.6, 0.64, 0.62], [0.86, 0.84, 0.76], [0.55, 0.58, 0.66]].map(G);
const GLASS = [[0.34, 0.56, 0.72], [0.3, 0.52, 0.58], [0.42, 0.5, 0.66]].map(G);
const NEON = [[1, 0.25, 0.4], [0.2, 0.9, 1], [1, 0.85, 0.2], [0.7, 0.35, 1]].map(G);
const ASPH = G([0.15, 0.16, 0.17]), SIDE = G([0.45, 0.45, 0.43]), GRASS = G([0.26, 0.5, 0.2]), WHITE = G([0.85, 0.85, 0.82]), YEL = G([0.9, 0.7, 0.15]), POLE = G([0.2, 0.22, 0.25]);
const WIN_LIT = [1.6, 1.35, 0.9], WIN_DARK = [0.5, 0.62, 0.8];
const US = [-260, -180, -100, 100, 180, 260], VS = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360];
export const CITY_HU = 360, CITY_HV = 372;

const shadeC = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** Dessine la ville s (centre s.x, s.z, hauteur s.h) dans la cellule env : seuls les éléments dont le centre est dans la cellule. */
export function goofyCity(env, s) {
  const { b, win, x0, z0, cell } = env, y = s.h;
  // cellules lointaines (env.far) : seulement les volumes des immeubles, pour que la ville se voie de loin au lieu de surgir d'un coup.
  // Volumes rentrés de 25 cm : quand la cellule détaillée est là, la silhouette (abaissée de 1,4 m) reste cachée dedans, sans scintillement.
  const far = !!env.far, I = far ? 0.25 : 0;
  const rng = mulberry32((s.seed * 2654435761) >>> 0);
  const inC = (x, z) => x >= x0 && x < x0 + cell && z >= z0 && z < z0 + cell;
  const near = (x, z, m) => x > x0 - m && x < x0 + cell + m && z > z0 - m && z < z0 + cell + m;
  const L = (x, z) => [x - x0, z - z0];
  const flat = (cx, cz, w, d, off, col) => {                                 // dalle à plat, découpée en carrés de 64 m au plus (pas de souci de cellule)
    if (!near(cx, cz, w / 2 + d / 2 + 2)) return;
    const [lx, lz] = L(cx, cz), yy = y + off;
    b.quadOut([lx - w / 2, yy, lz + d / 2], [lx + w / 2, yy, lz + d / 2], [lx + w / 2, yy, lz - d / 2], [lx - w / 2, yy, lz - d / 2], col, [lx, yy - 5, lz]);
  };
  // poteaux des feux (dessinés par city-lights.js) : seulement leur collision ici
  if (!far) for (const p of lightPoles(s)) if (inC(p.x, p.z)) env.circles.push(p.x, p.z, 0.2, y + 3.4);
  // 1) rues et marquages (ils ne sont dessinés que dans les cellules qu'ils touchent : un test par rue)
  if (!far) {
  for (const v of VS) { if (near(s.x, s.z + v, CITY_HU + 20)) { for (const [a, e] of [[-340, -28], [28, 340]]) { const cx = s.x + (a + e) / 2; if (near(cx, s.z + v, (e - a) / 2 + 12)) flat(cx, s.z + v, e - a, 16, 0.1, ASPH); } } }
  for (const u of US) for (let j = 0; j < VS.length - 1; j++) { const cz = s.z + (VS[j] + VS[j + 1]) / 2; flat(s.x + u, cz, 16, VS[j + 1] - VS[j] - 16, 0.1, ASPH); }
  for (const u of US) for (let j = 0; j < VS.length - 1; j++) for (let t = VS[j] + 14; t < VS[j + 1] - 18; t += 12) if (inC(s.x + u, s.z + t + 3)) flat(s.x + u, s.z + t + 3, 0.3, 6, 0.14, YEL);
  }
  // 2) îlots
  const doLamp = (u, v) => {
    const wx = s.x + u, wz = s.z + v;
    if (!inC(wx, wz) || nearestRoad(wx, wz).d < 7) return;                  // pas de poteau au milieu d'une grande route qui serpente
    const [lx, lz] = L(wx, wz);
    box(b, lx, y + 0.2, lz, 0.2, 6, 0.2, POLE);
    box(b, lx, y + 6.2, lz, 1, 0.25, 0.4, G([1, 0.85, 0.5]));
    env.circles.push(wx, wz, 0.35, y + 6);
  };
  const windows = (cx, cz, hw, hd, ya, yb, lit) => {                          // bandes de fenêtres sur les 4 faces, un étage sur 3,6 m
    const step = far ? 7.2 : 3.6, high = far ? 3.2 : 1.6;                     // au loin : deux fois moins de bandes, deux fois plus hautes (même aspect)
    const fl = Math.max(1, Math.floor((yb - ya) / step)), col = lit ? WIN_LIT : WIN_DARK;
    for (let f = 0; f < fl; f++) {
      const y0 = ya + 1.2 + f * step, y1 = y0 + high, ins = [cx, y0, cz];
      if (y1 > yb - 0.4) break;
      const c = lit && ((f * 7 + Math.floor(cx)) & 3) === 0 ? WIN_DARK : col;
      win.quadOut([cx - hw + 1, y0, cz + hd + 0.06], [cx + hw - 1, y0, cz + hd + 0.06], [cx + hw - 1, y1, cz + hd + 0.06], [cx - hw + 1, y1, cz + hd + 0.06], c, ins);
      win.quadOut([cx + hw - 1, y0, cz - hd - 0.06], [cx - hw + 1, y0, cz - hd - 0.06], [cx - hw + 1, y1, cz - hd - 0.06], [cx + hw - 1, y1, cz - hd - 0.06], c, ins);
      win.quadOut([cx + hw + 0.06, y0, cz + hd - 1], [cx + hw + 0.06, y0, cz - hd + 1], [cx + hw + 0.06, y1, cz - hd + 1], [cx + hw + 0.06, y1, cz + hd - 1], c, ins);
      win.quadOut([cx - hw - 0.06, y0, cz - hd + 1], [cx - hw - 0.06, y0, cz + hd - 1], [cx - hw - 0.06, y1, cz + hd - 1], [cx - hw - 0.06, y1, cz - hd + 1], c, ins);
    }
  };
  const lot = (cu, cv, cf, sv) => {
    const wx = s.x + cu, wz = s.z + cv, rr = rng(), col = WALL[rng() * 6 | 0], tw0 = rng(), tw1 = rng(), tw2 = rng(), tw3 = rng(), ac = rng(), neon = NEON[rng() * 4 | 0], gl = GLASS[rng() * 3 | 0];
    if (nearestRoad(wx, wz).d < 32 || nearestRoad(wx + 14, wz + 14).d < 18 || nearestRoad(wx - 14, wz - 14).d < 18) return false;    // une grande route passe ici : pas d'immeuble (voir open-space.js)
    if (!inC(wx, wz)) return true;
    const [lx, lz] = L(wx, wz);
    if (rr < 0.1) {                                                            // parc
      if (far) return true;
      flat(wx, wz, 28, 28, 0.28, GRASS);
      for (let i = 0; i < 6; i++) {
        const tx = wx + (tw0 + i * 0.37 % 1 - 0.5) * 24, tz = wz + (((tw1 * (i + 3)) % 1) - 0.5) * 24, sc = 0.8 + ((tw2 * (i + 1)) % 1) * 0.6;
        if (env.G && env.G.oak) { env.b.add(env.G.oak, tx - x0, y + 0.24, tz - z0, i * 1.7, sc, sc, [0.9 + (i % 3) * 0.1, 1, 0.9]); env.circles.push(tx, tz, 0.55 * sc + 0.1, y + 0.24 + 9 * sc); }
      }
      return true;
    }
    let top;
    if (cf > 0.3 && rr < 0.22 + cf * 0.5) {                                    // tour : socle, fût vitré, couronne, antenne
      const H = 45 + cf * 95 * (0.4 + tw0 * 0.6), pod = 9 + tw1 * 5, tw = 8 + tw2 * 2;
      box(b, lx, y, lz, 27 - 2 * I, pod, 27 - 2 * I, col);
      windows(lx, lz, 13.5 - I, 13.5 - I, y, y + pod, tw3 < 0.5);
      box(b, lx, y + pod - 1, lz, (tw + 2.5 - I) * 2, H - pod + 1, (tw + 2.5 - I) * 2, gl);
      windows(lx, lz, tw + 2.5 - I, tw + 2.5 - I, y + pod, y + H, tw3 < 0.5);
      box(b, lx, y + H - 1, lz, (tw - 1 - I) * 2, H * 0.12 + 1, (tw - 1 - I) * 2, gl);
      if (!far) box(b, lx, y + H * 1.12, lz, 0.4, 10 + ac * 14, 0.4, [0.45, 0.45, 0.48]);
      env.boxes.push(wx, wz, 13.5, 13.5, y + pod);
      env.boxes.push(wx, wz, tw + 2.5, tw + 2.5, y + H);
      top = y + pod;
    } else if (rr < 0.78) {                                                    // immeuble
      const H = 14 + tw0 * 26 * (0.5 + cf), w = 11.5 + tw1 * 2;
      box(b, lx, y, lz, (w - I) * 2, H, (w - I) * 2, col);
      windows(lx, lz, w - I, w - I, y, y + H, tw3 < 0.5);
      env.boxes.push(wx, wz, w, w, y + H);
      top = y + H;
    } else {                                                                   // commerce avec enseigne néon
      const H = 7 + tw0 * 5;
      box(b, lx, y, lz, 27 - 2 * I, H, 27 - 2 * I, col);
      windows(lx, lz, 13.5 - I, 13.5 - I, y, y + H, true);
      const zf = lz + sv * (13.8 - 2 * I);
      win.quadOut([lx - 4, y + 4, zf], [lx + 4, y + 4, zf], [lx + 4, y + 5.6, zf], [lx - 4, y + 5.6, zf], neon, [lx, y + 4, zf - sv * 6]);
      win.quadOut([lx + 4, y + 4, zf], [lx - 4, y + 4, zf], [lx - 4, y + 5.6, zf], [lx + 4, y + 5.6, zf], neon, [lx, y + 4, zf + sv * 6]);
      env.boxes.push(wx, wz, 13.5, 13.5, y + H);
      top = y + H;
    }
    for (let i = 0; i < 2 && !far; i++) box(b, lx + (tw1 * (i + 1) % 1 - 0.5) * 12, top, lz + (tw2 * (i + 2) % 1 - 0.5) * 12, 2.4, 1.4, 2.4, [0.2, 0.21, 0.22]);   // climatiseurs
    return true;
  };
  const open = far ? null : openSpace(env, s);
  for (const side of [-1, 1]) for (let n = 0; n < 4; n++) for (let r = -4; r <= 4; r++) {
    const bu = side * (60 + 80 * n), bv = 80 * r, cf = 1 - clamp(Math.hypot(bu * 0.8, bv) / 420, 0, 1);
    const bx = s.x + bu, bz = s.z + bv;
    const lamps = []; for (const sU of [-1, 1]) for (const sV of [-1, 1]) lamps.push([bu + sU * 31, bv + sV * 20]);
    // les nombres aléatoires sont toujours tirés dans le même ordre, même quand l'îlot n'est pas dans cette cellule : la ville est la même partout
    const slab = nearestRoad(bx, bz).d > 40;
    if (!far && near(bx, bz, 50)) {
      if (slab) flat(bx, bz, 64, 64, 0.24, SIDE);
      for (const [u, v] of lamps) doLamp(u, v);
    }
    const built = [], empty = [];
    for (const lu of [-15, 15]) for (const lv of [-15, 15]) (lot(bu + lu, bv + lv, cf, lv < 0 ? -1 : 1) ? built : empty).push([bx + lu, bz + lv]);
    if (!far && near(bx, bz, 50)) {                                              // rien ne reste nu : lots sans immeuble et îlots coupés par une grande route
      if (!slab) open.region(bx - 32, bz - 32, bx + 32, bz + 32, built);
      else for (const [ex, ez] of empty) open.slot(ex, ez, 24, 24, 0.14);
    }
  }
  if (!far) {
    for (let r = -4; r <= 4; r++) if (near(s.x, s.z + 80 * r, 70)) open.region(s.x - 28, s.z + 80 * r - 32, s.x + 28, s.z + 80 * r + 32, []);
    open.connectors(VS);
    open.verges(US, VS);
  }
  env.excl.push(s.x, s.z, CITY_HU + 10);
}

/** Clôture blanche de Goofy : piquets de 0,95 m tous les 1,2 m et deux lisses, le long de l'axe x (axis 0) ou z (axis 1). Centre (cx, cz), longueur len. */
export function picketFence(env, cx, cz, y, len, axis = 0) {
  if (cx < env.x0 - len || cx > env.x0 + env.cell + len || cz < env.z0 - len || cz > env.z0 + env.cell + len) return;
  const W = lin(0xf2efe6), n = Math.max(2, Math.round(len / 1.2));
  const lx = cx - env.x0, lz = cz - env.z0;
  for (let i = 0; i <= n; i++) {
    const t = -len / 2 + (len * i) / n;
    box(env.b, lx + (axis ? 0 : t), y, lz + (axis ? t : 0), 0.11, 0.95, 0.11, W);
  }
  box(env.b, lx, y + 0.35, lz, axis ? 0.07 : len, 0.07, axis ? len : 0.07, W);
  box(env.b, lx, y + 0.7, lz, axis ? 0.07 : len, 0.07, axis ? len : 0.07, W);
}
