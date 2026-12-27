// Groupe de modules (00-core.js, 20-terrain-shader.js, 21-models.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';

// ======== world/00-core.js ========
// ================= constantes, bruit, routes, biomes, relief =================
export const ROAD_SP = 1500;
export const ROAD_HALF = 7.5;
export const CH = 160;
export const SEG = 48;
export const SP = CH / SEG; GS.R = 4;
export const WATER = -13;
// Cycle jour/nuit, en secondes : journée courte, mais la nuit tombe LENTEMENT.
//   dawn  = aube (nuit noire -> plein jour)   day = plein jour
//   dusk  = tombée de la nuit (plein jour -> nuit noire)   night = nuit noire
export const DAY_PLAN = { dawn: 100, day: 300, dusk: 240, night: 360 };
export const DAY = DAY_PLAN.dawn + DAY_PLAN.day + DAY_PLAN.dusk + DAY_PLAN.night;   // 1000 s = 16 min 40
export const SKY_START = 150;                                                        // la partie commence en matinée

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mixv = (a, b, t) => a + (b - a) * t;
export const normAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function h2(ix, iz) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vn(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) {
  return (0.5 * vn(x, z) + 0.25 * vn(x * 2.03 + 11, z * 2.03 + 7) +
          0.125 * vn(x * 4.1 + 3, z * 4.1 + 19) + 0.0625 * vn(x * 8.3 + 23, z * 8.3 + 5)) / 0.9375;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ================= routes =================
export function wig(z, k) { return Math.sin(z * 0.003 + k * 1.7) * 100 + Math.sin(z * 0.0011 + k * 3.1) * 250; }
export function roadOffset(x, z) { const k = Math.round(x / ROAD_SP); return x - (k * ROAD_SP + wig(z, k)); }

// ================= biomes (température × humidité) =================
export const B_TUNDRA = 0;
export const B_TAIGA = 1;
export const B_PLAINS = 2;
export const B_FOREST = 3;
export const B_JUNGLE = 4;
export const B_SAVANNA = 5;
export const B_DESERT = 6;
export const B_BADLANDS = 7;
export const B_SWAMP = 8;
export const B_BIRCH = 9;
export const BIOME_NAMES = ['Toundra', 'Taïga', 'Plaines', 'Forêt', 'Jungle', 'Savane', 'Désert', 'Badlands', 'Marais', 'Forêt de bouleaux'];
export const BW = new Float32Array(10);
export function biomeAt(x, z) {
  const T = 0.65 * vn(x * 0.0006 + 300, z * 0.0006 + 120) + 0.35 * vn(x * 0.0013 + 50, z * 0.0013 + 70);
  const M = 0.65 * vn(x * 0.0006 + 900, z * 0.0006 + 40) + 0.35 * vn(x * 0.0013 + 400, z * 0.0013 + 20);
  const cold = 1 - ss(0.33, 0.43, T), hot = ss(0.57, 0.67, T), tmp = 1 - cold - hot;
  const dry = 1 - ss(0.37, 0.47, M), wet = ss(0.53, 0.63, M), mid = 1 - dry - wet;
  BW[B_TUNDRA] = cold * dry;
  BW[B_TAIGA] = cold * (1 - dry);
  BW[B_PLAINS] = tmp * (dry + mid * 0.35);
  BW[B_FOREST] = tmp * (mid * 0.65 + wet);
  BW[B_JUNGLE] = hot * wet;
  BW[B_SAVANNA] = hot * mid;
  const wd = hot * dry;
  const bm = ss(0.55, 0.7, vn(x * 0.0009 + 40, z * 0.0009 + 80));
  BW[B_BADLANDS] = wd * bm;
  BW[B_DESERT] = wd * (1 - bm);
  // Marais et forêt de bouleaux : rares, en plaques nettes (transition courte, intérieur pur). Ils ne se mélangent plus aux autres biomes.
  const swN = ss(0.8, 0.83, vn(x * 0.0011 + 500, z * 0.0011 + 300));
  const bN = ss(0.76, 0.79, vn(x * 0.001 + 700, z * 0.001 + 900));
  BW[B_SWAMP] = 0; BW[B_BIRCH] = 0;
  const pf0 = BW[B_PLAINS] + BW[B_FOREST];
  if (swN > 0 && pf0 > 0.0001) { const sw = pf0 * swN, f = 1 - sw / pf0; BW[B_SWAMP] = sw; BW[B_PLAINS] *= f; BW[B_FOREST] *= f; }
  const pf = BW[B_PLAINS] + BW[B_FOREST];
  if (bN > 0 && pf > 0.0001) { const ch = pf * bN, f = 1 - ch / pf; BW[B_BIRCH] = ch; BW[B_PLAINS] *= f; BW[B_FOREST] *= f; }
}
export function dominantBiome() {
  let b = 0;
  for (let i = 1; i < 10; i++) if (BW[i] > BW[b]) b = i;
  return b;
}

// ================= relief =================
export function heightAt(x, z) {
  const k = Math.round(x / ROAD_SP);
  const d = Math.abs(x - (k * ROAD_SP + wig(z, k)));
  const n = fbm(x * 0.0035, z * 0.0035);
  const m = vn(x * 0.0007 + 100, z * 0.0007 + 50);
  let t = (n - 0.5) * 80;
  t += Math.pow(Math.max(0, m - 0.5) * 2, 1.5) * 300 * ss(40, 500, d);
  biomeAt(x, z);
  const wd = BW[B_DESERT], wb = BW[B_BADLANDS], wsw = BW[B_SWAMP];
  if (wsw > 0.001) t += (3 - t) * wsw * 0.75;
  if (wd > 0.001) t += ((vn(x * 0.012 + 5, z * 0.012 + 9) - 0.5) * 16 + (vn(x * 0.03, z * 0.03) - 0.5) * 3) * wd;
  if (wb > 0.001) {
    const s = t / 7, f = Math.floor(s), fr = s - f;
    t += ((f + ss(0.3, 0.7, fr)) * 7 - t) * wb * 0.85;
  }
  const hr = Math.sin(z * 0.004 + k) * 6 + Math.sin(z * 0.0013 + k * 2) * 12 + 8;
  const w = ss(ROAD_HALF + 3, ROAD_HALF + 100, d) * (1 - GS.CITY.mask(x, z));   // en ville le relief est aplati : profil de l'autoroute
  return hr + (t - hr) * w;
}

// même hauteur, sans toucher aux poids de biome du joueur : pour l'horizon lointain (demande 5 → 11)
const BW_KEEP = new Float32Array(10);
export function heightAtPure(x, z) {
  BW_KEEP.set(BW);
  const h = heightAt(x, z);
  BW.set(BW_KEEP);
  return h;
}

// hauteur EXACTE de la surface affichée (même triangulation que le maillage)
export function surfaceAt(x, z) {
  const gx = x / SP, gz = z / SP;
  const i = Math.floor(gx), j = Math.floor(gz);
  const u = gx - i, v = gz - j;
  const hA = heightAt(i * SP, j * SP), hB = heightAt((i + 1) * SP, j * SP), hC = heightAt(i * SP, (j + 1) * SP);
  if (u + v <= 1) return hA + (hB - hA) * u + (hC - hA) * v;
  const hD = heightAt((i + 1) * SP, (j + 1) * SP);
  return hD + (hB - hD) * (1 - v) + (hC - hD) * (1 - u);
}


// ======== world/20-terrain-shader.js ========
// Porté de legacy/src/js/20-terrain-shader.js (v17). Voir games/goofy/AGENT.md.
// ================= matériau du terrain =================
// La route, le grain du sol et les détails sont dessinés dans le shader (bruit procédural qui se répète tous les 1024 m)
export const uOrigin = { value: new THREE.Vector2() };
export const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02 });
terrainMat.onBeforeCompile = (shader) => {
  shader.uniforms.uOrigin = uOrigin;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform vec2 uOrigin;\nvarying vec2 vWPos;\nvarying vec2 vLoc;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wpos = modelMatrix * vec4(transformed, 1.0);
vLoc = wpos.xz;
vWPos = wpos.xz + uOrigin;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
uniform vec2 uOrigin;
varying vec2 vWPos;
varying vec2 vLoc;
float wig(float z, float k) { return sin(z * 0.003 + k * 1.7) * 100.0 + sin(z * 0.0011 + k * 3.1) * 250.0; }
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vno(vec2 p, float per) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 i0 = mod(i, per); vec2 i1 = mod(i + 1.0, per);
  float a = h21(i0);
  float b = h21(vec2(i1.x, i0.y));
  float c = h21(vec2(i0.x, i1.y));
  float d = h21(i1);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 q = vLoc + mod(uOrigin, 1024.0);
  float dist = length(vViewPosition);
  float nA = vno(q * 0.5, 512.0);
  float nB = vno(q * 2.5, 2560.0);
  float nC = vno(q * 9.0, 9216.0);
   float nD = vno(q * 26.0, 26624.0);
   float nE = vno(q * 64.0, 65536.0);
  float fB = 1.0 - smoothstep(40.0, 190.0, dist);
  float fC = 1.0 - smoothstep(12.0, 75.0, dist);
  float detail = 1.0 + 0.28 * (nA - 0.5) + 0.42 * (nB - 0.5) * fB + 0.58 * (nC - 0.5) * fC + 0.22 * (nD - 0.5) * fC + 0.12 * (nE - 0.5) * fC;
  vec3 bc = diffuseColor.rgb;
  diffuseColor.rgb *= detail;
  // Détail propre à chaque matière (reconnue à la couleur de base du sommet) : herbe en brins, neige soufflée, sable ridé, roche fissurée, terre grumeleuse. Aucun triangle en plus.
  float nearK = 1.0 - smoothstep(30.0, 130.0, dist);
  if (nearK > 0.0) {
    float lum = dot(bc, vec3(0.3, 0.55, 0.15));
    float mxc = max(bc.r, max(bc.g, bc.b)), mnc = min(bc.r, min(bc.g, bc.b));
    float sat = (mxc - mnc) / max(mxc, 0.001);
    float snowW = smoothstep(0.7, 0.86, lum) * (1.0 - smoothstep(0.05, 0.16, sat));
    float grassW = smoothstep(0.015, 0.1, bc.g - max(bc.r * 1.05, bc.b * 1.1)) * (1.0 - snowW);
    float sandW = smoothstep(0.1, 0.3, bc.r - bc.b) * smoothstep(0.5, 0.65, lum) * smoothstep(0.05, 0.0, bc.g - bc.r - 0.02) * (1.0 - snowW);
    float rockW = (1.0 - smoothstep(0.06, 0.16, sat)) * smoothstep(0.2, 0.3, lum) * (1.0 - smoothstep(0.55, 0.7, lum));
    float dirtW = clamp(1.0 - grassW - sandW - rockW - snowW, 0.0, 1.0) * smoothstep(0.08, 0.3, sat);
    float blade = vno(vec2(q.x * 40.0, q.y * 6.0) + nB * 9.0, 40960.0);      // brins d'herbe : bruit étiré
    float tuft = vno(q * 4.0, 4096.0);
    vec3 g = vec3(1.0) + (blade - 0.5) * vec3(0.30, 0.34, 0.20) * 1.9 + (tuft - 0.5) * vec3(0.18, 0.10, -0.12);
    float rip = 0.5 + 0.5 * sin((q.x * 1.7 + q.y * 0.55) * 3.2 + nA * 9.0 + nB * 2.0);      // sable : rides de dune
    vec3 sd = vec3(1.0) + (rip - 0.5) * 0.26 + (nE - 0.5) * 0.14;
    float wind = 0.5 + 0.5 * sin((q.x * 0.9 - q.y * 0.35) * 2.4 + nA * 7.0);               // neige : dunes soufflées, creux bleutés, quelques éclats
    vec3 sn = vec3(1.0) + (wind - 0.5) * 0.12 - (1.0 - smoothstep(0.25, 0.55, nB)) * vec3(0.10, 0.04, -0.05) + step(0.95, nD) * 0.10;
    float crack = 1.0 - smoothstep(0.0, 0.05, abs(vno(q * 3.0, 3072.0) - 0.5));             // roche : fissures et strates
    float strata = 0.5 + 0.5 * sin(q.y * 4.0 + nB * 6.0 + q.x * 1.1);
    vec3 rk = vec3(1.0) - crack * 0.42 + (strata - 0.5) * 0.12 + (nC - 0.5) * 0.12;
    float clod = vno(q * 7.0, 7168.0);                                                       // terre : mottes et cailloux
    vec3 dt = vec3(1.0) + (clod - 0.5) * 0.46 + (nD - 0.5) * 0.2 - step(0.965, nE) * 0.35 + step(0.985, nD) * 0.25;
    vec3 mat = g * grassW + sd * sandW + sn * snowW + rk * rockW + dt * dirtW;
    float used = grassW + sandW + snowW + rockW + dirtW;
    mat = mix(vec3(1.0), mat / max(used, 0.001), clamp(used, 0.0, 1.0));
    diffuseColor.rgb *= mix(vec3(1.0), mat, nearK);
  }

  float rk = floor(vWPos.x / 1500.0 + 0.5);
  float rc = rk * 1500.0 + wig(vWPos.y, rk);
  float rd = abs(vWPos.x - rc);
  if (rd < 10.0) {
    if (rd < 7.5) {
      float rn = vno(q * 3.0, 3072.0);
      float rn2 = vno(q * 14.0, 14336.0) * (1.0 - smoothstep(10.0, 60.0, dist));
      float grain = vno(q * 42.0, 43008.0);
      float grainFine = vno(q * 115.0, 117760.0);
      float wear = vno(q * 0.19, 194.0);
      vec3 asphaltBase = vec3(0.15, 0.16, 0.17);
      vec3 asph = asphaltBase * (0.72 + 0.48 * rn + 0.18 * rn2);
      asph *= 0.82 + 0.28 * grain;
      asph += vec3(0.035) * (grainFine - 0.5);
      asph *= 0.92 + 0.12 * wear;
      // Faded white edge lines, with a slightly worn painted surface.
      if (rd > 6.35 && rd < 6.82) {
        float paintNoise = 0.82 + 0.18 * vno(q * 8.0, 8192.0);
        asph = mix(asph, vec3(0.72, 0.73, 0.69) * paintNoise, 0.92);
      }
      // Broken amber center line with realistic gaps.
      if (rd < 0.19 && mod(vWPos.y + 3.0, 17.0) < 7.2) {
        float paintNoise = 0.82 + 0.18 * grain;
        asph = mix(asph, vec3(0.95, 0.67, 0.12) * paintNoise, 0.96);
      }
      // Fine shoulder rumble strip just outside the painted edge.
      if (rd >= 7.05 && rd < 7.7) {
        float ribs = step(0.5, fract((vWPos.y + 0.7 * sin(vWPos.y * 0.03)) * 0.85));
        asph = mix(asph, vec3(0.22, 0.23, 0.22), 0.22 + ribs * 0.12);
      }
      diffuseColor.rgb = asph;
    } else {
      float sh = smoothstep(7.5, 10.0, rd);
      vec3 gravel = vec3(0.42, 0.37, 0.28) * (0.85 + 0.3 * nC);
      diffuseColor.rgb = mix(gravel, diffuseColor.rgb, sh);
    }
  }
}`);
};


// ======== world/21-models.js ========
// ================= modèles (arbres, rochers, fleurs) =================
export const _o = new THREE.Object3D();
function M4(x, y, z, rx, ry, rz, sx, sy, sz) {
  _o.position.set(x, y, z); _o.rotation.set(rx || 0, ry || 0, rz || 0);
  _o.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
  _o.updateMatrix();
  return _o.matrix.clone();
}
const TR = (x, y, z) => M4(x, y, z);

function perturb(geo, amp, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 1 + amp * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.7 + y * 1.9 + seed * 1.7);
    p.setXYZ(i, x * f, y * f, z * f);
  }
  return geo;
}
function buildMerged(parts, minY, H) {
  const pos = [], col = [];
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
    g.applyMatrix4(part.m);
    const a = g.attributes.position;
    for (let t = 0; t < a.count; t += 3) {
      const cx = (a.getX(t) + a.getX(t + 1) + a.getX(t + 2)) / 3;
      const cy = (a.getY(t) + a.getY(t + 1) + a.getY(t + 2)) / 3;
      const cz = (a.getZ(t) + a.getZ(t + 1) + a.getZ(t + 2)) / 3;
      const rf = 0.88 + 0.24 * h2(Math.floor(cx * 40), Math.floor(cz * 40) + Math.floor(cy * 40) * 7);
      for (let v = 0; v < 3; v++) {
        const x = a.getX(t + v), y = a.getY(t + v), z = a.getZ(t + v);
        pos.push(x, y, z);
        const k = (0.62 + 0.55 * clamp((y - minY) / H, 0, 1)) * rf;
        col.push(part.c[0] * k, part.c[1] * k, part.c[2] * k);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
const BROWN = [0.3, 0.2, 0.12];
const LEAF = [0.14, 0.4, 0.18];
const LEAF2 = [0.22, 0.5, 0.2];

export const GEO = {};
GEO.pine = buildMerged([
  { geo: new THREE.CylinderGeometry(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN },
  { geo: new THREE.ConeGeometry(3.0, 4.2, 8), m: TR(0, 3.5, 0), c: LEAF },
  { geo: new THREE.ConeGeometry(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: LEAF },
  { geo: new THREE.ConeGeometry(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: LEAF },
  { geo: new THREE.ConeGeometry(0.85, 2.6, 8), m: TR(0, 9.0, 0), c: LEAF }
], 0, 10.3);
GEO.snowpine = buildMerged([
  { geo: new THREE.CylinderGeometry(0.28, 0.42, 3, 6), m: TR(0, 1.5, 0), c: BROWN },
  { geo: new THREE.ConeGeometry(3.0, 4.2, 8), m: TR(0, 3.5, 0), c: [0.5, 0.66, 0.58] },
  { geo: new THREE.ConeGeometry(2.3, 3.8, 8), m: TR(0, 5.5, 0), c: [0.78, 0.86, 0.84] },
  { geo: new THREE.ConeGeometry(1.6, 3.4, 8), m: TR(0, 7.4, 0), c: [0.86, 0.92, 0.92] },
  { geo: new THREE.ConeGeometry(0.85, 2.6, 8), m: TR(0, 9.0, 0), c: [0.95, 0.98, 1.0] }
], 0, 10.3);
GEO.oak = buildMerged([
  { geo: new THREE.CylinderGeometry(0.35, 0.55, 3.6, 7), m: TR(0, 1.8, 0), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(2.9, 1), 0.16, 1.0), m: TR(0, 5.9, 0), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.3, 1), 0.16, 2.3), m: TR(1.7, 5.0, 0.9), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.4, 1), 0.16, 3.7), m: TR(-1.6, 5.3, -1.0), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.0, 1), 0.16, 4.9), m: TR(0.3, 7.6, 0.3), c: LEAF2 }
], 0, 9.7);
// arbre de parc en ville : ≈ 50 triangles au lieu de 348 (des centaines sont visibles d'un coup)
GEO.oakCity = buildMerged([
  { geo: new THREE.CylinderGeometry(0.35, 0.55, 3.6, 4, 1, true), m: TR(0, 1.8, 0), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(3.4, 0), 0.16, 1.0), m: TR(0, 5.9, 0), c: LEAF2 },
  { geo: perturb(new THREE.IcosahedronGeometry(2.2, 0), 0.16, 4.9), m: TR(0.5, 8.0, 0.3), c: LEAF2 }
], 0, 9.7);
GEO.birch = buildMerged([
  { geo: new THREE.CylinderGeometry(0.2, 0.3, 5.2, 6), m: TR(0, 2.6, 0), c: [0.88, 0.87, 0.8] },
  { geo: perturb(new THREE.IcosahedronGeometry(2.1, 1), 0.14, 6.1), m: TR(0, 6.2, 0), c: [0.3, 0.46, 0.14] },
  { geo: perturb(new THREE.IcosahedronGeometry(1.7, 1), 0.14, 7.2), m: TR(1.2, 5.4, 0.6), c: [0.3, 0.46, 0.14] },
  { geo: perturb(new THREE.IcosahedronGeometry(1.7, 1), 0.14, 8.3), m: TR(-1.1, 5.6, -0.7), c: [0.3, 0.46, 0.14] },
  { geo: perturb(new THREE.IcosahedronGeometry(1.5, 1), 0.14, 9.4), m: TR(0.1, 7.5, 0.1), c: [0.3, 0.46, 0.14] }
], 0, 8.6);
GEO.cactus = buildMerged([
  { geo: new THREE.CylinderGeometry(0.45, 0.5, 4.2, 8), m: TR(0, 2.1, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.46, 1), m: TR(0, 4.2, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.28, 0.3, 1.3, 7), m: M4(0.85, 2.4, 0, 0, 0, Math.PI / 2), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.26, 0.28, 1.4, 7), m: TR(1.5, 3.1, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.27, 1), m: TR(1.5, 3.8, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.26, 0.28, 1.2, 7), m: M4(-0.75, 1.7, 0, 0, 0, Math.PI / 2), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.CylinderGeometry(0.24, 0.26, 1.2, 7), m: TR(-1.35, 2.3, 0), c: [0.2, 0.5, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.25, 1), m: TR(-1.35, 2.9, 0), c: [0.2, 0.5, 0.25] }
], 0, 4.7);
{
  const parts = [
    { geo: new THREE.CylinderGeometry(0.28, 0.34, 2.9, 6), m: M4(0, 1.4, 0, 0, 0, 0.05), c: BROWN },
    { geo: new THREE.CylinderGeometry(0.24, 0.28, 2.7, 6), m: M4(0.25, 4.1, 0, 0, 0, 0.1), c: BROWN },
    { geo: new THREE.CylinderGeometry(0.2, 0.24, 2.4, 6), m: M4(0.7, 6.6, 0, 0, 0, 0.18), c: BROWN }
  ];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.ConeGeometry(0.55, 4.4, 4); g.translate(0, 2.2, 0);
    parts.push({ geo: g, m: M4(1.1, 7.9, 0, 0, (i / 7) * Math.PI * 2, -(Math.PI / 2 + 0.45), 1, 1, 0.3), c: [0.2, 0.55, 0.18] });
  }
  GEO.palm = buildMerged(parts, 0, 9);
}
GEO.jungle = buildMerged([
  { geo: new THREE.CylinderGeometry(0.5, 0.85, 11, 7), m: TR(0, 5.5, 0), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(4.4, 1), 0.12, 2.0), m: M4(0, 11.6, 0, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] },
  { geo: perturb(new THREE.IcosahedronGeometry(3.4, 1), 0.12, 3.0), m: M4(3.4, 10.2, 1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] },
  { geo: perturb(new THREE.IcosahedronGeometry(3.2, 1), 0.12, 4.0), m: M4(-3.1, 10.6, -1.4, 0, 0, 0, 1, 0.55, 1), c: [0.1, 0.45, 0.12] }
], 0, 14);
GEO.acacia = buildMerged([
  { geo: new THREE.CylinderGeometry(0.25, 0.4, 5.5, 6), m: M4(0, 2.7, 0, 0, 0, 0.1), c: BROWN },
  { geo: perturb(new THREE.IcosahedronGeometry(3.8, 1), 0.12, 5.0), m: M4(0.5, 5.9, 0, 0, 0, 0, 1.4, 0.28, 1.4), c: [0.42, 0.5, 0.18] },
  { geo: perturb(new THREE.IcosahedronGeometry(2.4, 1), 0.12, 6.0), m: M4(-1.5, 5.3, 0.8, 0, 0, 0, 1, 0.3, 1), c: [0.42, 0.5, 0.18] }
], 0, 7);
GEO.rock = buildMerged([
  { geo: perturb(new THREE.IcosahedronGeometry(1, 0), 0.35, 5.5), m: TR(0, 0.4, 0), c: [0.48, 0.47, 0.46] }
], -0.6, 2);
GEO.flower = buildMerged([
  { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.5, 4), m: TR(0, 0.25, 0), c: [0.25, 0.6, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.2, 0), m: TR(0, 0.55, 0), c: [1, 1, 1] },
  { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.4, 4), m: TR(0.3, 0.2, 0.15), c: [0.25, 0.6, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.17, 0), m: TR(0.3, 0.45, 0.15), c: [1, 1, 1] },
  { geo: new THREE.CylinderGeometry(0.03, 0.04, 0.35, 4), m: TR(-0.25, 0.17, -0.2), c: [0.25, 0.6, 0.25] },
  { geo: new THREE.IcosahedronGeometry(0.16, 0), m: TR(-0.25, 0.4, -0.2), c: [1, 1, 1] }
], 0, 0.8);

{
  const parts = [
    { geo: new THREE.CylinderGeometry(0.4, 0.65, 4.2, 7), m: M4(0, 2.1, 0, 0, 0, 0.06), c: [0.28, 0.2, 0.14] },
    { geo: perturb(new THREE.IcosahedronGeometry(3.7, 1), 0.12, 5.0), m: M4(0.2, 5.4, 0, 0, 0, 0, 1.2, 0.55, 1.2), c: [0.2, 0.36, 0.15] }
  ];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.08, 3.0, 4), m: TR(Math.cos(a) * 3.3, 3.5, Math.sin(a) * 3.3), c: [0.22, 0.4, 0.16] });
  }
  GEO.willow = buildMerged(parts, 0, 8);
}
{
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.ConeGeometry(0.06, 0.75, 3); g.translate(0, 0.37, 0);
    parts.push({ geo: g, m: M4(Math.cos(i * 1.05) * 0.1, 0, Math.sin(i * 1.05) * 0.1, Math.sin(i * 2.3) * 0.35, i, Math.cos(i * 1.7) * 0.35), c: [0.32, 0.62, 0.2] });
  }
  GEO.grass = buildMerged(parts, 0, 0.8);
}

GEO.bush = GEO.oak;                  // les buissons réutilisent le chêne, en petit

const leafMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const dummy = new THREE.Object3D();
const tintC = new THREE.Color();

export function leafTint(b, rng, kind) {
  const s = 0.85 + rng() * 0.35;
  if (kind === 'pine') return [s * (0.95 + rng() * 0.1), s, s * (0.95 + rng() * 0.15)];
  if (kind === 'snowpine') { const q = 0.95 + rng() * 0.1; return [q, q, q]; }
  if (kind === 'cactus') return [s * 0.95, s, s * 0.9];
  if (kind === 'palm') return [s, s * 1.05, s * 0.9];
  if (kind === 'jungle') return [s * 0.8, s * 1.15, s * 0.8];
  if (kind === 'acacia') return [s * 1.05, s, s * 0.8];
  if (kind === 'rock') {
    if (b === B_DESERT || b === B_BADLANDS) return [1.4 * s, 1.05 * s, 0.75 * s];
    if (b === B_TUNDRA || b === B_TAIGA) return [1.1 * s, 1.15 * s, 1.2 * s];
    return [s, s * 0.98, s * 0.95];
  }
  if (kind === 'willow') return [s * 0.8, s * 0.95, s * 0.7];
  if (kind === 'birch') { const v = rng(); return v < 0.1 ? [1.55, 1.35, 0.5] : [s * 1.2, s * 1.4, s * 1.0]; }   // vert clair, quelques feuillages jaunes
  if (kind === 'grass') {
    if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.9 * s, 1.5 * s, 0.7];
    if (b <= B_TAIGA) return [1.7, 1.7, 1.6];
    if (b === B_SWAMP) return [0.65 * s, 0.85 * s, 0.55 * s];
    return [s * 0.95, s * (1.0 + rng() * 0.25), s * 0.8];
  }
  if (b <= B_TAIGA) return [2.6 + rng() * 0.3, 1.9, 2.7];
  if (b === B_SAVANNA || b === B_DESERT || b === B_BADLANDS) return [1.7 * s, 1.25 * s, 0.65];
  if (b === B_JUNGLE) return [0.7 * s, 1.2 * s, 0.7 * s];
  const v = rng();
  if (v < 0.09) return [1.9, 0.85, 0.3];
  if (v < 0.2) return [1.35, 1.1, 0.55];
  if (v < 0.3) return [0.75, 0.95, 0.9];
  return [s, s * (1 + rng() * 0.1), s * 0.95];
}
export const FLOWER_COLORS = [[1.5, 0.2, 0.2], [1.6, 1.4, 0.2], [1.3, 1.3, 1.3], [1.6, 0.8, 0.2]];

export function makeInstances(geo, list) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(geo, leafMat, list.length);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  list.forEach((t, n) => {
    dummy.position.set(t.lx, t.h + (t.dy === undefined ? -0.15 : t.dy), t.lz);
    dummy.rotation.set(0, t.ry, 0);
    dummy.scale.set(t.sx, t.sy, t.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    tintC.setRGB(t.tc[0], t.tc[1], t.tc[2]);
    if (mesh.setColorAt) mesh.setColorAt(n, tintC);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

