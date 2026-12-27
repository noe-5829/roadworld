// Groupe de modules (22-chunks.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { camera, scene } from '../render/render-1.js';
import { BW, B_BADLANDS, B_BIRCH, B_DESERT, B_FOREST, B_JUNGLE, B_PLAINS, B_SAVANNA, B_SWAMP, B_TAIGA, B_TUNDRA, CH, FLOWER_COLORS, GEO, SEG, SP, biomeAt, clamp, dominantBiome, h2, heightAt, leafTint, makeInstances, mixv, mulberry32, roadOffset, ss, terrainMat, vn, surfaceAt } from './world-1.js';

// ======== world/22-chunks.js ========
// ================= chunks =================
export const chunks = new Map();
GS.pending = [];
let lastCx = null;
let lastCz = null;

const lerp3 = (out, a, b, t) => { out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t; };
const _c = [0, 0, 0];
const _p = [0, 0, 0];

function terrainColor(out, o, h, slope, wx, wz) {
  biomeAt(wx, wz);
  const dn = vn(wx * 0.06, wz * 0.06);
  const big = vn(wx * 0.012 + 77, wz * 0.012 + 13);
  const mid = vn(wx * 0.03 + 5, wz * 0.03 + 3);
  const sh = 0.78 + dn * 0.28 + big * 0.22;
  let r = 0, g = 0, b = 0, w;

  w = BW[B_TUNDRA];
  if (w > 0) { const pt = ss(0.62, 0.8, big); r += w * (0.9 - 0.25 * pt); g += w * (0.93 - 0.22 * pt); b += w * (0.96 - 0.18 * pt); }
  w = BW[B_TAIGA];
  if (w > 0) { const ps = ss(0.4, 0.6, mid); r += w * mixv(0.14 * sh, 0.88, ps); g += w * mixv(0.27 * sh, 0.92, ps); b += w * mixv(0.18 * sh, 0.94, ps); }
  w = BW[B_PLAINS];
  if (w > 0) { const l = ss(0.45, 0.7, big); r += w * mixv(0.30, 0.42, l) * sh; g += w * mixv(0.56, 0.64, l) * sh; b += w * mixv(0.18, 0.2, l) * sh; }
  w = BW[B_FOREST];
  if (w > 0) { r += w * 0.15 * sh; g += w * 0.38 * sh; b += w * 0.14 * sh; }
  w = BW[B_JUNGLE];
  if (w > 0) { r += w * 0.08 * sh; g += w * 0.46 * sh; b += w * 0.1 * sh; }
  w = BW[B_SAVANNA];
  if (w > 0) { const p = ss(0.4, 0.65, mid); r += w * mixv(0.66, 0.5, p) * sh; g += w * mixv(0.57, 0.42, p) * sh; b += w * mixv(0.22, 0.18, p) * sh; }
  w = BW[B_DESERT];
  if (w > 0) { const rp = 0.9 + 0.2 * dn; r += w * 0.83 * rp; g += w * 0.72 * rp; b += w * 0.47 * rp; }
  w = BW[B_BADLANDS];
  if (w > 0) {
    const band = 0.5 + 0.5 * Math.sin(h * 1.1 + big * 3);
    const band2 = 0.5 + 0.5 * Math.sin(h * 0.37 + 1.3);
    _c[0] = 0.72; _c[1] = 0.36; _c[2] = 0.2; _p[0] = 0.88; _p[1] = 0.64; _p[2] = 0.38;
    lerp3(_c, _c, _p, band);
    r += w * mixv(_c[0], 0.6, band2 * 0.5); g += w * mixv(_c[1], 0.28, band2 * 0.5); b += w * mixv(_c[2], 0.22, band2 * 0.5);
  }
  w = BW[B_SWAMP];
  if (w > 0) { r += w * (0.16 + 0.05 * dn) * sh; g += w * (0.27 + 0.05 * dn) * sh; b += w * 0.13 * sh; }
  w = BW[B_BIRCH];
  if (w > 0) { r += w * 0.33 * sh; g += w * 0.58 * sh; b += w * 0.17 * sh; }
  // plages
  const sand = 1 - ss(-12, -7, h), sk = 0.85 + dn * 0.2;
  r = mixv(r, 0.78 * sk, sand); g = mixv(g, 0.7 * sk, sand); b = mixv(b, 0.5 * sk, sand);
  // roche
  const hotW = BW[B_DESERT] + BW[B_BADLANDS] + BW[B_SAVANNA];
  const rock = Math.max(ss(52, 68, h), ss(0.75, 1.15, slope)), rk = 0.8 + dn * 0.35;
  r = mixv(r, mixv(0.43, 0.6, hotW) * rk, rock); g = mixv(g, mixv(0.42, 0.45, hotW) * rk, rock); b = mixv(b, mixv(0.43, 0.35, hotW) * rk, rock);
  // neige : plus basse dans les biomes froids
  const cold = BW[B_TUNDRA] + BW[B_TAIGA];
  const snowStart = mixv(96, 26, cold);
  const snow = ss(snowStart, snowStart + 14, h) * (1 - ss(0.9, 1.4, slope) * 0.6);
  r = mixv(r, 0.93, snow); g = mixv(g, 0.95, snow); b = mixv(b, 0.98, snow);
  out[o] = r; out[o + 1] = g; out[o + 2] = b;
  GS.CITY.tint(out, o, wx, wz);
}

// forme de collision de chaque arbre à l'échelle 1 : [bas du houppier, sommet, rayon du houppier]
const TREEQ = {
  pine: [1.4, 10.3, 2.3], snowpine: [1.4, 10.3, 2.3], oak: [3.2, 9.0, 3.3], birch: [3.5, 8.4, 2.4], cactus: [0, 4.7, 0.65],
  palm: [5.8, 9.0, 3.8], jungle: [9.0, 14.2, 5.0], acacia: [4.8, 7.2, 4.0], willow: [2.0, 7.6, 3.6]
};
const DENS = [0.015, 0.55, 0.05, 0.75, 0.88, 0.07, 0.012, 0.008, 0.62, 0.85];
const GRASSD = [0.05, 0.2, 0.85, 0.55, 0.7, 0.7, 0.02, 0.04, 0.7, 0.85];
const BUSHD = [0.02, 0.25, 0.1, 0.35, 0.5, 0.1, 0.04, 0.02, 0.35, 0.3];
const FLOWD = [0, 0, 0.5, 0.2, 0.15, 0.1, 0, 0, 0.05, 0.6];
const ROCKD = [0.1, 0.06, 0.04, 0.05, 0.04, 0.08, 0.12, 0.2, 0.05, 0.03];
export function rouletteBiome(u) {
  let acc = 0;
  for (let i = 0; i < 10; i++) { acc += BW[i]; if (u < acc) return i; }
  return dominantBiome();
}
function vegKind(b, r) {
  switch (b) {
    case B_TUNDRA: return 'snowpine';
    case B_TAIGA: return r < 0.85 ? 'snowpine' : 'pine';
    case B_PLAINS: return r < 0.7 ? 'oak' : 'birch';
    case B_FOREST: return r < 0.5 ? 'oak' : (r < 0.65 ? 'pine' : 'birch');
    case B_JUNGLE: return r < 0.55 ? 'jungle' : (r < 0.8 ? 'palm' : 'oak');
    case B_SAVANNA: return r < 0.85 ? 'acacia' : 'oak';
    case B_DESERT: return r < 0.85 ? 'cactus' : 'palm';
    case B_SWAMP: return r < 0.65 ? 'willow' : 'oak';
    case B_BIRCH: return r < 0.9 ? 'birch' : 'oak';
    default: return 'cactus';
  }
}

// rien ne flotte (agent 14) : sur une pente, on descend l'objet jusqu'à ce que tout son pied touche le sol
const FEET = new Map();
function feetOf(g) {
  let feet = FEET.get(g);
  if (!feet) {
    if (!g.boundingBox) g.computeBoundingBox();
    const P = g.attributes.position, low = g.boundingBox.min.y + 0.25, seen = new Set(); feet = [];
    for (let i = 0; i < P.count; i++) {
      const key = P.getX(i).toFixed(2) + ',' + P.getZ(i).toFixed(2);
      if (P.getY(i) < low && !seen.has(key)) { seen.add(key); feet.push([P.getX(i), P.getY(i), P.getZ(i)]); }
    }
    FEET.set(g, feet);
  }
  return feet;
}
function settle(im, cx, cz) {
  const feet = feetOf(im.geometry), a = im.instanceMatrix.array;
  for (let i = 0; i < im.count; i++) {
    const o = i * 16; let gap = 0;
    for (const [x, y, z] of feet) {
      const wx = cx * CH + a[o] * x + a[o + 4] * y + a[o + 8] * z + a[o + 12], wz = cz * CH + a[o + 2] * x + a[o + 6] * y + a[o + 10] * z + a[o + 14];
      gap = Math.max(gap, a[o + 1] * x + a[o + 5] * y + a[o + 9] * z + a[o + 13] - surfaceAt(wx, wz));
    }
    if (gap > 0.2) a[o + 13] -= gap - 0.05;
  }
}

export function buildChunk(cx, cz) {
  const x0 = cx * CH, z0 = cz * CH;
  const M = SEG + 3;
  const hs = new Float32Array(M * M);
  let ymin = 1e9, ymax = -1e9;
  for (let j = -1; j <= SEG + 1; j++)
    for (let i = -1; i <= SEG + 1; i++) {
      const hv = heightAt(x0 + i * SP, z0 + j * SP);
      hs[(j + 1) * M + (i + 1)] = hv;
      if (hv < ymin) ymin = hv; if (hv > ymax) ymax = hv;
    }

  const W1 = SEG + 1, V = W1 * W1;
  const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3);
  for (let j = 0; j <= SEG; j++) {
    for (let i = 0; i <= SEG; i++) {
      const o = (j * W1 + i) * 3;
      const h = hs[(j + 1) * M + i + 1];
      pos[o] = i * SP; pos[o + 1] = h; pos[o + 2] = j * SP;
      const dhdx = (hs[(j + 1) * M + i + 2] - hs[(j + 1) * M + i]) / (2 * SP);
      const dhdz = (hs[(j + 2) * M + i + 1] - hs[j * M + i + 1]) / (2 * SP);
      const l = Math.sqrt(dhdx * dhdx + 1 + dhdz * dhdz);
      nor[o] = -dhdx / l; nor[o + 1] = 1 / l; nor[o + 2] = -dhdz / l;
      terrainColor(col, o, h, Math.hypot(dhdx, dhdz), x0 + i * SP, z0 + j * SP);
    }
  }
  const idx = new Uint16Array(SEG * SEG * 6);
  let p = 0;
  for (let j = 0; j < SEG; j++) {
    for (let i = 0; i < SEG; i++) {
      const a = j * W1 + i, b = a + 1, c = a + W1, d = c + 1;
      idx[p++] = a; idx[p++] = c; idx[p++] = b;
      idx[p++] = b; idx[p++] = c; idx[p++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // niveaux de détail du terrain : maillage complet près du joueur, un point sur deux au loin (4× moins de triangles ; mêmes sommets, donc pas de coupure de couleur)
  const H = SEG / 2, idx2 = [];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < H; i++) {
      const a = 2 * j * W1 + 2 * i, b = a + 2, c = a + 2 * W1, d = c + 2;
      if (i > 0 && i < H - 1 && j > 0 && j < H - 1) { idx2.push(a, c, b, b, c, d); continue; }
      // case du bord : éventail qui reprend les sommets intermédiaires du pourtour
      const ring = [a]; if (i === 0) ring.push(a + W1); ring.push(c); if (j === H - 1) ring.push(c + 1); ring.push(d);
      if (i === H - 1) ring.push(b + W1); ring.push(b); if (j === 0) ring.push(a + 1);
      for (let k = 0; k < ring.length; k++) idx2.push(a + W1 + 1, ring[k], ring[(k + 1) % ring.length]);
    }
  }
  geo.userData.lodIdx = [new THREE.BufferAttribute(idx, 1), new THREE.BufferAttribute(new Uint16Array(idx2), 1)];
  geo.userData.lod = 0;
  geo.setIndex(geo.userData.lodIdx[0]);
  const group = new THREE.Group();
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // hauteur du sol lue dans la grille déjà calculée (même triangulation que le maillage : les arbres ne flottent pas)
  const gh = (gi, gj) => hs[(gj + 1) * M + gi + 1];
  const hAt = (x, z) => {
    const gx = (x - x0) / SP, gz = (z - z0) / SP;
    const i = clamp(Math.floor(gx), 0, SEG), j = clamp(Math.floor(gz), 0, SEG);
    const u = gx - i, v = gz - j;
    const hA = gh(i, j), hB = gh(i + 1, j), hC = gh(i, j + 1);
    if (u + v <= 1) return hA + (hB - hA) * u + (hC - hA) * v;
    const hD = gh(i + 1, j + 1);
    return hD + (hB - hD) * (1 - v) + (hC - hD) * (1 - u);
  };

  // ----- végétation selon le biome -----
  const rng = mulberry32(h2(cx, cz) + 12345);
  // maisons, fermes, etc. des chunks voisins compris : ni arbre ni rocher dessus (outer), ni herbe sur l'emprise (inner)
  const BL = GS.chunkBlockers(cx, cz);
  const blocked = (x, z, outer) => { for (let i = 0; i < BL.length; i++) { const s = BL[i], dx = x - s.x, dz = z - s.z, r = outer ? s.ro : s.ri; if (dx * dx + dz * dz < r * r) return true; } return false; };
  const lists = { pine: [], snowpine: [], oak: [], birch: [], cactus: [], palm: [], jungle: [], acacia: [], rock: [], flower: [], willow: [], grass: [], bush: [] };
  const solids = [];
  let count = 0;
  for (let t = 0; t < 110 && count < 60; t++) {
    const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick = rng(), kr = rng(), s = 0.75 + rng() * 0.85, ry = rng() * 6.283;
    if (Math.abs(roadOffset(x, z)) < 14) continue;
    if (blocked(x, z, 1)) continue;
    const h = hAt(x, z);
    if (h < -9 || h > 66) continue;
    if (Math.abs(hAt(x + 2, z) - h) / 2 > 0.7) continue;
    biomeAt(x, z);
    const b = rouletteBiome(pick);
    if (keep > DENS[b] * 1.25) continue;
    let kind;
    if (h > 38 && b !== B_DESERT && b !== B_BADLANDS) kind = b <= B_TAIGA ? 'snowpine' : 'pine';
    else kind = vegKind(b, kr);
    const sc = kind === 'jungle' ? s * 1.15 : (kind === 'cactus' ? 0.7 + rng() * 0.7 : s);
    const syy = sc * (0.9 + rng() * 0.3);
    lists[kind].push({ lx: x - x0, lz: z - z0, h, ry, sx: sc, sy: syy, sz: sc, tc: leafTint(b, rng, kind) });
    // tronc (r) pour la conduite, houppier (cr, entre cb et ct au-dessus du pied h) pour le vol et le turbo
    const q = TREEQ[kind];
    solids.push({ x, z, r: (kind === 'jungle' ? 0.8 : 0.55) * sc + 0.1, h, cb: q[0] * syy, ct: q[1] * syy, cr: q[2] * sc });
    count++;
  }
  // buissons (le modèle de chêne en petit)
  for (let t = 0; t < 50 && lists.bush.length < 40; t++) {
    const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick = rng(), s = 0.28 + rng() * 0.3, ry = rng() * 6.283;
    const d = Math.abs(roadOffset(x, z));
    if (d < 11) continue;
    if (blocked(x, z, 1)) continue;
    const h = hAt(x, z);
    if (h < -9 || h > 60) continue;
    biomeAt(x, z);
    const b = rouletteBiome(pick);
    if (keep > BUSHD[b] * (d < 45 ? 2 : 1)) continue;
    lists.bush.push({ lx: x - x0, lz: z - z0, h, ry, sx: s * 1.5, sy: s, sz: s * 1.5, dy: -0.1, tc: leafTint(b, rng, 'oak') });
  }
  // fleurs
  let nf = 0;
  for (let t = 0; t < 80 && nf < 45; t++) {
    const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick = rng(), s = 0.9 + rng() * 0.9, ry = rng() * 6.283, ci = Math.floor(rng() * FLOWER_COLORS.length);
    if (Math.abs(roadOffset(x, z)) < 9) continue;
    if (blocked(x, z, 0)) continue;
    const h = hAt(x, z);
    if (h < -8 || h > 55) continue;
    biomeAt(x, z);
    const b = rouletteBiome(pick);
    if (keep > FLOWD[b]) continue;
    lists.flower.push({ lx: x - x0, lz: z - z0, h, ry, sx: s, sy: s, sz: s, dy: -0.05, tc: FLOWER_COLORS[ci] });
    nf++;
  }
  // herbes
  let ng = 0;
  for (let t = 0; t < 140 && ng < 90; t++) {
    const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick = rng(), s = 0.8 + rng() * 0.9, ry = rng() * 6.283;
    if (Math.abs(roadOffset(x, z)) < 9) continue;
    if (blocked(x, z, 0)) continue;
    const h = hAt(x, z);
    if (h < -8 || h > 50) continue;
    biomeAt(x, z);
    const b = rouletteBiome(pick);
    if (keep > GRASSD[b]) continue;
    lists.grass.push({ lx: x - x0, lz: z - z0, h, ry, sx: s, sy: s * (0.8 + rng() * 0.6), sz: s, dy: -0.05, tc: leafTint(b, rng, 'grass') });
    ng++;
  }
  // rochers
  for (let t = 0; t < 40 && lists.rock.length < 16; t++) {
    const x = x0 + rng() * CH, z = z0 + rng() * CH, keep = rng(), pick = rng(), s = 0.7 + rng() * 2.6, ry = rng() * 6.283;
    const sy = 0.55 + rng() * 0.5, sz = 0.8 + rng() * 0.5;
    if (Math.abs(roadOffset(x, z)) < 11) continue;
    if (blocked(x, z, 1)) continue;
    const h = hAt(x, z);
    if (h < -9) continue;
    biomeAt(x, z);
    const b = rouletteBiome(pick);
    if (keep > (h > 35 ? 0.55 : ROCKD[b])) continue;
    lists.rock.push({ lx: x - x0, lz: z - z0, h, ry, sx: s, sy: s * sy, sz: s * sz, dy: -0.25 * s, tc: leafTint(b, rng, 'rock') });
    if (s > 1.4) solids.push({ x, z, r: 0.9 * s, h, cb: 0, ct: Math.max(0.6, 1.5 * sy - 0.25) * s, cr: 1.05 * s });
  }

  GS.CITY.filter(lists, solids, x0, z0);
  const meshes = [];
  for (const kind of Object.keys(lists)) {
    const m = makeInstances(GEO[kind], lists[kind]);
    if (m) { m.userData.kind = kind; group.add(m); meshes.push(m); }
  }

  // structures (une seule fois par chunk : 1 maillage de murs, 1 de fenêtres, 1 d'enseignes) + obstacles + zones de service
  const SS = GS.bakeChunkStructures(cx, cz, x0, z0);
  for (const m of SS.meshes) { group.add(m); meshes.push(m); }
  for (const t of SS.solids) solids.push(t);

  scene.add(group);
  for (const m of meshes) if (m.isInstancedMesh && m.userData.kind && m.userData.kind !== 'grass') settle(m, cx, cz);
  const ch = { cx, cz, group, geo, solids, meshes, cy: (ymin + ymax) / 2, rad: Math.hypot(CH * 0.7072 + SS.ext, (ymax - ymin) / 2 + 18 + (SS.meshes.length ? 14 : 0)), svc: SS.svc, pk: SS.pk, anims: SS.anims };
  return ch;
}

function disposeChunk(c) {
  scene.remove(c.group);
  c.geo.dispose();
  c.meshes.forEach(m => { if (m.dispose) m.dispose(); else if (m.userData.own) m.geometry.dispose(); });
}

export function refreshChunks(force) {
  const cx = Math.floor(GS.P.x / CH), cz = Math.floor(GS.P.z / CH);
  if (!force && cx === lastCx && cz === lastCz) return;
  lastCx = cx; lastCz = cz;
  for (const [key, c] of chunks) {
    if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > GS.R + 1) { disposeChunk(c); chunks.delete(key); }
  }
  GS.pending = [];
  for (let dz = -GS.R; dz <= GS.R; dz++)
    for (let dx = -GS.R; dx <= GS.R; dx++)
      if (!chunks.has((cx + dx) + ',' + (cz + dz))) GS.pending.push({ cx: cx + dx, cz: cz + dz, d: dx * dx + dz * dz });
  GS.pending.sort((a, b) => b.d - a.d);
}
export function processChunks(n) {
  while (n-- > 0 && GS.pending.length) {
    const p = GS.pending.pop();
    const k = p.cx + ',' + p.cz;
    if (chunks.has(k)) continue;
    if (Math.max(Math.abs(p.cx - lastCx), Math.abs(p.cz - lastCz)) > GS.R) continue;
    chunks.set(k, buildChunk(p.cx, p.cz));
  }
}

// On ne dessine que ce qui est devant la caméra ; les détails (herbe, fleurs, buissons, rochers) disparaissent avec la distance.
const _fr = new THREE.Frustum();
const _pm = new THREE.Matrix4();
const _sph = new THREE.Sphere();
const SHADOW_R = 112;
const LOD_DIST = 60;
export function cullChunks(ox, oz) {
  camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _fr.setFromProjectionMatrix(_pm);
  for (const c of chunks.values()) {
    const dx = Math.abs(c.cx - lastCx), dz = Math.abs(c.cz - lastCz), dd = Math.max(dx, dz);
    const gx = c.cx * CH - ox, gz = c.cz * CH - oz;
    _sph.center.set(gx + CH / 2, c.cy, gz + CH / 2); _sph.radius = c.rad;
    // maillage complet seulement à moins de LOD_DIST du joueur (les deux niveaux partagent leurs bords : pas de fente)
    const rx = Math.max(c.cx * CH - GS.P.x, 0, GS.P.x - (c.cx + 1) * CH), rz = Math.max(c.cz * CH - GS.P.z, 0, GS.P.z - (c.cz + 1) * CH);
    const lod = rx * rx + rz * rz < LOD_DIST * LOD_DIST ? 0 : 1, gu = c.geo.userData;
    if (gu.lod !== lod && gu.lodIdx) { c.geo.setIndex(gu.lodIdx[lod]); gu.lod = lod; }
    const vis = GS.worldOn && (dd <= 1 || _fr.intersectsSphere(_sph));
    c.group.visible = vis;
    if (!vis) continue;
    // chunks qui recoupent la zone d'ombre autour de la voiture
    const near = Math.abs(gx + CH / 2 - (GS.P.x - ox)) < CH / 2 + SHADOW_R && Math.abs(gz + CH / 2 - (GS.P.z - oz)) < CH / 2 + SHADOW_R;
    for (const m of c.meshes) {
      const k = m.userData.kind;
      m.castShadow = near && k !== 'grass' && k !== 'flower' && k !== 'win' && k !== 'sign' && k !== 'bush' && k !== 'rock';   // lot perf : buissons et rochers sans ombre
      m.visible = (k === 'grass' || k === 'flower') ? dd <= 1 : ((k === 'bush' || k === 'rock') ? dd <= 2 : true);
    }
  }
  if (GS.syncBatches) GS.syncBatches(ox, oz, lastCx, lastCz);   // végétation regroupée (render/batch.js)
}

// eau
export const water = new THREE.Mesh(
  new THREE.PlaneGeometry(3000, 3000),
  new THREE.MeshPhongMaterial({ color: 0x2f7fae, transparent: true, opacity: 0.8, shininess: 100, specular: 0x9bb8d0 })
);
water.rotation.x = -Math.PI / 2;
scene.add(water);
