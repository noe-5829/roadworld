// Relief final (relief naturel + routes + villes aplatis), pentes et couleur du sol. Fonctions pures de (x, z).
import { lerp, ss, noise2 } from './noise.js';
import { naturalHeight, biomeAt, SEA } from './shape.js';
import { roadX, roadZ, nearestRoad, roadHeight, roadAllowed, settlementNear, settlementWeight, halfWidth, S } from './roads.js';
import { lin, mix } from './builder.js';

const TALUS_MAX = 80;
const talus = (dh) => Math.min(TALUS_MAX, Math.max(26, 2.3 * Math.abs(dh)));   // pente moyenne ≤ 0,45, pointe ≈ 0,65 (33°)

/** Hauteur du sol (m) : ce que touchent les roues et les pieds. */
export function heightAt(x, z) {
  let h = naturalHeight(x, z);
  // Relief aplati par les routes : la plus proche route verticale (V) et la plus proche horizontale (H), chacune avec son profil en travers PLAT.
  // Près d'un carrefour les deux se mélangent, puis le carrefour devient un plateau plat (sinon la route la plus proche « gagne » et le sol
  // recouvre l'autre chaussée par endroits).
  let iV = Math.round(x / S), dV = Infinity, cxV = 0;
  for (let i = iV - 1; i <= iV + 1; i++) { const c = roadX(i, z), d = Math.abs(x - c); if (d < dV) { dV = d; iV = i; cxV = c; } }
  let jH = Math.round(z / S), dH = Infinity, czH = 0;
  for (let j = jH - 1; j <= jH + 1; j++) { const c = roadZ(j, x), d = Math.abs(z - c); if (d < dH) { dH = d; jH = j; czH = c; } }
  const hwV = halfWidth(iV), hwH = halfWidth(jH);
  let kV = 0, kH = 0, hV = 0, hH = 0;
  // Talus : 26 m de large au moins, davantage quand la route domine un creux (ou entaille une butte), pour ne pas faire de falaise au bord.
  if (dV < hwV + 2 + TALUS_MAX) { hV = roadHeight(cxV, z); kV = (1 - ss(hwV + 2, hwV + 2 + talus(hV - h), dV)) * ss(0.5, 0.95, roadAllowed(cxV, z)); }
  if (dH < hwH + 2 + TALUS_MAX) { hH = roadHeight(x, czH); kH = (1 - ss(hwH + 2, hwH + 2 + talus(hH - h), dH)) * ss(0.5, 0.95, roadAllowed(x, czH)); }
  if (kV > 0 || kH > 0) {
    // Chaque route devient un plateau de niveau « hJ » autour de chaque carrefour (hauteur du croisement) : les deux chaussées
    // se rejoignent exactement et leur profil en travers reste plat, donc plus de sol qui recouvre la route.
    const jx = iV * S, jz = jH * S;
    const pV = 1 - ss(9, 40, Math.abs(z - jz)), pH = 1 - ss(9, 40, Math.abs(x - jx));
    if ((kV > 0 && pV > 0) || (kH > 0 && pH > 0)) {
      const hJ = roadHeight(jx, jz);
      if (kV > 0 && pV > 0) hV = lerp(hV, hJ, pV);
      if (kH > 0 && pH > 0) hH = lerp(hH, hJ, pH);
    }
    const t = kV > 0 && kH > 0 ? (kV * hV + kH * hH) / (kV + kH) : kV > 0 ? hV : hH;
    h = lerp(h, t, 1 - (1 - kV) * (1 - kH));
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

import { BW, mixv, ss as gss, vn, B_TUNDRA, B_TAIGA, B_PLAINS, B_FOREST, B_JUNGLE, B_SAVANNA, B_DESERT, B_BADLANDS, B_SWAMP, B_BIRCH, LIFT, biomeWeights } from './relief.js';
import { snowLine } from './shape.js';

const P = { concrete: lin(0x8d9094), verge: lin(0x6f6a4d) };

// ----- champs (blé, maïs) : grandes taches de prairie, loin des routes et des villages --------------------------------
// Le sol est peint (visible de loin, aucun triangle en plus) ; les touffes, près du joueur, sont posées par crops.js aux mêmes endroits.
export const FIELD = 0.6;
const P_WHEAT = [0.74, 0.62, 0.25].map((c) => Math.pow(c, 2.2)), P_CORN = [0.36, 0.45, 0.13].map((c) => Math.pow(c, 2.2)), P_STUBBLE = [0.77, 0.69, 0.44].map((c) => Math.pow(c, 2.2));
export const fieldNoise = (x, z) => noise2(x / 70, z / 70, 11);
export const fieldKind = (x, z) => (noise2(x / 260 + 9, z / 260, 12) > 0.5 ? 'corn' : 'wheat');
export const fieldGround = (x, z, h) => h >= SEA + 3 && h <= 60 && biomeAt(x, z, h) === 'plains' && !settlementNear(x, z);
/** Champ de blé moissonné : chaume pâle et bottes de foin (fields.js), pas de blé debout. */
export const isHarvested = (x, z) => fieldKind(x, z) === 'wheat' && noise2(x / 230, z / 230 + 17, 13) > 0.55;
/** Vrai s'il pousse des cultures en (x, z), h = hauteur du sol. */
export const isField = (x, z, h) => fieldNoise(x, z) > FIELD && nearestRoad(x, z).d >= 16 && fieldGround(x, z, h);

/** Couleur du sol : celle de Goofy (mélange continu des biomes, plages, roche, neige). ny = composante verticale de la normale. Valeurs brutes de Goofy. */
export function groundColor(x, z, h, ny, out) {
  biomeWeights(x, z);
  const hg = h - LIFT, slope = Math.sqrt(Math.max(0, 1 - ny * ny)) / Math.max(0.2, ny);
  const dn = vn(x * 0.06, z * 0.06), big = vn(x * 0.012 + 77, z * 0.012 + 13), mid = vn(x * 0.03 + 5, z * 0.03 + 3);
  const sh = 0.78 + dn * 0.28 + big * 0.22;
  let r = 0, g = 0, b = 0, w;
  w = BW[B_TUNDRA]; if (w > 0) { const pt = gss(0.62, 0.8, big); r += w * (0.9 - 0.25 * pt); g += w * (0.93 - 0.22 * pt); b += w * (0.96 - 0.18 * pt); }
  w = BW[B_TAIGA]; if (w > 0) { const ps = gss(0.4, 0.6, mid); r += w * mixv(0.14 * sh, 0.88, ps); g += w * mixv(0.27 * sh, 0.92, ps); b += w * mixv(0.18 * sh, 0.94, ps); }
  w = BW[B_PLAINS]; if (w > 0) { const l = gss(0.45, 0.7, big); r += w * mixv(0.30, 0.42, l) * sh; g += w * mixv(0.56, 0.64, l) * sh; b += w * mixv(0.18, 0.2, l) * sh; }
  w = BW[B_FOREST]; if (w > 0) { r += w * 0.15 * sh; g += w * 0.38 * sh; b += w * 0.14 * sh; }
  w = BW[B_JUNGLE]; if (w > 0) { r += w * 0.08 * sh; g += w * 0.46 * sh; b += w * 0.1 * sh; }
  w = BW[B_SAVANNA]; if (w > 0) { const p = gss(0.4, 0.65, mid); r += w * mixv(0.66, 0.5, p) * sh; g += w * mixv(0.57, 0.42, p) * sh; b += w * mixv(0.22, 0.18, p) * sh; }
  w = BW[B_DESERT]; if (w > 0) { const rp = 0.9 + 0.2 * dn; r += w * 0.83 * rp; g += w * 0.72 * rp; b += w * 0.47 * rp; }
  w = BW[B_BADLANDS];
  if (w > 0) {
    const band = 0.5 + 0.5 * Math.sin(hg * 1.1 + big * 3), band2 = 0.5 + 0.5 * Math.sin(hg * 0.37 + 1.3);
    const cr = mixv(0.72, 0.88, band), cg = mixv(0.36, 0.64, band), cb = mixv(0.2, 0.38, band);
    r += w * mixv(cr, 0.6, band2 * 0.5); g += w * mixv(cg, 0.28, band2 * 0.5); b += w * mixv(cb, 0.22, band2 * 0.5);
  }
  w = BW[B_SWAMP]; if (w > 0) { r += w * (0.16 + 0.05 * dn) * sh; g += w * (0.27 + 0.05 * dn) * sh; b += w * 0.13 * sh; }
  w = BW[B_BIRCH]; if (w > 0) { r += w * 0.33 * sh; g += w * 0.58 * sh; b += w * 0.17 * sh; }
  const sand = (1 - gss(-12, -7, hg)) * (1 - 0.85 * Math.min(1, BW[B_SWAMP] * 1.2)), sk = 0.85 + dn * 0.2;                          // plages
  r = mixv(r, 0.78 * sk, sand); g = mixv(g, 0.7 * sk, sand); b = mixv(b, 0.5 * sk, sand);
  const hotW = BW[B_DESERT] + BW[B_BADLANDS] + BW[B_SAVANNA];                       // roche
  const rock = Math.max(gss(48, 80, hg), gss(0.6, 1.6, slope)), rk = 0.8 + dn * 0.35;
  r = mixv(r, mixv(0.43, 0.6, hotW) * rk, rock); g = mixv(g, mixv(0.42, 0.45, hotW) * rk, rock); b = mixv(b, mixv(0.43, 0.35, hotW) * rk, rock);
  const ss0 = snowLine() - LIFT, snow = gss(ss0, ss0 + 14, hg) * (1 - gss(0.8, 1.8, slope) * 0.6);   // neige : plus basse dans les biomes froids
  r = mixv(r, 0.93, snow); g = mixv(g, 0.95, snow); b = mixv(b, 0.98, snow);
  out[0] = Math.pow(r, 2.2); out[1] = Math.pow(g, 2.2); out[2] = Math.pow(b, 2.2);   // les couleurs de Goofy étaient écrites pour un rendu sans gamma : en sRGB il faut les passer en linéaire
  const rr = nearestRoad(x, z);
  // champs : bords fondus, sillons de teinte légère (nuances du sol gardées)
  const f = gss(FIELD - 0.03, FIELD + 0.03, fieldNoise(x, z)) * gss(14, 20, rr.d);
  if (f > 0 && fieldGround(x, z, h)) {
    const corn = fieldKind(x, z) === 'corn', c = corn ? P_CORN : isHarvested(x, z) ? P_STUBBLE : P_WHEAT, k = f * (corn ? 0.6 : 0.7), tone = 0.85 + dn * 0.3;
    out[0] += (c[0] * tone - out[0]) * k; out[1] += (c[1] * tone - out[1]) * k; out[2] += (c[2] * tone - out[2]) * k;
  }
  // abords de route : herbe usée ; villes : sol bétonné
  if (rr.d < rr.half + 3.5) { const k = 1 - ss(rr.half, rr.half + 3.5, rr.d); const a = mix(out, P.verge, k * 0.8 * roadAllowed(x, z)); out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; }
  const s = settlementNear(x, z);
  if (s) { const w2 = s.kind === 'city' ? 1 - ss(0, 30, Math.max(Math.abs(x - s.x) - 345, Math.abs(z - s.z) - 357)) : ss(s.r0, s.r0 - 30, Math.hypot(x - s.x, z - s.z)) * 0.5; const a = mix(out, P.concrete, w2); out[0] = a[0]; out[1] = a[1]; out[2] = a[2]; }
  return out;
}
