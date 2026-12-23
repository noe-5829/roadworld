// Villes (grille de rues, tours au centre, banlieue de maisons, parcs) et villages (maisons, puits, petite église).
// Chaque bâtiment appartient à la cellule qui contient son centre ; tout est solide (boîtes de collision).
import { S, settlementAt } from '../roads.js';
import { hash2, rng } from '../noise.js';
import { box, cyl, lin, shade } from '../builder.js';
import { tower, block, house, WALLS } from './buildings.js';

export const P_CODE = 52;                                       // pas des rues d'une ville (m)
const ASPHALT = lin(0x44474c), LINE = lin(0xe8c64a), SIDEWALK = lin(0xb9b7ae), LAWN = lin(0x78b052), PARK = lin(0x6aa84b), STONE = lin(0x9a9a98);

/**
 * Construit dans env les parties de villes/villages dont le centre tombe dans la cellule.
 * env : { b, win, x0, z0, cell, boxes:[], circles:[], T (modèles de végétation), excl:[] }
 */
export function buildCodeSettlements(env) {
  const { x0, z0, cell } = env;
  for (let i = Math.floor((x0 - 320) / S); i <= Math.floor((x0 + cell + 320) / S) + 1; i++) {
    for (let j = Math.floor((z0 - 320) / S); j <= Math.floor((z0 + cell + 320) / S) + 1; j++) {
      const s = settlementAt(i, j);
      if (!s || s.x + s.r1 < x0 || s.x - s.r1 > x0 + cell || s.z + s.r1 < z0 || s.z - s.r1 > z0 + cell) continue;
      if (s.kind !== 'city') village(env, s);                     // les villes sont toujours celles de goofy.js (voir index.js) : pas de ville qui change de forme au chargement
    }
  }
}

const inCell = (env, x, z) => x >= env.x0 && x < env.x0 + env.cell && z >= env.z0 && z < env.z0 + env.cell;
const L = (env, x, z) => [x - env.x0, z - env.z0];

function strip(b, env, ax, az, bx, bz, half, y, col) {        // bande horizontale axe-alignée, coupée à la cellule
  const x1 = Math.max(Math.min(ax, bx), env.x0), x2 = Math.min(Math.max(ax, bx), env.x0 + env.cell);
  const z1 = Math.max(Math.min(az, bz), env.z0), z2 = Math.min(Math.max(az, bz), env.z0 + env.cell);
  if (x2 <= x1 || z2 <= z1) return;
  b.quad([x1 - env.x0, y, z2 - env.z0], [x2 - env.x0, y, z2 - env.z0], [x2 - env.x0, y, z1 - env.z0], [x1 - env.x0, y, z1 - env.z0], col);
}

function city(env, s) {
  const { b, win, boxes, circles, T } = env;
  const R = P_CODE * 3, y = s.h;
  // rues transversales (l'avenue centrale est la grande route, dessinée avec le réseau)
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const o = k * P_CODE;
    strip(b, env, s.x - R, s.z + o - 4.5, s.x + R, s.z + o + 4.5, 4.5, y + 0.14, ASPHALT);
    strip(b, env, s.x + o - 4.5, s.z - R, s.x + o + 4.5, s.z + R, 4.5, y + 0.14, ASPHALT);
    for (let t = -R + 4; t < R - 6; t += 9) {                 // tirets jaunes (pas dans les carrefours)
      if (Math.abs(((t + R) % P_CODE) - P_CODE / 2) > 1e9) continue;
      const m = ((t % P_CODE) + P_CODE) % P_CODE; if (m < 8 || m > P_CODE - 8) continue;
      strip(b, env, s.x + t, s.z + o - 0.12, s.x + t + 4, s.z + o + 0.12, 0.12, y + 0.17, LINE);
      strip(b, env, s.x + o - 0.12, s.z + t, s.x + o + 0.12, s.z + t + 4, 0.12, y + 0.17, LINE);
    }
  }
  // lots
  for (let kx = -3; kx < 3; kx++) for (let kz = -3; kz < 3; kz++) {
    const cx = s.x + (kx + 0.5) * P_CODE, cz = s.z + (kz + 0.5) * P_CODE;
    if (!inCell(env, cx, cz)) continue;
    const r = rng(s.seed * 31 + (kx + 5) * 97 + (kz + 5) * 13);
    const q = Math.hypot(kx + 0.5, kz + 0.5) / 3.2;               // 0 centre … 1 périphérie
    const [lx, lz] = L(env, cx, cz);
    const w = P_CODE - 10;
    const park = r() < 0.11 && q > 0.25;
    const suburb = !park && (q > 0.62 || (q > 0.45 && r() < 0.3));
    box(b, lx, y, lz, w, 0.28, w, park ? PARK : suburb ? LAWN : SIDEWALK);
    if (park) {
      for (let n = 0; n < 7; n++) {
        const tx = lx + (r() - 0.5) * (w - 8), tz = lz + (r() - 0.5) * (w - 8), t = T[r() < 0.7 ? 'oak' : 'birch'][n % 3];
        b.add(t, tx, y + 0.28, tz, r() * 6, 0.9 + r() * 0.5);
        circles.push(tx + env.x0, tz + env.z0, 0.6, y + 8);
      }
      cyl(b, lx, y + 0.28, lz, 3.2, 3.0, 0.9, 10, STONE); cyl(b, lx, y + 1.18, lz, 2.5, 2.5, 0.05, 10, lin(0x5aa7c9));
      circles.push(cx, cz, 3.2, y + 1.2);
    } else if (suburb) {
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
        const hx = lx + (a - 0.5) * 21 + (r() - 0.5) * 2, hz = lz + (c - 0.5) * 21 + (r() - 0.5) * 2;
        const hw = 11 + r() * 4, hd = 8 + r() * 3, h = 3.6 + r() * 1.2, yaw = r() < 0.5 ? 0 : Math.PI / 2;
        house(b, win, hx, y + 0.28, hz, hw, hd, h, yaw, r);
        const turned = yaw > 1;
        boxes.push(hx + env.x0, hz + env.z0, (turned ? hd : hw) / 2, (turned ? hw : hd) / 2, y + h + 4.5);
        if (r() < 0.7) { const t = T.oak[Math.floor(r() * 3)], tx = hx + (r() < 0.5 ? -1 : 1) * 8.5, tz = hz + (r() - 0.5) * 6; b.add(t, tx, y + 0.28, tz, r() * 6, 0.7 + r() * 0.4); circles.push(tx + env.x0, tz + env.z0, 0.5, y + 6); }
      }
    } else {
      const core = q < 0.28 ? 1 : q < 0.5 ? 0.5 : 0;
      const bw = 24 + r() * 10, bd = 24 + r() * 10;
      let h;
      if (core === 1 || (core === 0.5 && r() < 0.25)) h = tower(b, win, lx, y + 0.28, lz, bw * 0.85, bd * 0.85, 42 + r() * (core === 1 ? 62 : 30), r);
      else h = block(b, win, lx, y + 0.28, lz, bw, bd, 11 + r() * (core ? 22 : 12), r);
      boxes.push(cx, cz, (core === 1 ? bw * 0.85 + 5 : bw) / 2, (core === 1 ? bd * 0.85 + 5 : bd) / 2, y + 0.28 + (core === 1 ? 5 : h));
    }
  }
  // lampadaires aux carrefours
  for (let kx = -3; kx <= 3; kx++) for (let kz = -3; kz <= 3; kz++) {
    const px = s.x + kx * P_CODE + 6.5, pz = s.z + kz * P_CODE + 6.5;
    if (!inCell(env, px, pz)) continue;
    const [lx, lz] = L(env, px, pz);
    cyl(b, lx, y, lz, 0.14, 0.1, 6.2, 4, lin(0x4a4f55)); box(b, lx - 0.5, y + 6.1, lz, 1.4, 0.18, 0.35, lin(0x4a4f55));
    circles.push(px, pz, 0.25, y + 6); env.lamps.push(px, y, pz);
  }
  env.excl.push(s.x, s.z, s.r0 + 30);
}

function village(env, s) {
  const { b, win, boxes, circles, T } = env;
  const r = rng(s.seed * 7 + 5), y = s.h;
  const n = 6 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) {
    const a = r() * 6.2832, rr = 24 + r() * 32;
    let hx = s.x + Math.cos(a) * rr, hz = s.z + Math.sin(a) * rr;
    if (Math.abs(hx - s.x) < 13 || Math.abs(hz - s.z) < 13) continue;               // pas sur les routes
    if (!inCell(env, hx, hz)) continue;
    const w = 7 + r() * 4, d = 6 + r() * 3, h = 3 + r() * 0.8, yaw = r() < 0.5 ? 0 : Math.PI / 2;
    const [lx, lz] = L(env, hx, hz);
    house(b, win, lx, y, lz, w, d, h, yaw, r);
    const turned = yaw > 1;
    boxes.push(hx, hz, (turned ? d : w) / 2, (turned ? w : d) / 2, y + h + 3);
  }
  if (inCell(env, s.x + 17, s.z + 17)) {                                            // puits
    const [lx, lz] = L(env, s.x + 17, s.z + 17);
    cyl(b, lx, y, lz, 1.3, 1.2, 0.9, 8, STONE); cyl(b, lx, y + 0.8, lz, 1.0, 1.0, 0.1, 8, lin(0x3a7ca5));
    box(b, lx - 1.1, y + 0.9, lz, 0.2, 1.8, 0.2, lin(0x6b4a2f)); box(b, lx + 1.1, y + 0.9, lz, 0.2, 1.8, 0.2, lin(0x6b4a2f)); box(b, lx, y + 2.6, lz, 2.8, 0.25, 1.6, lin(0x8c3f33));
    circles.push(s.x + 17, s.z + 17, 1.4, y + 1);
  }
  if (r() < 0.6 && inCell(env, s.x - 22, s.z + 24)) {                               // petite église
    const [lx, lz] = L(env, s.x - 22, s.z + 24);
    box(b, lx, y, lz, 8, 6, 14, lin(0xeee8da)); box(b, lx, y + 6, lz, 8, 0.2, 14, lin(0x8c3f33));
    box(b, lx, y, lz + 8.5, 4, 14, 4, lin(0xeee8da)); box(b, lx, y + 14, lz + 8.5, 4.4, 0.3, 4.4, lin(0x6a5a48));
    cyl(b, lx, y + 14.3, lz + 8.5, 2.2, 0, 5, 4, lin(0x8c3f33), Math.PI / 4);
    boxes.push(s.x - 22, s.z + 24, 4, 7, y + 7); boxes.push(s.x - 22, s.z + 32.5, 2, 2, y + 14);
  }
  env.excl.push(s.x, s.z, s.r0 + 10);
}
