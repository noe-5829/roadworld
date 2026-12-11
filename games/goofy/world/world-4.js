// Groupe de modules (24-sites.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { B_BADLANDS, B_BIRCH, B_DESERT, B_FOREST, B_JUNGLE, B_PLAINS, B_SAVANNA, B_SWAMP, B_TAIGA, B_TUNDRA, CH, ROAD_HALF, ROAD_SP, biomeAt, dominantBiome, h2, mulberry32, roadOffset, surfaceAt, vn, wig } from './world-1.js';
import { chunks } from './world-2.js';
import { DARK, K, MILL_HUB, barnT, billboardT, buildingT, cabinT, churchT, houseT, pBox, pCirc, pCone, pCyl, pFoot, pRoof, pSeg, pSign, pSph, pWin, part, pick, sbBegin, sbEnd, signMat, stationT, structMat, tpl, wallWin, winMat, windmillBlades, windmillT } from './world-3.js';

// ======== world/24-sites.js ========
// ================= structures : décors propres à chaque biome, placement dans le monde, mise en chunk =================

// ---------- igloo ----------
function iglooT(seed) {
  return tpl('igloo', seed, r => {
    const R = 2.8, rings = 7, A = K(0xf7fafc), B = K(0xe1eaf2);
    for (let i = 0; i < rings; i++) {
      const a0 = i / rings * Math.PI / 2, a1 = (i + 1) / rings * Math.PI / 2;
      const r0 = R * Math.cos(a0), r1 = Math.max(0.12, R * Math.cos(a1)), y0 = R * Math.sin(a0), y1 = R * Math.sin(a1);
      part(new THREE.CylinderGeometry(r1, r0, y1 - y0, 14, 1, i < rings - 1), i % 2 ? B : A, 0, (y0 + y1) / 2, 0, (i % 2) * Math.PI / 14);   // anneaux de blocs de neige
    }
    pCyl(R, R, 3.0, 14, A, 0, -3.0, 0);
    pCyl(1.0, 1.0, 2.8, 10, A, 0, 0.85 - 1.4, R + 0.3, 0, Math.PI / 2, 0);                  // tunnel d'entrée
    pBox(1.3, 1.05, 0.06, DARK, 0, 0.0, R + 1.72);
    pCirc(0, 0, R + 0.2, R); pCirc(0, R + 0.6, 1.3, 1.9);
    GS.SB.fx = 6.4; GS.SB.fz = 8.2; GS.SB.slope = 1.6;
  });
}

// ---------- bonhomme de neige ----------
function snowmanT(seed) {
  return tpl('snowman', seed, r => {
    const W = K(0xf5f9fc), O = K(0xe5761c), C = K(0x1b1b1d), RED = K(0xb3262b), BR = K(0x5d4126);
    pCyl(1.0, 1.0, 2.0, 10, W, 0, -2.0, 0);
    pSph(0.95, W, 0, 0.85, 0, 1, 0.92, 1, 14); pSph(0.7, W, 0, 2.05, 0, 1, 0.95, 1, 12); pSph(0.5, W, 0, 3.0, 0, 1, 1, 1, 12);
    part(new THREE.ConeGeometry(0.075, 0.5, 6), O, 0, 3.0, 0.62, 0, 1, 1, 1, Math.PI / 2);
    for (const s of [-1, 1]) pSph(0.065, C, s * 0.17, 3.1, 0.45, 1, 1, 1, 6);
    for (let i = 0; i < 3; i++) { const y = 1.78 + i * 0.28, z = Math.sqrt(0.7 * 0.7 - (y - 2.05) * (y - 2.05)) * 0.97; pSph(0.07, C, 0, y, z, 1, 1, 1, 6); }
    pCyl(0.34, 0.34, 0.5, 10, C, 0, 3.4, 0); pCyl(0.56, 0.56, 0.06, 12, C, 0, 3.38, 0);
    pCyl(0.52, 0.52, 0.17, 12, RED, 0, 2.5, 0); pBox(0.17, 0.55, 0.06, RED, 0.3, 2.0, 0.46);
    pBox(0.06, 1.05, 0.06, BR, 1.0, 1.7, 0, 0, -1.0); pBox(0.06, 1.05, 0.06, BR, -1.0, 1.7, 0, 0, 1.0);
    pCirc(0, 0, 1.0, 3.7);
    GS.SB.fx = 2.4; GS.SB.fz = 2.4; GS.SB.slope = 1.5;
  });
}

// ---------- maison d'adobe (toit-terrasse, poutres qui dépassent, guirlande de piments) ----------
function adobeT(seed) {
  return tpl('adobe', seed, r => {
    const w = 8 + r() * 2, d = 6.4 + r() * 1.4, h = 3.2, sand = pick([K(0xd9b68a), K(0xcfa97a), K(0xe0c498), K(0xc99f70)], r), lt = sand.map(v => v * 1.1);
    const turq = K(0x2f8f8a), wood = K(0x5b3a24), chile = K(0xb3261e);
    pFoot(w + 0.4, d + 0.4, 0.2, sand);
    pBox(w, h, d, sand, 0, 0.0, 0); pBox(w + 0.3, 0.3, d + 0.3, lt, 0, h, 0);
    pBox(w * 0.5, 2.3, d * 0.62, sand, -w * 0.2, h + 0.3, -d * 0.1); pBox(w * 0.5 + 0.3, 0.28, d * 0.62 + 0.3, lt, -w * 0.2, h + 2.6, -d * 0.1);
    for (let i = -3; i <= 3; i++) pCyl(0.11, 0.11, 0.9, 6, wood, i * w * 0.13, h - 0.95, d / 2 + 0.2, 0, Math.PI / 2, 0);
    pBox(1.1, 2.1, 0.14, turq, w * 0.18, 0.0, d / 2 + 0.05);
    for (let i = 0; i < 5; i++) pBox(0.1, 0.36, 0.08, chile, w * 0.18 - 0.9, 2.1 - i * 0.04, d / 2 + 0.12 + i * 0.0);
    wallWin(w, d, 0, -w * 0.25, 1.0, 0.95, 1.0, r, 0.6, turq, null); wallWin(w, d, 0, w * 0.34, 1.0, 0.8, 0.9, r, 0.5, null, null);
    wallWin(w, d, 1, 0, 1.0, 0.9, 1.0, r, 0.5, turq, null); wallWin(w, d, 3, 0, 1.0, 0.9, 1.0, r, 0.4, null, null);
    pCyl(0.4, 0.3, 0.7, 8, K(0xb5663b), w / 2 - 0.6, 0, d / 2 + 0.9);                     // jarre
    for (const dz of [-1.5, -0.7]) pBox(0.08, 3.5, 0.08, wood, w / 2 + 0.1, 0.0, dz);                                 // échelle contre le mur latéral
    for (let i = 0; i < 7; i++) pBox(0.07, 0.06, 0.8, wood, w / 2 + 0.1, 0.45 + i * 0.45, -1.1);
    const rr = d / 2 + 0.1; pCirc(-w / 3, 0, rr, h + 0.3); pCirc(0, 0, rr, h + 0.3); pCirc(w / 3, 0, rr, h + 0.3);
    GS.SB.fx = w + 0.8; GS.SB.fz = d + 1.8;
  });
}

// ---------- saloon / shérif / banque / hôtel : façade de western ----------
function westernT(seed, cell) {
  return tpl('west' + cell, seed, r => {
    const w = 8.4 + r() * 2, d = 9, wh = 4.3, ff = 2.9, wood = pick([K(0x8b6a4a), K(0x7c5d40), K(0x9a7a56), K(0x6f5238)], r), dk = K(0x4a3524), plank = K(0xa08662);
    pFoot(w + 0.3, d + 0.3, 0.2, K(0x6f6a60));
    pBox(w, wh, d, wood, 0, 0, 0);
    pBox(w + 0.15, wh + ff, 0.35, wood, 0, 0, d / 2 + 0.1);                                // façade rehaussée
    pBox(w + 0.5, 0.25, 0.55, dk, 0, wh + ff, d / 2 + 0.1);
    pBox(w + 0.2, 0.2, d + 0.3, dk, 0, wh, -0.1);
    pBox(w + 0.6, 0.3, 3.0, plank, 0, 0, d / 2 + 1.7);                                      // porche
    for (const s of [-1, 1]) pBox(0.22, 3.4, 0.22, dk, s * (w / 2 + 0.2), 0.3, d / 2 + 3.0);
    pBox(w + 0.8, 0.16, 3.2, dk, 0, 3.6, d / 2 + 1.7);
    pSign(w * 0.6, w * 0.3, cell, 0, wh - 0.1, d / 2 + 0.3, 0);                             // enseigne peinte
    const lit = cell === 12 ? 1 : (cell === 13 ? 0.9 : (cell === 15 ? 0.5 : 0));
    for (const s of [-1, 1]) { pBox(1.5, 1.7, 0.08, dk, s * w * 0.3, 1.0, d / 2 + 0.28); pWin(1.3, 1.5, s * w * 0.3, 1.1, d / 2 + 0.33, 0, lit, 0.2 + r() * 0.3); }
    for (const s of [-1, 1]) pBox(0.55, 1.15, 0.07, wood, s * 0.3, 0.9, d / 2 + 0.3);       // portes battantes
    pBox(w * 0.6, 0.1, 0.1, dk, 0, 0.9, d / 2 + 3.9); pBox(0.12, 0.9, 0.12, dk, -w * 0.3, 0, d / 2 + 3.9); pBox(0.12, 0.9, 0.12, dk, w * 0.3, 0, d / 2 + 3.9);   // barre d'attache
    pCyl(0.4, 0.4, 0.9, 8, K(0x6d4a2a), w / 2 + 0.2, 0.3, d / 2 + 2.4);                    // tonneau
    for (const s of [-1, 1]) wallWin(w, d, s > 0 ? 1 : 3, 0, 1.4, 1.0, 1.2, r, lit * 0.4, null, dk);
    const rr = d / 2 + 1.2; for (const x of [-w / 3, 0, w / 3]) pCirc(x, 1.2, rr, wh + ff + 0.3);
    GS.SB.fx = w + 1; GS.SB.fz = d + 5;
  });
}

// ---------- château d'eau en bois ----------
function waterTowerT(seed) {
  return tpl('wtower', seed, r => {
    const wood = K(0x6b4d33), iron = K(0x3d3f42), roofC = K(0x5a4a3a);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(0.32, 12.0, 0.32, wood, sx * 1.6, -3.0, sz * 1.6);
    for (const [a, b, ry] of [[0, 1.6, 0], [0, -1.6, 0]]) { pBox(3.4, 0.18, 0.18, wood, a, 3.0, b, ry); pBox(3.4, 0.18, 0.18, wood, a, 6.0, b, ry); }
    for (const s of [-1, 1]) { pBox(0.18, 0.18, 3.4, wood, s * 1.6, 3.0, 0); pBox(0.18, 0.18, 3.4, wood, s * 1.6, 6.0, 0); }
    for (const s of [-1, 1]) { pBox(0.12, 4.0, 0.12, iron, 0, 2.6, s * 1.6, 0, s * 0.52); pBox(0.12, 4.0, 0.12, iron, s * 1.6, 2.6, 0, 0, 0); }
    pBox(4.6, 0.3, 4.6, wood, 0, 8.8, 0);
    pCyl(2.0, 2.0, 3.6, 14, wood, 0, 9.1, 0); for (let i = 0; i < 4; i++) pCyl(2.06, 2.06, 0.14, 14, iron, 0, 9.4 + i * 0.9, 0);
    pCone(2.35, 1.5, 14, roofC, 0, 12.7, 0);
    pBox(0.1, 9.0, 0.1, iron, 2.15, 0.0, 0.0); pBox(0.1, 9.0, 0.1, iron, 2.5, 0.0, 0.0); for (let i = 0; i < 12; i++) pBox(0.38, 0.06, 0.06, iron, 2.33, 0.5 + i * 0.72, 0);   // échelle
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCirc(sx * 1.6, sz * 1.6, 0.5, 9.0);
    pCirc(0, 0, 0.01, 14.2, 8.7, 2.5, true);
    GS.SB.fx = 5.4; GS.SB.fz = 5.4; GS.SB.slope = 2.4;
  });
}

// ---------- pyramide à degrés (désert) / temple envahi (jungle) : au sommet, un coffre ----------
function pyramidT(seed, mossy) {
  return tpl('pyr' + (mossy ? 'M' : 'D'), seed, r => {
    const tiers = mossy ? 5 : 6, w0 = mossy ? 25 : 34, hT = mossy ? 2.8 : 3.0, shr = mossy ? 0.17 : 0.145;
    const cols = mossy ? [K(0x76806f), K(0x68715f), K(0x848c7a)] : [K(0xd8bc84), K(0xcdb079), K(0xe0c590)];
    const lip = mossy ? K(0x557a3e) : K(0xe9d3a0), dark = mossy ? K(0x1d221c) : K(0x2a2118);
    pBox(w0 + 1.2, 3.0, w0 + 1.2, cols[0], 0, -3.0, 0);
    for (let i = 0; i < tiers; i++) {
      const w = w0 * (1 - i * shr), y = i * hT, top = (i + 1) * hT;
      pBox(w, hT, w, cols[i % 3], 0, y, 0);
      pBox(w + 0.14, 0.22, w + 0.14, lip, 0, top - 0.22, 0);
      pBox(5.2, hT, 0.7, cols[(i + 1) % 3], 0, y, w / 2 + 0.25);                         // escalier central : un bloc par étage + trois marches
      for (let k = 1; k <= 3; k++) pBox(5.0, 0.1, 0.36, lip, 0, y + k * hT / 3 - 0.1, w / 2 + 0.52);
      if (mossy) for (let m = 0; m < 9; m++) {                                           // plaques de mousse
        const f = Math.floor(r() * 4), a = (r() - 0.5) * (w - 3), b = y + 0.4 + r() * (hT - 1), sw = 1.2 + r() * 2.2, sh = 0.7 + r() * 1.1;
        const g = r() < 0.5 ? K(0x4d7a3a) : K(0x3b6130);
        if (f === 0) pBox(sw, sh, 0.08, g, a, b, w / 2 + 0.05); else if (f === 1) pBox(sw, sh, 0.08, g, a, b, -w / 2 - 0.05);
        else if (f === 2) pBox(0.08, sh, sw, g, w / 2 + 0.05, b, a); else pBox(0.08, sh, sw, g, -w / 2 - 0.05, b, a);
      }
      pCirc(0, 0, w * 0.49, top); for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCirc(sx * w * 0.3, sz * w * 0.3, w * 0.22, top);
    }
    const topY = tiers * hT;
    pBox(5.2, 3.2, 4.6, cols[0], 0, topY, -1.6); pBox(1.6, 2.3, 0.1, dark, 0, topY, 0.73); pBox(6.0, 0.4, 5.4, lip, 0, topY + 3.2, -1.6);   // sanctuaire
    pBox(1.8, 0.5, 1.4, cols[1], 0, topY, 2.8);                                          // piédestal du coffre
    pCirc(0, -1.6, 3.2, topY + 3.6);
    GS.SB.pk = [{ x: 0, y: topY + 0.5, z: 2.8, kind: 'chest' }];
    GS.SB.fx = w0 + 4; GS.SB.fz = w0 + 4; GS.SB.slope = 3.4;
  });
}

// ---------- cabane de sorcière sur pilotis (marais) : fenêtres vertes la nuit ----------
function witchT(seed) {
  return tpl('witch', seed, r => {
    const wood = K(0x4a3a2a), wall = K(0x5b6044), roofC = K(0x3b2b3f), dk = K(0x241b16);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCyl(0.3, 0.24, 6.0, 7, wood, sx * 2.0, -3.4, sz * 1.8, 0, sz * 0.05, sx * 0.05);
    pBox(5.4, 0.3, 4.9, wood, 0, 2.5, 0);
    pBox(3.9, 2.5, 3.5, wall, 0, 2.8, 0);
    pRoof(3.5, 2.6, 3.9, roofC, wall, 0, 5.3, 0, Math.PI / 2, 0.6);
    pCone(0.5, 1.7, 7, roofC, 0.9, 7.2, -0.7);                                           // cheminée tordue
    pBox(1.0, 1.9, 0.12, dk, -0.7, 2.8, 1.78);
    for (const [px, pz, ry] of [[1.2, 1.78, 0], [1.96, -0.3, Math.PI / 2]]) pWin(0.8, 0.9, px, 3.5, pz + (ry ? 0 : 0), ry, 1, 1.5);   // vitres vertes
    for (let i = 0; i < 6; i++) pBox(0.95, 0.1, 0.42, wood, 1.2, 0.4 + i * 0.42, 4.55 - i * 0.4);                         // escalier
    for (const dx of [-0.5, 0.5]) pSeg(1.2 + dx, 0.4, 4.9, 1.2 + dx, 2.55, 2.5, 0.08, wood);
    pCyl(0.5, 0.36, 0.55, 9, dk, 2.0, 2.8, 1.5);                                          // chaudron
    pCyl(0.4, 0.4, 0.05, 9, K(0x3fa84a), 2.0, 3.35, 1.5);
    for (const [mx, mz] of [[-1.7, 2.1], [-1.4, 2.3], [-2.0, 2.4]]) { pCyl(0.05, 0.05, 0.3, 5, K(0xe8e3d0), mx, 2.8, mz); pSph(0.17, K(0xb3262b), mx, 3.12, mz, 1, 0.6, 1, 7); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pCirc(sx * 2.0, sz * 1.8, 0.5, 3.0);
    pCirc(0, 0, 2.5, 7.0, 2.4, 2.8, true);
    GS.SB.fx = 5.8; GS.SB.fz = 6.2; GS.SB.slope = 3.4;
  });
}

// ---------- case ronde au toit de chaume (savane, jungle) ----------
function hutT(seed) {
  return tpl('hut', seed, r => {
    const mud = pick([K(0xc9a074), K(0xbf9568), K(0xd2ac80)], r), thatch = pick([K(0xb99b4c), K(0xa88a42), K(0xc4a65a)], r);
    pCyl(2.3, 2.3, 3.4, 12, mud, 0, -2.6, 0);
    pCyl(2.2, 2.2, 2.3, 12, mud, 0, 0.0, 0);
    pCone(3.3, 1.6, 12, thatch, 0, 2.3, 0); pCone(2.6, 1.7, 12, K(0xcdb264), 0, 3.35, 0);
    pBox(0.95, 1.7, 0.15, K(0x2c211a), 0, 0.0, 2.17);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.2; if (Math.abs(a - Math.PI / 2) < 0.5) continue; pBox(0.1, 0.9, 0.1, K(0x6b4b34), Math.cos(a) * 5.0, 0, Math.sin(a) * 5.0); }
    pCirc(0, 0, 2.5, 5.0);
    GS.SB.fx = 6.2; GS.SB.fz = 6.2; GS.SB.slope = 1.8;
  });
}

// ---------- registre des modèles : genre + graine -> modèle ----------
export function getTpl(kind, s) {
  switch (kind) {
    case 'house': return houseT(s % 6);
    case 'adobe': return adobeT(s % 4);
    case 'barn': return barnT(s % 3);
    case 'cabin': return cabinT(s % 4, false);
    case 'cabinS': return cabinT(s % 4, true);
    case 'bld': return buildingT(s % 4, 2 + ((s >> 2) % 3));
    case 'church': return churchT(0);
    case 'mill': return windmillT(s % 2);
    case 'station': return stationT(0);
    case 'bill': return billboardT(s % 12);
    case 'igloo': return iglooT(0);
    case 'snowman': return snowmanT(0);
    case 'west': return westernT(s % 3, 12 + (s >> 2) % 4);
    case 'wtower': return waterTowerT(0);
    case 'pyr': return pyramidT(0, false);
    case 'temple': return pyramidT(0, true);
    case 'witch': return witchT(0);
    case 'hut': return hutT(s % 3);
  }
  return houseT(0);
}

// =====================================================================================================
//                                       PLACEMENT
// =====================================================================================================
export const SITES = new Map();
export const roadX = (z, k) => k * ROAD_SP + wig(z, k);
export const roadWd = (z, k) => Math.cos(z * 0.003 + k * 1.7) * 0.3 + Math.cos(z * 0.0011 + k * 3.1) * 0.275;     // dérivée de wig : cap de la route

// la ville (65-city.js) occupe un rectangle de 720 x 744 m + 90 m de raccord : ni maison, ni poteau, ni balise dedans
const inCityZone = (x, z) => GS.CITY.mask(x, z) > 0.02;
function trySite(out, kind, seed, x, z, ry) {
  const T = getTpl(kind, seed), rr = T.rad;
  if (inCityZone(x, z) || inCityZone(x + rr + 6, z) || inCityZone(x - rr - 6, z) || inCityZone(x, z + rr + 6) || inCityZone(x, z - rr - 6)) return false;
  for (const s of out) if (Math.hypot(s.x - x, s.z - z) < s.T.rad + rr + 1.0) return false;
  const c = Math.cos(ry), sn = Math.sin(ry), hx = T.fx * 0.4, hz = T.fz * 0.4;
  let hmax = -1e9, hmin = 1e9;
  for (let q = 0; q < 5; q++) {
    const u = q === 0 ? 0 : (q & 1 ? -hx : hx), v = q === 0 ? 0 : (q & 2 ? -hz : hz);
    const h = surfaceAt(x + u * c + v * sn, z - u * sn + v * c);
    if (h > hmax) hmax = h; if (h < hmin) hmin = h;
  }
  if (hmin < -4.5 || hmax - hmin > T.slope) return false;
  out.push({ kind, seed, x, z, ry, T, y: hmax, ri: rr + 0.5, ro: rr + 4 });
  return true;
}

export function genSites(cx, cz) {
  const key = cx + ',' + cz, hit = SITES.get(key);
  if (hit) return hit;
  const out = [], x0 = cx * CH, z0 = cz * CH, xc = x0 + CH / 2, zc = z0 + CH / 2;
  SITES.set(key, out);
  const rs = mulberry32(((h2(cx * 7 + 3, cz * 13 + 5) * 4294967296) ^ 0x2545f491) >>> 0);
  const k = Math.round(xc / ROAD_SP);
  if (Math.abs(roadX(zc, k) - xc) < CH / 2 + 2 * 60) roadside(out, rs, x0, z0, k, cx, cz);
  offroad(out, rs, x0, z0);
  return out;
}

// bâtiments le long de la route : villages (bruit lent le long de la route) et fermes isolées
function roadside(out, rs, x0, z0, k, cx, cz) {
  const N = 5, step = (CH - 32) / N, churchHere = h2(cx * 3 + 77, cz * 5 + 99) < 0.22, stHere = h2(cx * 11 + 5, cz * 7 + 2) < 0.055;
  for (let i = 0; i < N; i++) {
    for (const side of [1, -1]) {
      const a = rs(), b = rs(), c = rs(), e = rs();                       // 4 tirages par créneau, toujours les mêmes : le monde reste identique quelle que soit la branche
      const zs = z0 + 16 + (i + 0.2 + 0.6 * b) * step;
      const wd = roadWd(zs, k), nn = 1 / Math.sqrt(1 + wd * wd), rx = roadX(zs, k);
      if (rx < x0 || rx >= x0 + CH) continue;                           // l'axe de la route est dans le chunk voisin : c'est lui qui s'en occupe
      biomeAt(rx + side * 40 * nn, zs - side * wd * 40 * nn);
      const bi = dominantBiome(), vil = vn(zs * 0.0012 + k * 31.7, 11.1), village = vil > 0.6;
      let kind = null; const seed = Math.floor(e * 1000);
      switch (bi) {
        case B_PLAINS: case B_FOREST: case B_BIRCH:
          if (village) {
            if (churchHere && i === 2 && side === 1) kind = 'church';
            else kind = a < 0.5 ? 'house' : a < 0.68 ? 'bld' : a < 0.76 ? 'barn' : a < 0.8 ? 'bill' : null;
          } else kind = a < 0.05 ? 'house' : a < 0.075 ? 'barn' : a < 0.085 ? 'mill' : a < 0.095 ? 'bill' : null;
          break;
        case B_TAIGA: kind = a < 0.12 ? 'cabinS' : a < 0.14 ? 'snowman' : (village && a < 0.3 ? 'house' : null); break;
        case B_TUNDRA: kind = a < 0.06 ? 'igloo' : a < 0.12 ? 'cabinS' : a < 0.145 ? 'snowman' : null; break;
        case B_SAVANNA: kind = village ? (a < 0.55 ? 'hut' : a < 0.7 ? 'adobe' : null) : (a < 0.04 ? 'hut' : a < 0.05 ? 'bill' : null); break;
        case B_JUNGLE: kind = village ? (a < 0.4 ? 'hut' : null) : (a < 0.025 ? 'hut' : null); break;
        case B_DESERT: kind = village ? (a < 0.6 ? 'adobe' : a < 0.65 ? 'bill' : null) : (a < 0.03 ? 'adobe' : a < 0.05 ? 'bill' : null); break;
        case B_BADLANDS: kind = village ? (a < 0.62 ? 'west' : a < 0.7 ? 'wtower' : null) : (a < 0.03 ? 'west' : a < 0.045 ? 'wtower' : null); break;
        case B_SWAMP: kind = a < 0.04 ? 'witch' : a < 0.1 ? 'cabin' : null; break;
      }
      if (stHere && i === 2 && side === 1 && bi !== B_TUNDRA && bi !== B_SWAMP) kind = 'station';
      if (!kind) continue;
      const T = getTpl(kind, seed);
      const off = 15.5 + (kind === 'station' ? 11 : T.fz / 2) + c * 6;
      const sx = rx + side * nn * off, sz = zs - side * wd * nn * off;
      let ry = Math.atan2(-side, side * wd) + (c - 0.5) * 0.16;
      if (kind === 'bill') ry += side * 0.93;
      trySite(out, kind, seed, sx, sz, ry);
    }
  }
}

// découvertes loin de la route : à trouver en volant ou en s'écartant
function offroad(out, rs, x0, z0) {
  const a = rs(), bx = rs(), bz = rs(), c = rs(), e = rs();
  const x = x0 + 30 + bx * (CH - 60), z = z0 + 30 + bz * (CH - 60);
  if (Math.abs(roadOffset(x, z)) < 60) return;
  biomeAt(x, z);
  const bi = dominantBiome(), seed = Math.floor(e * 1000);
  let kind = null;
  switch (bi) {
    case B_PLAINS: kind = a < 0.04 ? 'barn' : a < 0.065 ? 'mill' : a < 0.085 ? 'house' : null; break;
    case B_FOREST: case B_BIRCH: kind = a < 0.045 ? 'cabin' : a < 0.06 ? 'house' : null; break;
    case B_TAIGA: kind = a < 0.06 ? 'cabinS' : a < 0.075 ? 'snowman' : null; break;
    case B_TUNDRA: kind = a < 0.045 ? 'igloo' : a < 0.06 ? 'snowman' : null; break;
    case B_DESERT: kind = a < 0.015 ? 'pyr' : a < 0.04 ? 'adobe' : null; break;
    case B_BADLANDS: kind = a < 0.03 ? 'west' : a < 0.045 ? 'wtower' : null; break;
    case B_JUNGLE: kind = a < 0.02 ? 'temple' : a < 0.045 ? 'hut' : null; break;
    case B_SWAMP: kind = a < 0.05 ? 'witch' : null; break;
    case B_SAVANNA: kind = a < 0.05 ? 'hut' : a < 0.065 ? 'adobe' : null; break;
  }
  if (!kind) return;
  trySite(out, kind, seed, x, z, c * Math.PI * 2);
}

// zones où ni arbre ni rocher ne doivent pousser : les sites des 9 chunks voisins
function chunkBlockers(cx, cz) {
  const list = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const s of genSites(cx + dx, cz + dz)) list.push(s);
  return list;
}
GS.chunkBlockers = chunkBlockers;

// =====================================================================================================
//                                       MISE EN CHUNK
// =====================================================================================================
function bakeGeo(list, g, lx, y, lz, c, s, jit) {
  if (!g) return;
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length;
  const op = new Float32Array(n), on = new Float32Array(n);
  for (let i = 0; i < n; i += 3) {
    op[i] = lx + P[i] * c + P[i + 2] * s; op[i + 1] = y + P[i + 1]; op[i + 2] = lz - P[i] * s + P[i + 2] * c;
    on[i] = N[i] * c + N[i + 2] * s; on[i + 1] = N[i + 1]; on[i + 2] = -N[i] * s + N[i + 2] * c;
  }
  let oc = null;
  if (g.attributes.color) {
    const C = g.attributes.color.array;
    if (jit === 1) oc = C; else { oc = new Float32Array(C.length); for (let i = 0; i < C.length; i++) oc[i] = C[i] * jit; }
  }
  list.push({ p: op, n: on, c: oc, u: g.attributes.uv ? g.attributes.uv.array : null });
}
function mergeBaked(list) {
  let total = 0, hasC = false, hasU = false;
  for (const e of list) { total += e.p.length; if (e.c) hasC = true; if (e.u) hasU = true; }
  const pos = new Float32Array(total), nor = new Float32Array(total), col = hasC ? new Float32Array(total) : null, uv = hasU ? new Float32Array(total / 3 * 2) : null;
  let o = 0, u = 0;
  for (const e of list) {
    pos.set(e.p, o); nor.set(e.n, o); if (col && e.c) col.set(e.c, o); if (uv && e.u) uv.set(e.u, u);
    o += e.p.length; u += e.p.length / 3 * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// bornes, balises blanches, poteaux téléphoniques et leurs fils, le long de la route
function roadProps(acc, solids, cx, cz, x0, z0) {
  const k = Math.round((x0 + CH / 2) / ROAD_SP);
  if (Math.abs(roadX(z0 + CH / 2, k) - (x0 + CH / 2)) > CH / 2 + 2 * 60) return;
  const inX = x => x >= x0 && x < x0 + CH;
  sbBegin();
  const white = K(0xf2efe6), red = K(0xc23a2c), black = K(0x222426), wood = K(0x5b4630), grey = K(0x9aa3a8);
  // balises de rive tous les 24 m (bande noire + catadioptre), borne rouge et blanche à chaque chunk
  for (let z = Math.ceil(z0 / 24) * 24; z < z0 + CH; z += 24) {
    for (const side of [-1, 1]) {
      const wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = (ROAD_HALF + 1.15) * side;
      const x = roadX(z, k) + nn * off, zz = z - wd * nn * off;
      if (!inX(x) || inCityZone(x, zz)) continue;
      const y = surfaceAt(x, zz), ry = Math.atan(wd);
      pBox(0.13, 0.95, 0.13, white, x - x0, y - 0.05, zz - z0, ry); pBox(0.14, 0.2, 0.14, black, x - x0, y + 0.5, zz - z0, ry);
      pBox(0.06, 0.1, 0.02, red, x - x0 - Math.sin(ry) * 0.0, y + 0.72, zz - z0, ry);
    }
  }
  {
    const z = z0 + CH * 0.5 + (h2(cx * 5 + 2, cz * 3 + 8) - 0.5) * 50, wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = ROAD_HALF + 2.6;
    const x = roadX(z, k) + nn * off, zz = z - wd * nn * off;
    if (inX(x) && !inCityZone(x, zz)) {
      const y = surfaceAt(x, zz), ry = Math.atan(wd) - Math.PI / 2 + 0.2;
      pBox(0.36, 0.62, 0.22, white, x - x0, y - 0.05, zz - z0, ry); pBox(0.38, 0.22, 0.24, red, x - x0, y + 0.57, zz - z0, ry);
    }
  }
  // poteaux : par plages (le bruit les allume et les éteint le long de la route)
  const P = 38, i0 = Math.ceil(z0 / P) - 1, i1 = Math.floor((z0 + CH - 0.001) / P);
  const polePos = i => {
    const z = i * P + (h2(i * 5 + 1, k * 3 + 7) - 0.5) * 4, wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = 11.6;
    return [roadX(z, k) + nn * off, z - wd * nn * off];
  };
  const has = i => { if (vn(i * P * 0.0016 + k * 13.1, 7.7) <= 0.36) return false; const q = polePos(i); return !inCityZone(q[0], q[1]); };   // pas de poteau dans la ville
  const poleAt = i => {
    const z = i * P + (h2(i * 5 + 1, k * 3 + 7) - 0.5) * 4, wd = roadWd(z, k), nn = 1 / Math.sqrt(1 + wd * wd), off = 11.6;
    const x = roadX(z, k) + nn * off, zz = z - wd * nn * off;
    return { x, z: zz, y: surfaceAt(x, zz), ry: Math.atan(wd), nx: nn, nz: -wd * nn };
  };
  const wires = [-0.95, 0, 0.95];
  for (let i = i0; i <= i1; i++) {
    if (!has(i)) continue;
    const p = poleAt(i);
    if (p.z >= z0 && p.z < z0 + CH && inX(p.x)) {
      pCyl(0.2, 0.15, 9.6, 7, wood, p.x - x0, p.y - 0.3, p.z - z0);
      pBox(2.4, 0.14, 0.14, wood, p.x - x0, p.y + 8.3, p.z - z0, p.ry);
      pBox(0.14, 0.14, 1.6, wood, p.x - x0, p.y + 7.4, p.z - z0, p.ry + 0.0);
      for (const o of wires) pBox(0.1, 0.18, 0.1, grey, p.x - x0 + p.nx * o, p.y + 8.44, p.z - z0 + p.nz * o);
      solids.push({ x: p.x, z: p.z, r: 0.32, h: p.y, cb: 0, ct: 9.4, cr: 0.32 });
    }
    if (p.z >= z0 && p.z < z0 + CH && inX(p.x) && has(i + 1)) {
      const q = poleAt(i + 1);
      for (const o of wires) {
        const ax = p.x + p.nx * o, az = p.z + p.nz * o, ay = p.y + 8.6, bx = q.x + q.nx * o, bz = q.z + q.nz * o, by = q.y + 8.6;
        let px = ax, py = ay, pz = az;
        for (let j = 1; j <= 4; j++) {
          const t = j / 4, nx = ax + (bx - ax) * t, nz = az + (bz - az) * t, ny = ay + (by - ay) * t - 2.4 * t * (1 - t);
          pSeg(px - x0, py, pz - z0, nx - x0, ny, nz - z0, 0.045, DARK);
          px = nx; py = ny; pz = nz;
        }
      }
    }
  }
  const T = sbEnd();
  if (T.s) { const p = T.s.attributes; acc.s.push({ p: p.position.array, n: p.normal.array, c: p.color.array, u: null }); T.s = null; }
}

const structCache = { mill: null };
// pales des moulins (le seul élément animé des structures) : un tour en 15 à 25 s
export function updateStructAnims(dt) {
  for (const c of chunks.values()) if (c.anims) for (const a of c.anims) a.m.rotation.z += dt * a.spin;
}
function bakeChunkStructures(cx, cz, x0, z0) {
  const sites = genSites(cx, cz), acc = { s: [], w: [], g: [] }, solids = [], svc = [], pk = [], anims = [];
  let ext = 0;
  for (const st of sites) {
    const T = st.T, c = Math.cos(st.ry), s = Math.sin(st.ry), lx = st.x - x0, lz = st.z - z0;
    const jit = 0.95 + 0.1 * h2(Math.floor(st.x), Math.floor(st.z));
    bakeGeo(acc.s, T.s, lx, st.y, lz, c, s, jit); bakeGeo(acc.w, T.w, lx, st.y, lz, c, s, 1); bakeGeo(acc.g, T.g, lx, st.y, lz, c, s, 1);
    for (const q of T.circ) {
      solids.push({ x: st.x + q[0] * c + q[1] * s, z: st.z - q[0] * s + q[1] * c, r: q[2], h: st.y, cb: q[4], ct: q[3], cr: q[5], air: q[6] });
    }
    for (const v of T.svc) svc.push({ x: st.x + v.x * c + v.z * s, z: st.z - v.x * s + v.z * c, r: v.r, type: v.type, y: st.y });
    for (const p of (T.pk || [])) pk.push({ x: st.x + p.x * c + p.z * s, y: st.y + p.y, z: st.z - p.x * s + p.z * c, kind: p.kind, site: st });
    if (st.kind === 'mill') {
      const B = windmillBlades(), hub = MILL_HUB;
      const m = new THREE.Mesh(B.s, structMat);
      m.position.set(lx + hub[0] * c + hub[2] * s, st.y + hub[1], lz - hub[0] * s + hub[2] * c);
      m.rotation.order = 'YXZ'; m.rotation.y = st.ry; m.rotation.z = h2(Math.floor(st.x), 3) * 6.28;
      m.userData.kind = 'struct'; m.userData.shared = true; m.castShadow = true; m.receiveShadow = true;
      anims.push({ m, spin: 0.45 + 0.35 * h2(Math.floor(st.z), 5) });
    }
    ext = Math.max(ext, Math.abs(lx - CH / 2) + T.rad - CH / 2, Math.abs(lz - CH / 2) + T.rad - CH / 2);
  }
  roadProps(acc, solids, cx, cz, x0, z0);
  const meshes = [];
  const add = (list, mat, kind, lit) => {
    if (!list.length) return;
    const m = new THREE.Mesh(mergeBaked(list), mat);
    m.userData.kind = kind; m.userData.own = true; m.receiveShadow = kind === 'struct'; m.castShadow = kind === 'struct';
    meshes.push(m);
  };
  add(acc.s, structMat, 'struct'); add(acc.w, winMat, 'win'); add(acc.g, signMat, 'sign');
  for (const a of anims) meshes.push(a.m);
  return { meshes, solids, svc, pk, anims, ext: Math.max(0, ext) };
}
GS.bakeChunkStructures = bakeChunkStructures;
