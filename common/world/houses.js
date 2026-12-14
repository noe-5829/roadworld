// Maisons typiques par biome le long des routes, construites en code (aucun fichier), dans l'esprit de la v17 :
// plaine → maison, grange ; forêt → cabane en rondins ; taïga/neige → cabane enneigée, igloo ; désert → maison d'adobe ;
// savane/jungle → huttes (sur pilotis en jungle) ; badlands → façade de far west ; marais → cabane sur pilotis.
// Elles viennent par petits hameaux (le bruit lent le long de la route), tournées vers la route, et sont solides (colliders).
import { template, cyl, box, gable, lin, shade } from './builder.js';
import { heightAt } from './terrain.js';
import { SEA, biomeAt } from './shape.js';
import { hash2 } from './noise.js';
import { roadX, roadZ, isHwy, settlementNear, nearestRoad, flatLand, S, HWY_HALF } from './roads.js';

const K = lin, pick = (a, h) => a[Math.floor(h * a.length) % a.length];
const TRIM = K(0xeee8da), STONE = K(0x8a8780), DARKW = K(0x3a291e), GLASS = K(0x6f93a8), DOOR = [K(0x7a3b2a), K(0x2f5d7c), K(0x35603f), K(0x5a3a22)];
const WALLS = [K(0xe8dcc0), K(0xd9c48a), K(0xc9d3d6), K(0xf0ece2), K(0xc98d6c), K(0x9fb7a0)];
const ROOFS = [K(0x8f3a2c), K(0x4b5058), K(0x6a4a34), K(0x2f4a63)];

/** Fenêtre sur la face avant (+z locale) ou arrière (−z) d'un mur. */
const win = (b, x, y, z, w, h, side, col = GLASS) => { box(b, x, y, z + side * 0.04, w + 0.24, h + 0.24, 0.08, TRIM); box(b, x, y, z + side * 0.07, w, h, 0.08, col); };

// ---- gabarits : { t: gabarit, hx, hz (demi-emprise), top (hauteur), r (rond : rayon) } ; le pied est à y = 0, la façade regarde +z ----
function house(s) {
  const h = (k) => hash2(s, k, 901);
  const w = 8 + h(1) * 2, d = 6.4 + h(2) * 1.2, two = h(3) < 0.45, wh = two ? 5.6 : 3, wall = pick(WALLS, h(4)), roof = pick(ROOFS, h(5)), door = pick(DOOR, h(6));
  const t = template((b) => {
    box(b, 0, -0.7, 0, w + 0.4, 0.95, d + 0.4, shade(STONE, 0.85));                      // soubassement : cache la pente
    box(b, 0, 0.25, 0, w, wh, d, wall); box(b, 0, 0.25, 0, w + 0.18, 0.22, d + 0.18, TRIM);
    if (two) box(b, 0, 2.95, 0, w + 0.14, 0.2, d + 0.14, TRIM);
    gable(b, 0, wh + 0.25, 0, w, d, (d / 2 + 0.5) * 0.65, roof, 0, 0.5);
    box(b, w * 0.28, wh + 0.2, -d * 0.12, 0.8, 2.4, 0.8, K(0x8a4a3a)); box(b, w * 0.28, wh + 2.6, -d * 0.12, 1, 0.18, 1, STONE);
    const dx = h(7) < 0.5 ? 0 : (h(8) < 0.5 ? -w * 0.18 : w * 0.18);
    box(b, dx, 0.25, d / 2 + 0.05, 1.05, 2.15, 0.16, door); box(b, dx, 2.4, d / 2 + 0.7, 1.7, 0.2, 1.5, TRIM);
    box(b, dx - 0.75, 0.25, d / 2 + 1.35, 0.14, 2.2, 0.14, TRIM); box(b, dx + 0.75, 0.25, d / 2 + 1.35, 0.14, 2.2, 0.14, TRIM); box(b, dx, 0.1, d / 2 + 0.75, 2.1, 0.2, 1.3, STONE);
    cyl(b, w / 2 + 1.1, 0.1, d / 2 + 2.4, 0.07, 0.05, 3.5, 6, DARKW); box(b, w / 2 + 1.1, 3.5, d / 2 + 2.4, 0.5, 0.42, 0.5, K(0xffe2a0)); box(b, w / 2 + 1.1, 3.92, d / 2 + 2.4, 0.64, 0.1, 0.64, DARKW);   // lampadaire devant la porte
    for (let f = 0; f < (two ? 2 : 1); f++) {
      const y = 1.2 + f * 2.75;
      for (const sx of [-1, 1]) { const px = sx * w * 0.3; if (f === 0 && Math.abs(px - dx) < 1.5) continue; win(b, px, y, d / 2, 1.05, 1.3, 1); }
      if (two && f === 1) win(b, dx, y, d / 2, 1.05, 1.3, 1);
      win(b, -w * 0.25, y, -d / 2, 1.0, 1.3, -1); win(b, w * 0.25, y, -d / 2, 1.0, 1.3, -1);
    }
  });
  return { t, hx: w / 2 + 0.3, hz: d / 2 + 0.3, top: wh + 2.4 };
}
function cabin(s, snowy) {
  const h = (k) => hash2(s, k, 902);
  const w = 6.6 + h(1) * 1.4, d = 5.2 + h(2), wh = 2.7, logs = [K(0x6e4a2c), K(0x7a5433), K(0x62422a), K(0x84603c)];
  const t = template((b) => {
    box(b, 0, -0.6, 0, w + 0.5, 0.85, d + 0.5, shade(STONE, 0.8));
    const n = 9, lh = wh / n;
    for (let i = 0; i < n; i++) { const c = logs[(i * 5 + s) % 4], y = 0.25 + i * lh; box(b, 0, y, 0, w + 0.45, lh * 0.94, d + 0.45, c); }
    box(b, 0, 0.25, 0, w + 0.62, 0.3, d + 0.62, shade(logs[0], 0.7));
    gable(b, 0, wh + 0.25, 0, w, d, 2.3, DARKW, 0, 0.7);
    if (snowy) gable(b, 0, wh + 0.4, 0, w + 0.2, d + 0.2, 2.3, K(0xeef3f7), 0, 0.72);
    box(b, w * 0.3, wh, -d * 0.2, 0.9, 3, 0.9, K(0x7d7a72)); box(b, w * 0.3, wh + 3, -d * 0.2, 1.1, 0.16, 1.1, K(0x5d5a54));
    box(b, 0, 0.25, d / 2 + 0.3, 1.0, 2.0, 0.14, DARKW);
    win(b, -w * 0.3, 1.1, d / 2 + 0.25, 1.1, 1.0, 1, K(0xf0c870)); win(b, w * 0.28, 1.1, d / 2 + 0.25, 1.1, 1.0, 1);
    box(b, 0, 0.1, d / 2 + 1.2, w * 0.6, 0.18, 1.7, K(0x5d4126));
    box(b, -w * 0.28, 0.25, d / 2 + 1.9, 0.2, 2.45, 0.2, K(0x5d4126)); box(b, w * 0.28, 0.25, d / 2 + 1.9, 0.2, 2.45, 0.2, K(0x5d4126)); box(b, 0, 2.7, d / 2 + 1.2, w * 0.66, 0.16, 2.0, DARKW);
    for (let i = 0; i < 3; i++) box(b, -w / 2 - 0.9, 0.05 + i * 0.3, -d * 0.2 - 0.5, 0.9, 0.28, 1.5 - i * 0.25, K(0x8a6a44));   // bûcher
  });
  return { t, hx: w / 2 + 0.6, hz: d / 2 + 0.6, top: wh + 2.6 };
}
function adobe(s) {
  const h = (k) => hash2(s, k, 903);
  const w = 7 + h(1) * 2, d = 6 + h(2) * 1.5, sand = pick([K(0xd9b583), K(0xcfa46f), K(0xe0c196), K(0xc79562)], h(3)), wood = K(0x6b4a2f);
  const t = template((b) => {
    box(b, 0, -0.6, 0, w + 0.3, 0.85, d + 0.3, shade(sand, 0.8));
    box(b, 0, 0.25, 0, w, 3.2, d, sand); box(b, 0, 3.45, 0, w + 0.3, 0.25, d + 0.3, shade(sand, 1.06));       // toit-terrasse, léger rebord
    box(b, -w * 0.12, 3.7, -d * 0.1, w * 0.5, 2.3, d * 0.55, shade(sand, 1.04)); box(b, -w * 0.12, 6.0, -d * 0.1, w * 0.5 + 0.3, 0.22, d * 0.55 + 0.3, shade(sand, 1.1));   // étage
    for (let i = 0; i < 5; i++) { box(b, -w / 2 - 0.45, 3.0, -d / 2 + 0.8 + i * (d - 1.6) / 4, 0.9, 0.22, 0.22, wood); box(b, w / 2 - 0.45, 3.0, -d / 2 + 0.8 + i * (d - 1.6) / 4, 0.9, 0.22, 0.22, wood); }   // poutres qui dépassent
    box(b, 0.8, 0.25, d / 2 + 0.05, 1.1, 2.1, 0.16, K(0x2f6f8c)); box(b, 0.8, 2.35, d / 2 + 0.1, 1.5, 0.18, 0.3, wood);
    win(b, -w * 0.28, 1.5, d / 2, 0.9, 1.0, 1, K(0x30404a)); win(b, w * 0.32, 1.5, -d / 2, 0.9, 1.0, -1, K(0x30404a));
    for (let i = 0; i < 6; i++) box(b, -0.9 + i * 0.28, 2.1 - (i % 2) * 0.18, d / 2 + 0.2, 0.14, 0.5, 0.1, K(0xb8322a));   // guirlande de piments
    cyl(b, w / 2 + 1.1, 0, -d / 2 + 0.6, 0.55, 0.5, 0.9, 8, K(0x9a5a3a)); cyl(b, w / 2 + 1.1, 0.9, -d / 2 + 0.6, 0.55, 0.3, 0.3, 8, K(0x8a4a2a));   // jarre
  });
  return { t, hx: w / 2 + 0.8, hz: d / 2 + 0.3, top: 6.2 };
}
function hut(s, stilts) {
  const h = (k) => hash2(s, k, 904);
  const r = 2.5 + h(1) * 0.5, lift = stilts ? 1.5 : 0, wallc = pick([K(0xb08a5a), K(0xc2a06a), K(0xa07850)], h(2)), thatch = pick([K(0xc9a455), K(0xb8934a), K(0xd2b060)], h(3));
  const t = template((b) => {
    if (stilts) { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; cyl(b, Math.cos(a) * (r - 0.2), -0.5, Math.sin(a) * (r - 0.2), 0.2, 0.2, lift + 0.6, 6, K(0x5d4126)); } cyl(b, 0, lift - 0.12, 0, r + 0.5, r + 0.5, 0.18, 10, K(0x6b4a2f)); }
    else cyl(b, 0, -0.4, 0, r + 0.15, r + 0.15, 0.6, 10, shade(wallc, 0.7));
    cyl(b, 0, lift, 0, r, r, 2.1, 10, wallc);
    cyl(b, 0, lift + 2.0, 0, r + 1.0, 0.0, 2.9, 10, thatch);
    cyl(b, 0, lift + 2.0, 0, r + 1.04, r + 0.9, 0.35, 10, shade(thatch, 0.8));
    box(b, 0, lift, r - 0.05, 1.0, 1.7, 0.12, DARKW);
    if (stilts) { for (let i = 0; i < 5; i++) box(b, 0, 0.1 + i * (lift / 5), r + 0.7 + (5 - i) * 0.22 * 0, 0.9, 0.1, 0.2, K(0x6b4a2f)); }
  });
  return { t, r: r + 0.7, top: lift + 4.8 };
}
function igloo(s) {
  const r = 3 + hash2(s, 1, 905) * 0.6;
  const t = template((b) => {
    const rings = 5;
    for (let i = 0; i < rings; i++) {
      const a0 = (i / rings) * 1.35, a1 = ((i + 1) / rings) * 1.35;
      const r0 = Math.cos(a0) * r, r1 = i === rings - 1 ? 0 : Math.cos(a1) * r, y0 = Math.sin(a0) * r * 0.9, y1 = Math.sin(a1) * r * 0.9;
      cyl(b, 0, y0, 0, r0, r1, y1 - y0, 12, i & 1 ? K(0xf1f6f9) : K(0xdde8ee), i * 0.26);
    }
    box(b, 0, 0, r - 0.2, 1.7, 1.5, 2.4, K(0xe6eef2)); box(b, 0, 0, r + 1.0, 1.0, 1.2, 0.1, K(0x2c3a46));
  });
  return { t, r: r + 0.8, top: r * 0.9 };
}
function west(s) {
  const h = (k) => hash2(s, k, 906);
  const w = 8.4 + h(1) * 2, d = 7, wh = 3.6, wood = pick([K(0x9a7048), K(0x8a6440), K(0xa8825a)], h(2)), dk = shade(wood, 0.7);
  const t = template((b) => {
    box(b, 0, -0.6, 0, w + 0.3, 0.85, d + 0.3, shade(wood, 0.6));
    box(b, 0, 0.25, 0, w, wh, d, wood);
    for (let i = 0; i < 12; i++) box(b, -w / 2 + 0.35 + i * (w - 0.7) / 11, 0.3, d / 2 + 0.02, 0.06, wh - 0.1, 0.06, dk);        // planches
    box(b, 0, wh + 0.25, d / 2 - 0.3, w, 1.7, 0.3, wood);                                                                        // fausse façade plus haute que le toit
    box(b, 0, wh + 1.95, d / 2 - 0.3, w + 0.3, 0.18, 0.4, dk);
    box(b, 0, wh + 0.65, d / 2 - 0.1, w * 0.6, 0.6, 0.1, K(0xe6d9b5)); box(b, 0, wh + 0.85, d / 2 - 0.02, w * 0.46, 0.16, 0.06, DARKW);   // enseigne (sans texte)
    box(b, 0, wh, -0.5, w + 0.2, 0.25, d - 0.7, dk);
    box(b, 0, 0.1, d / 2 + 1.5, w + 0.6, 0.2, 2.6, shade(wood, 0.85));                                                           // véranda
    for (const sx of [-1, 1]) box(b, sx * (w / 2 - 0.2), 0.25, d / 2 + 2.6, 0.22, wh - 0.2, 0.22, dk);
    box(b, 0, wh - 0.3, d / 2 + 1.6, w + 0.6, 0.18, 2.8, dk);
    box(b, 0, 0.3, d / 2 + 0.06, 1.3, 2.2, 0.14, DARKW);
    win(b, -w * 0.3, 1.4, d / 2, 1.2, 1.3, 1, K(0x3d4a52)); win(b, w * 0.3, 1.4, d / 2, 1.2, 1.3, 1, K(0x3d4a52));
    for (let i = 0; i < 2; i++) cyl(b, w / 2 + 1.0, 0, d / 2 + 1.2 + i * 1.0, 0.45, 0.45, 0.9, 8, K(0x6b4a2f));
  });
  return { t, hx: w / 2 + 0.4, hz: d / 2 + 0.4 + 1.5, top: wh + 2.1 };
}
function barn(s) {
  const w = 12.5, d = 9.2, wh = 4.6, red = pick([K(0x9b2d22), K(0x8a2a20), K(0xa8472e)], hash2(s, 1, 907));
  const t = template((b) => {
    box(b, 0, -0.7, 0, w + 0.4, 0.95, d + 0.4, shade(STONE, 0.7));
    box(b, 0, 0.25, 0, w, wh, d, red); gable(b, 0, wh + 0.25, 0, w, d, 3.6, K(0x4a4d52), 0, 0.5);
    box(b, 0, 0.25, d / 2 + 0.05, 4.2, 3.4, 0.14, TRIM); box(b, 0, 0.3, d / 2 + 0.1, 3.8, 3.1, 0.16, K(0x7a2018));
    for (const sg of [-1, 1]) box(b, sg * 1.0, 0.3, d / 2 + 0.2, 0.12, 3.6, 0.1, TRIM, sg * 0.74);
    box(b, 0, wh + 0.4, d / 2 + 0.06, 1.6, 1.3, 0.14, TRIM); box(b, 0, wh + 0.55, d / 2 + 0.1, 1.2, 1.0, 0.14, DARKW);
    const sx = w / 2 + 2.6, sz = -d / 2 + 2.2;
    cyl(b, sx, 0, sz, 1.95, 1.95, 10.5, 12, K(0x9fa9ae)); cyl(b, sx, 10.5, sz, 2.15, 0, 1.7, 12, K(0x4d555a));
    for (let i = 1; i < 7; i++) cyl(b, sx, i * 1.5, sz, 2.0, 2.0, 0.12, 12, K(0x7d878c));
    for (let i = 0; i < 3; i++) box(b, -w / 2 - 3 + (i % 2) * 1.5, 0, d / 2 + 1.5 + (i >> 1) * 1.3, 1.2, 1.2, 1.2, K(0xd7b85a));   // balles de foin
  });
  return { t, hx: w / 2 + 4.6, hz: d / 2 + 0.3, top: wh + 3.6 };
}
function stilt(s) {
  const h = (k) => hash2(s, k, 908);
  const w = 5 + h(1) * 1.2, d = 4.4 + h(2), lift = 1.6, wood = K(0x5f4a35);
  const t = template((b) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(b, sx * (w / 2 - 0.3), -1.2, sz * (d / 2 - 0.3), 0.22, 0.2, lift + 1.4, 6, K(0x4a3a2a));
    box(b, 0, lift, 0, w + 1.4, 0.2, d + 1.4, K(0x6b5238));
    box(b, 0, lift + 0.2, 0, w, 2.4, d, wood); gable(b, 0, lift + 2.6, 0, w, d, 1.8, K(0x3d4a32), 0, 0.6);
    box(b, 0.8, lift + 0.2, d / 2 + 0.05, 0.95, 1.9, 0.12, DARKW); win(b, -w * 0.25, lift + 1.2, d / 2, 0.9, 0.9, 1, K(0xd8c070));
    for (let i = 0; i < 6; i++) box(b, w / 2 + 0.7 + 0.0, 0.1 + i * (lift / 6), -d * 0.2, 0.7, 0.1, 0.18, K(0x5d4126), 0);
  });
  return { t, hx: w / 2 + 0.8, hz: d / 2 + 0.8, top: lift + 4.4 };
}

const cache = new Map();
const get = (kind, s) => { const k = kind + s; let v = cache.get(k); if (!v) { v = kind === 'house' ? house(s) : kind === 'cabin' ? cabin(s, false) : kind === 'cabinS' ? cabin(s, true) : kind === 'adobe' ? adobe(s) : kind === 'hut' ? hut(s, false) : kind === 'hutJ' ? hut(s, true) : kind === 'igloo' ? igloo(s) : kind === 'west' ? west(s) : kind === 'barn' ? barn(s) : stilt(s); cache.set(k, v); } return v; };

/** Quelle construction dans ce biome ? a ∈ [0,1[ au hasard ; village = hameau (plus dense, plus de maisons). */
function kindFor(biome, a, village) {
  switch (biome) {
    case 'plains': return village ? (a < 0.62 ? 'house' : a < 0.82 ? 'barn' : null) : (a < 0.3 ? 'house' : a < 0.55 ? 'barn' : null);
    case 'forest': case 'birch': return a < 0.55 ? 'cabin' : a < 0.8 ? 'house' : null;
    case 'taiga': return a < 0.65 ? 'cabinS' : a < 0.8 ? 'house' : null;
    case 'snow': return a < 0.45 ? 'igloo' : a < 0.85 ? 'cabinS' : null;
    case 'desert': return a < 0.9 ? 'adobe' : null;
    case 'savanna': return a < 0.55 ? 'hut' : a < 0.9 ? 'adobe' : null;
    case 'jungle': return a < 0.85 ? 'hutJ' : null;
    case 'badlands': return a < 0.9 ? 'west' : null;
    case 'swamp': return a < 0.6 ? 'stilt' : a < 0.85 ? 'cabin' : null;
    default: return null;
  }
}
const SPACING = 120;
// modèles de la bibliothèque de Noé (village-medieval, ferme-batiments) à la place des maisons et granges codées ; cabanes, igloos, adobe, huttes, far west, pilotis restent en code (aucun équivalent)
const LIBH = { house: ['lib_v_house1', 'lib_v_house3', 'lib_v_house4', 'lib_v_house2'], cabin: ['lib_v_house3', 'lib_v_house1'], cabinS: ['lib_v_house3', 'lib_v_house1'],
  barn: ['lib_f_barn', 'lib_f_small', 'lib_f_open', 'lib_f_barn', 'lib_f_silo', 'lib_f_siloh', 'lib_f_mill', 'lib_f_coop'] };
function libTpl(M, kind, h) {
  const list = LIBH[kind];
  if (!M || !M.ready || !list || !list.every((n) => M.has(n))) return null;
  const t = M.get(list[Math.floor(h * list.length) % list.length]);
  return { t, hx: t.w / 2, hz: t.d / 2, top: t.h, r: 0 };
}

/** Pose les maisons de la cellule le long des routes. */
export function roadsideHouses(env) {
  const { b, x0, z0, cell } = env;
  const put = (idx, k, vertical) => {
    const village = hash2(idx, Math.floor(k / 5), 801 + (vertical ? 0 : 7)) > 0.6;
    const h = hash2(idx, k, 811 + (vertical ? 0 : 3));
    if (h > (village ? 0.75 : 0.22)) return;
    const t = (k + 0.15 + 0.7 * hash2(idx, k, 812)) * SPACING;
    const side = hash2(idx, k, 813) > 0.5 ? 1 : -1;
    let x, z, tx, tz;
    if (vertical) { x = roadX(idx, t); z = t; const dx = roadX(idx, t + 1) - roadX(idx, t - 1), l = Math.hypot(dx, 2); tx = dx / l; tz = 2 / l; }
    else { z = roadZ(idx, t); x = t; const dz = roadZ(idx, t + 1) - roadZ(idx, t - 1), l = Math.hypot(2, dz); tx = 2 / l; tz = dz / l; }
    const off = (isHwy(idx) ? HWY_HALF : 3.3) + 16 + 18 * hash2(idx, k, 814), px = x + (-tz) * off * side, pz = z + tx * off * side;
    if (px < x0 + 6 || px >= x0 + cell - 6 || pz < z0 + 6 || pz >= z0 + cell - 6) return;
    const y = heightAt(px, pz);
    if (y < SEA + 1.6 || flatLand(px, pz) < 0.5) return;
    const biome = biomeAt(px, pz, y), kind = kindFor(biome, hash2(idx, k, 815), village);
    if (!kind) return;
    if (settlementNear(px, pz) || settlementNear(px + 40, pz) || settlementNear(px - 40, pz) || settlementNear(px, pz + 40) || settlementNear(px, pz - 40)) return;
    const n = nearestRoad(px, pz);
    if (n.d < off * 0.7 || n.d > off + 6) return;                                          // pas au bord d'une autre route
    for (const [ex, ez] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) if (Math.abs(heightAt(px + ex, pz + ez) - y) > 2.2) return;   // terrain trop pentu
    const tpl = libTpl(env.M, kind, hash2(idx, k, 816)) || get(kind, Math.floor(hash2(idx, k, 816) * 4));
    const qx = -tz * side, qz = tx * side;                                                  // direction route → maison (la façade regarde donc la route)
    const yaw = Math.round(Math.atan2(-qx, -qz) / (Math.PI / 2)) * (Math.PI / 2);          // 4 orientations : colliders alignés sur les axes (façade vers +z local)
    const ca = Math.round(Math.sin(yaw)), sa = Math.round(Math.cos(yaw));
    const ground = y + 0.05;
    b.add(tpl.t, px - x0, ground, pz - z0, yaw);
    env.excl.push(px, pz, (tpl.r || Math.max(tpl.hx, tpl.hz)) + 5);
    if (tpl.r) env.circles.push(px, pz, tpl.r, ground + tpl.top);
    else { const swap = Math.abs(ca) === 1; env.boxes.push(px, pz, swap ? tpl.hz : tpl.hx, swap ? tpl.hx : tpl.hz, ground + tpl.top); }
  };
  const run = (vertical, idx) => {
    const lo = vertical ? z0 : x0;
    for (let k = Math.floor((lo - 40) / SPACING); k <= Math.ceil((lo + cell + 40) / SPACING); k++) put(idx, k, vertical);
  };
  for (let i = Math.floor((x0 - 60) / S); i <= Math.ceil((x0 + cell + 60) / S); i++) run(true, i);
  for (let j = Math.floor((z0 - 60) / S); j <= Math.ceil((z0 + cell + 60) / S); j++) run(false, j);
}
