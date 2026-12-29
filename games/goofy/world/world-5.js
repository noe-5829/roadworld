// Groupe de modules (65-city.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { animals, auraGeo, auraMats, updateCorpse } from '../animals/animals.js';
import { TIER_MUL, TIER_TXT } from '../economy/economy-1.js';
import { bleed, puff } from '../fx/fx.js';
import { animatePerson, buildPerson, pedLook, setPersonLOD } from '../people/people.js';
import { $, save, setMode, showHint } from '../player/player-1.js';
import { carCrash } from '../player/player-2.js';
import { crashHurt } from '../player/player-3.js';
import { QS, scene } from '../render/render-1.js';
import { CAR_NAME, carColor, makeTrafficCar, pickCarType, setTrafficFar, traffic, wrecks } from '../traffic/traffic.js';
import { B_PLAINS, CH, GEO, ROAD_SP, clamp, h2, leafTint, makeInstances, mixv, mulberry32, normAngle, roadOffset, ss, surfaceAt, terrainMat, vn, wig } from './world-1.js';

// ======== world/65-city.js ========
// ================= biome Ville (fichier autonome : lire BIOME-VILLE.txt) =================
// Une ville = une grille de blocs fabriquée dans un repère local (u, v) tourné pour suivre l'autoroute.
// L'autoroute devient l'avenue centrale. Dans une ville : relief aplati, plus d'arbres sauvages, ni de vol ni de turbo.
const CITY = (() => {
const OFF = QS.has('nocity');                  // ?nocity : désactive entièrement les villes (comparaison / débogage)
const C_SLOT = 3600, C_HU = 360, C_HV = 372, C_AVE = 3;
const C_US = [-260, -180, -100, 0, 100, 180, 260];                      // axes des rues nord-sud (3 = l'autoroute)
const C_VS = [-360, -280, -200, -120, -40, 40, 120, 200, 280, 360];     // axes des rues est-ouest
const cityCache = new Map(), cityLive = new Map(), cityPeds = [], cityCars = [];
let inCity = 0, cityTimer = 0, cityPop = 0, pedsKilled = save.p | 0, pedCombo = 0, pedComboT = 0, cityDenyT = 0, themeCity = false;
const hrAt = (z, k) => Math.sin(z * 0.004 + k) * 6 + Math.sin(z * 0.0013 + k * 2) * 12 + 8;   // profil en long de l'autoroute
const xRoad = (z, k) => k * ROAD_SP + wig(z, k);
const cW = (c, u, v) => [c.x + u * c.cs + v * c.sn, c.z - u * c.sn + v * c.cs];                 // local -> monde
const cL = (c, x, z) => { const dx = x - c.x, dz = z - c.z; return [dx * c.cs - dz * c.sn, dx * c.sn + dz * c.cs]; };   // monde -> local

// ---------- emplacement des villes : une par créneau de 3600 m d'autoroute, là où la route est la plus droite ----------
function citySite(k, s) {
  if (OFF) return null;
  const key = k * 100003 + s;
  let c = cityCache.get(key);
  if (c !== undefined) return c;
  c = null;
  if (h2(k * 7 + 3, s * 13 + 5) < 0.85) {
    let best = 1e9, bz = 0;
    for (let i = 0; i < 24; i++) {
      const z = (s + 0.14 + 0.72 * (i + 0.5) / 24) * C_SLOT, x0 = xRoad(z, k), sl = (xRoad(z + 1, k) - xRoad(z - 1, k)) / 2;
      let dev = 0;
      for (let v = -368; v <= 368; v += 46) dev = Math.max(dev, Math.abs(xRoad(z + v, k) - x0 - sl * v));
      if (dev < best) { best = dev; bz = z; }
    }
    if (best < 24) {
      const sl = (xRoad(bz + 1, k) - xRoad(bz - 1, k)) / 2, a = Math.atan(sl);
      c = { key, k, s, x: xRoad(bz, k), z: bz, a, cs: Math.cos(a), sn: Math.sin(a), boxes: [], circ: [], group: null };
    }
  }
  cityCache.set(key, c);
  return c;
}
// 0 hors ville, 1 dans la ville, transition de 90 m autour. Appelé à chaque heightAt : on garde en mémoire les 3 créneaux voisins.
let mK = NaN, mS = NaN, mA = null, mB = null, mC = null;
function cityEdge(c, x, z) {
  const dx = x - c.x, dz = z - c.z;
  if (dx * dx + dz * dz > 640 * 640) return 0;
  const u = dx * c.cs - dz * c.sn, v = dx * c.sn + dz * c.cs;
  const du = Math.abs(u) - C_HU, dv = Math.abs(v) - C_HV;
  if (du <= 0 && dv <= 0) return 1;
  const e2 = (du > 0 ? du * du : 0) + (dv > 0 ? dv * dv : 0);
  return e2 >= 8100 ? 0 : 1 - ss(0, 90, Math.sqrt(e2));
}
function cityMask(x, z) {
  const k = Math.round(x / ROAD_SP), s = Math.floor(z / C_SLOT);
  if (k !== mK || s !== mS) { mK = k; mS = s; mA = citySite(k, s - 1); mB = citySite(k, s); mC = citySite(k, s + 1); }
  let m = 0;
  if (mA) m = cityEdge(mA, x, z);
  if (mB) m = Math.max(m, cityEdge(mB, x, z));
  if (mC) m = Math.max(m, cityEdge(mC, x, z));
  return m;
}
// ---------- crochets appelés par le moteur (voir BIOME-VILLE.txt) ----------
function cityTint(out, o, wx, wz) {            // couleur du sol : béton, et asphalte sous l'avenue
  const m = cityMask(wx, wz);
  if (m <= 0) return;
  const n = 0.93 + 0.14 * vn(wx * 0.05, wz * 0.05), a = 1 - ss(24, 31, Math.abs(roadOffset(wx, wz)));
  const r = mixv(0.37, 0.16, a) * n, g = mixv(0.37, 0.17, a) * n, b = mixv(0.36, 0.18, a) * n;
  out[o] = mixv(out[o], r, m); out[o + 1] = mixv(out[o + 1], g, m); out[o + 2] = mixv(out[o + 2], b, m);
}
function cityFilter(lists, solids, x0, z0) {   // retire arbres, herbes et rochers sauvages dans la ville
  const q = CH / 2;
  if (!cityMask(x0 + q, z0 + q) && !cityMask(x0, z0) && !cityMask(x0 + CH, z0) && !cityMask(x0, z0 + CH) && !cityMask(x0 + CH, z0 + CH)) return;
  for (const kd in lists) lists[kd] = lists[kd].filter(e => cityMask(x0 + e.lx, z0 + e.lz) < 0.25);
  for (let i = solids.length - 1; i >= 0; i--) if (cityMask(solids[i].x, solids[i].z) >= 0.25) solids.splice(i, 1);
}
function cityLocksMode() {                     // en ville : conduite normale uniquement
  if (inCity <= 0.35) return false;
  if (cityDenyT <= 0) { cityDenyT = 1.2; showHint('En ville : conduite normale uniquement', 1800); }
  return true;
}

// ---------- matériaux ----------
function winCanvas(lit) {                      // fenêtres : carte de couleur (jour) ou d'émission (nuit)
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const on = h2(x * 3 + 1, y * 5 + 2) < 0.4, warm = h2(x + 9, y + 4) < 0.6;
    if (lit) { if (!on) continue; g.fillStyle = warm ? '#ffd98a' : '#a9d6ff'; }
    else g.fillStyle = on ? '#6d86a2' : '#27323f';
    g.fillRect(x * 32 + 7, y * 32 + 8, 18, 17);
    if (!lit) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x * 32 + 7, y * 32 + 8, 18, 5); }
  }
  if (!lit) { g.fillStyle = '#cfcfcf'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 32 + 28, 128, 4); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.anisotropy = 4; t.encoding = THREE.sRGBEncoding;
  return t;
}
const cityWallMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: winCanvas(false), emissive: 0xffffff, emissiveMap: winCanvas(true), emissiveIntensity: 0 });
const cityPlainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const cityGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
// flaques de lumière sous les lampadaires (de nuit seulement) : pas de vraies lumières, un simple disque additif posé sur le sol
const cityPoolMat = new THREE.MeshBasicMaterial({
  map: (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,214,140,1)'); gr.addColorStop(0.3, 'rgba(255,196,112,.5)'); gr.addColorStop(0.7, 'rgba(255,176,90,.12)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  })(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0
});
function cityGroundMaterial(f) {               // même shader que le terrain (grain, route) ; décalage de profondeur contre le scintillement
  const m = terrainMat.clone();
  m.onBeforeCompile = (shader) => {            // le grain du terrain naturel est trop fort sur un sol aménagé (on dirait de la neige) : on l'atténue
    terrainMat.onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('diffuseColor.rgb *= detail;', 'diffuseColor.rgb *= mix(1.0, detail, 0.38);');
  };
  m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f;
  return m;
}
const cityGroundMat = cityGroundMaterial(-3), cityMarkMat = cityGroundMaterial(-7);

// ---------- petits outils de géométrie ----------
const cityBuf = () => ({ p: [], n: [], c: [], t: [] });
function cityGeo(b, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.t, 2));
  return g;
}
const QI = [0, 1, 2, 0, 2, 3];
function cityQuad(b, P, nx, ny, nz, C, T) {    // 4 sommets, sens anti-horaire vu de l'extérieur
  for (const i of QI) {
    b.p.push(P[i][0], P[i][1], P[i][2]); b.n.push(nx, ny, nz); b.c.push(C[i][0], C[i][1], C[i][2]);
    if (T) b.t.push(T[i][0], T[i][1]);
  }
}
// boîte : murs fenêtrés (ou unis si wall est fourni), toit uni. Les murs s'assombrissent vers le bas comme les arbres du jeu.
function cityBox(Wb, Rb, x0, y0, z0, x1, y1, z1, col, ou, ov, wall) {
  const H = Math.max(1, y1 - y0), sh = y => { const k = 0.62 + 0.55 * clamp((y - y0) / H, 0, 1); return [col[0] * k, col[1] * k, col[2] * k]; };
  const F = [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, z1 - z0],
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, z1 - z0],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, x1 - x0],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, x1 - x0]];
  const c0 = sh(y0), c1 = sh(y1);
  for (const f of F) {
    const L = f[7] / 12, V = (y1 - y0) / 14;
    cityQuad(wall || Wb, f, f[4], f[5], f[6], [c0, c0, c1, c1], wall ? null : [[ou, ov], [ou + L, ov], [ou + L, ov + V], [ou, ov + V]]);
  }
  const rc = [col[0] * 0.72, col[1] * 0.72, col[2] * 0.72];
  cityQuad(Rb, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 0, 1, 0, [rc, rc, rc, rc]);
}

// ---------- construction d'une ville ----------
const C_WALL = [[0.8, 0.76, 0.7], [0.66, 0.7, 0.76], [0.74, 0.52, 0.44], [0.6, 0.64, 0.62], [0.86, 0.84, 0.76], [0.55, 0.58, 0.66]];
const C_GLASS = [[0.34, 0.56, 0.72], [0.3, 0.52, 0.58], [0.42, 0.5, 0.66]];
const C_NEON = [[1, 0.25, 0.4], [0.2, 0.9, 1], [1, 0.85, 0.2], [0.7, 0.35, 1]];
const C_ASPH = [0.15, 0.16, 0.17], C_SIDE = [0.45, 0.45, 0.43], C_GRASS = [0.26, 0.5, 0.2], C_WHITE = [0.85, 0.85, 0.82], C_YEL = [0.9, 0.7, 0.15], C_POLE = [0.2, 0.22, 0.25];

// La construction se fait par tranches (une par image, ~3 ms chacune) : une ville entière d'un coup faisait un accroc de 40 ms.
function cityBuild(c) { const g = cityBuildGen(c); while (!g.next().done); }   // version d'un seul coup (tests, ?city)
function* cityBuildGen(c) {
  const rng = mulberry32((c.key * 2654435761) >>> 0), k = c.k;
  const Wb = cityBuf(), Rb = cityBuf(), Gb = cityBuf(), Mb = cityBuf(), Nb = cityBuf(), Pb = cityBuf(), tl = [];
  c.boxes.length = 0; c.circ.length = 0;
  const gy = (u, v) => hrAt(c.z - u * c.sn + v * c.cs, k);
  const flat = (b, u0, u1, v0, v1, off, col, jit) => {     // rectangle posé sur le sol, découpé pour suivre la pente
    const nu = Math.max(1, Math.ceil((u1 - u0) / 40)), nv = Math.max(1, Math.ceil((v1 - v0) / 40));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = u0 + (u1 - u0) * i / nu, e = u0 + (u1 - u0) * (i + 1) / nu, d = v0 + (v1 - v0) * j / nv, f = v0 + (v1 - v0) * (j + 1) / nv;
      const q = 1 + (jit || 0) * (rng() - 0.5), cc = [col[0] * q, col[1] * q, col[2] * q];
      cityQuad(b, [[a, gy(a, f) + off, f], [e, gy(e, f) + off, f], [e, gy(e, d) + off, d], [a, gy(a, d) + off, d]], 0, 1, 0, [cc, cc, cc, cc]);
    }
  };
  // rues : est-ouest d'un bloc à l'autre, nord-sud entre deux carrefours (jamais deux surfaces superposées)
  for (const vs of C_VS) { flat(Gb, -340, -28, vs - 8, vs + 8, 0.08, C_ASPH, 0.06); flat(Gb, 28, 340, vs - 8, vs + 8, 0.08, C_ASPH, 0.06); }
  for (let i = 0; i < 7; i++) if (i !== C_AVE) for (let j = 0; j < 9; j++) flat(Gb, C_US[i] - 8, C_US[i] + 8, C_VS[j] + 8, C_VS[j + 1] - 8, 0.08, C_ASPH, 0.06);
  yield;
  // passages piétons et lignes centrales
  for (let i = 0; i < 7; i++) {
    if (i === C_AVE) continue;
    const uc = C_US[i];
    for (let j = 0; j < 10; j++) {
      const vs = C_VS[j];
      for (let t = -6; t <= 6; t += 2.4) for (const s of [-1, 1]) {
        flat(Mb, uc + (s > 0 ? 8 : -11), uc + (s > 0 ? 11 : -8), vs + t - 0.6, vs + t + 0.6, 0.1, C_WHITE, 0);
        flat(Mb, uc + t - 0.6, uc + t + 0.6, vs + (s > 0 ? 8 : -11), vs + (s > 0 ? 11 : -8), 0.1, C_WHITE, 0);
      }
      if (j < 9) for (let v = vs + 14; v < C_VS[j + 1] - 18; v += 12) flat(Mb, uc - 0.15, uc + 0.15, v, v + 6, 0.1, C_YEL, 0);
    }
  }
  for (const vs of C_VS) for (const [a, b] of [[-330, -40], [40, 330]]) for (let u = a; u < b; u += 12) {
    if (!C_US.some(x => Math.abs(u + 3 - x) < 14)) flat(Mb, u, u + 6, vs - 0.15, vs + 0.15, 0.1, C_YEL, 0);
  }
  yield;
  const lamp = (u, v) => {
    const y = gy(u, v) + 0.2;
    cityBox(Rb, Rb, u - 0.1, y, v - 0.1, u + 0.1, y + 6, v + 0.1, C_POLE, 0, 0, Rb);
    cityBox(Nb, Nb, u - 0.5, y + 6, v - 0.2, u + 0.5, y + 6.25, v + 0.2, [1, 0.85, 0.5], 0, 0, Nb);
    c.circ.push({ u, v, r: 0.35 });
    const pr = 9.5, pc = [1, 1, 1];                                // flaque de lumière
    cityQuad(Pb, [[u - pr, gy(u - pr, v + pr) + 0.3, v + pr], [u + pr, gy(u + pr, v + pr) + 0.3, v + pr], [u + pr, gy(u + pr, v - pr) + 0.3, v - pr], [u - pr, gy(u - pr, v - pr) + 0.3, v - pr]], 0, 1, 0, [pc, pc, pc, pc], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  const lot = (cu, cv, cf, sv) => {
    const [wx, wz] = cW(c, cu, cv);
    if (Math.abs(roadOffset(wx, wz)) < 32) return;            // l'autoroute passe ici : on laisse la place vide
    const g0 = gy(cu, cv), y0 = g0 - 3, rr = rng(), col = C_WALL[rng() * 6 | 0], ou = rng() * 8, ov = rng() * 8;
    if (rr < 0.1) {                                            // parc
      flat(Mb, cu - 14, cu + 14, cv - 14, cv + 14, 0.24, C_GRASS, 0.1);
      for (let i = 0; i < 6; i++) {
        const u = cu + (rng() - 0.5) * 24, v = cv + (rng() - 0.5) * 24, s = 0.8 + rng() * 0.6;
        tl.push({ lx: u, lz: v, h: gy(u, v) + 0.24, ry: rng() * 6.28, sx: s, sy: s, sz: s, tc: leafTint(B_PLAINS, rng, 'oak') });
        c.circ.push({ u, v, r: 0.55 * s + 0.1 });
      }
      return;
    }
    c.boxes.push({ u0: cu - 14, u1: cu + 14, v0: cv - 14, v1: cv + 14 });
    let top;
    if (cf > 0.3 && rr < 0.22 + cf * 0.5) {                    // tour : socle, fût vitré, couronne, antenne
      const H = 45 + cf * 95 * (0.4 + rng() * 0.6), pod = 9 + rng() * 5, tw = 8 + rng() * 2, gc = C_GLASS[rng() * 3 | 0];
      cityBox(Wb, Rb, cu - 13.5, y0, cv - 13.5, cu + 13.5, g0 + pod, cv + 13.5, col, ou, ov);
      cityBox(Wb, Rb, cu - tw - 2.5, g0 + pod - 1, cv - tw - 2.5, cu + tw + 2.5, g0 + H, cv + tw + 2.5, gc, ov, ou);
      cityBox(Wb, Rb, cu - tw + 1, g0 + H - 1, cv - tw + 1, cu + tw - 1, g0 + H * 1.12, cv + tw - 1, gc, ou, ou);
      cityBox(Rb, Rb, cu - 0.2, g0 + H * 1.12, cv - 0.2, cu + 0.2, g0 + H * 1.12 + 10 + rng() * 14, cv + 0.2, [0.7, 0.7, 0.72], 0, 0, Rb);
      top = g0 + pod;
    } else if (rr < 0.78) {                                    // immeuble
      const H = 14 + rng() * 26 * (0.5 + cf), w = 11.5 + rng() * 2;
      cityBox(Wb, Rb, cu - w, y0, cv - w, cu + w, g0 + H, cv + w, col, ou, ov);
      top = g0 + H;
    } else {                                                   // commerce avec enseigne néon
      const H = 7 + rng() * 5, nc = C_NEON[rng() * 4 | 0];
      cityBox(Wb, Rb, cu - 13.5, y0, cv - 13.5, cu + 13.5, g0 + H, cv + 13.5, col, ou, ov);
      const zf = cv + sv * 13.8;
      cityBox(Nb, Nb, cu - 4, g0 + 4, Math.min(zf, zf + sv * 0.3) - 0.15, cu + 4, g0 + 5.6, Math.max(zf, zf + sv * 0.3) + 0.15, nc, 0, 0, Nb);
      top = g0 + H;
    }
    for (let i = 0; i < 2; i++) {                              // climatiseurs sur le toit
      const ax = cu + (rng() - 0.5) * 12, az = cv + (rng() - 0.5) * 12;
      cityBox(Rb, Rb, ax - 1.2, top, az - 1.2, ax + 1.2, top + 1.4, az + 1.2, [0.45, 0.46, 0.48], 0, 0, Rb);
    }
  };
  for (const side of [-1, 1]) for (let n = 0; n < 4; n++) {
    for (let r = -4; r <= 4; r++) {
      const bu = side * (60 + 80 * n), bv = 80 * r, cf = 1 - clamp(Math.hypot(bu * 0.8, bv) / 420, 0, 1);
      flat(Gb, bu - 32, bu + 32, bv - 32, bv + 32, 0.2, C_SIDE, 0.12);
      for (const sU of [-1, 1]) for (const sV of [-1, 1]) lamp(bu + sU * 31, bv + sV * 20);
      for (const lu of [-15, 15]) for (const lv of [-15, 15]) lot(bu + lu, bv + lv, cf, lv < 0 ? -1 : 1);
    }
    yield;
  }
  const grp = new THREE.Group(), add = (geo, mat, cast) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = true; grp.add(m); };
  add(cityGeo(Wb, true), cityWallMat, true); yield; add(cityGeo(Rb), cityPlainMat, true); yield;
  add(cityGeo(Gb), cityGroundMat); add(cityGeo(Mb), cityMarkMat); add(cityGeo(Nb), cityGlowMat); yield;
  { const pm = new THREE.Mesh(cityGeo(Pb, true), cityPoolMat); pm.renderOrder = 3; grp.add(pm); }
  if (tl.length) { const im = makeInstances(GEO.oakCity, tl); im.castShadow = true; grp.add(im); }
  grp.rotation.y = c.a;
  c.group = grp; scene.add(grp);
}
function cityDispose(c) {
  c.job = null;
  if (c.group) {
    scene.remove(c.group);
    c.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry) o.geometry.dispose(); });
  }
  for (let i = cityPeds.length - 1; i >= 0; i--) if (cityPeds[i].c === c) { scene.remove(cityPeds[i].g); cityPeds.splice(i, 1); }
  for (let i = cityCars.length - 1; i >= 0; i--) if (cityCars[i].c === c) { scene.remove(cityCars[i].g); cityCars.splice(i, 1); }
  c.group = null;
}
function cityDist(c, x, z) { const [u, v] = cL(c, x, z); return Math.hypot(Math.max(Math.abs(u) - C_HU, 0), Math.max(Math.abs(v) - C_HV, 0)); }

// repousse l'objet o (x, z) hors des immeubles et lampadaires de la ville c ; rend la normale en repère monde, ou null
function cityPushOut(c, o, pr) {
  const [u0, v0] = cL(c, o.x, o.z);
  if (Math.abs(u0) > C_HU + 20 || Math.abs(v0) > C_HV + 20) return null;
  let u = u0, v = v0, nx = 0, nz = 0, hit = false;
  const push = (px, pz, r) => {                       // cercle (le véhicule) contre un point ou une boîte déjà ramenée à son point le plus proche
    const dx = u - px, dz = v - pz, d2 = dx * dx + dz * dz, rr = r + pr;
    if (d2 >= rr * rr) return;
    let ux, uz, d = Math.sqrt(d2);
    if (d > 1e-4) { ux = dx / d; uz = dz / d; } else { ux = 1; uz = 0; d = 0; }
    u += ux * (rr - d); v += uz * (rr - d); nx = ux; nz = uz; hit = true;
  };
  for (const b of c.boxes) {
    if (u < b.u0 - 4 || u > b.u1 + 4 || v < b.v0 - 4 || v > b.v1 + 4) continue;
    if (u > b.u0 && u < b.u1 && v > b.v0 && v < b.v1) {   // au centre de la boîte : sortie par le côté le plus proche
      const e = [u - b.u0, b.u1 - u, v - b.v0, b.v1 - v], m = Math.min(...e);
      if (m === e[0]) { u = b.u0 - pr; nx = -1; nz = 0; } else if (m === e[1]) { u = b.u1 + pr; nx = 1; nz = 0; } else if (m === e[2]) { v = b.v0 - pr; nx = 0; nz = -1; } else { v = b.v1 + pr; nx = 0; nz = 1; }
      hit = true; continue;
    }
    push(clamp(u, b.u0, b.u1), clamp(v, b.v0, b.v1), 0);
  }
  for (const q of c.circ) if (Math.abs(u - q.u) < 4 && Math.abs(v - q.v) < 4) push(q.u, q.v, q.r);
  if (!hit) return null;
  o.x += (u - u0) * c.cs + (v - v0) * c.sn; o.z += -(u - u0) * c.sn + (v - v0) * c.cs;
  return { x: nx * c.cs + nz * c.sn, z: -nx * c.sn + nz * c.cs };
}
// ---------- collisions : la voiture rebondit sur les immeubles, lampadaires et arbres du parc ----------
function cityCollide(c) {
  if (GS.P.alt > 8) return;
  const n = cityPushOut(c, GS.P, GS.onFoot ? 0.5 : 1.55);   // rayon du joueur : voiture ou piéton
  if (!n) return;
  const wx = n.x, wz = n.z, vn_ = GS.P.vx * wx + GS.P.vz * wz;
  if (vn_ < 0) {
    GS.P.vx -= 1.3 * vn_ * wx; GS.P.vz -= 1.3 * vn_ * wz;
    if (vn_ < -12 && !GS.onFoot) { puff(GS.P.x, GS.P.y + 0.8, GS.P.z); puff(GS.P.x - wx, GS.P.y + 1.2, GS.P.z - wz); }
    if (vn_ < -2.5 && !GS.onFoot) { carCrash({ sev: -vn_, nx: wx, nz: wz, t: null }); crashHurt(-vn_); }   // la tôle se froisse : étincelles et bruit comme contre un arbre ; un très gros choc fait aussi mal
  }
}
// n'importe quel véhicule ou piéton (police) : repoussé hors de la ville la plus proche
function cityPush(o, r) {
  for (const c of cityLive.values()) if (c.group && cityDist(c, o.x, o.z) < 40) { const n = cityPushOut(c, o, r); if (n) return n; }
  return null;
}

// ---------- passants ----------
// le dessin (visage, coiffure, bras et jambes articulés) vient de 43-people.js
function makePed(tier) {
  const per = buildPerson(pedLook(Math.random));
  let aura = null;
  if (tier) { aura = new THREE.Mesh(auraGeo, auraMats[tier]); aura.scale.set(0.6, 1.15, 0.6); aura.position.y = 1.05; per.g.add(aura); }
  return { g: per.g, body: per.body, legs: per.legs, arms: per.arms, per, aura };
}
const nodePos = (c, n) => cW(c, C_US[n[0]] + n[2] * (n[0] === C_AVE ? 29.5 : 9.5), C_VS[n[1]] + n[3] * 9.5);
// les passants marchent de coin de trottoir en coin de trottoir : [rue nord-sud, rue est-ouest, côté u, côté v]
function pedNext(p) {
  const [i, j, cu, cv] = p.n, opts = [];
  if (i !== C_AVE) opts.push([i, j, -cu, cv]);               // traverser la rue nord-sud
  opts.push([i, j, cu, -cv]);                                 // traverser la rue est-ouest
  if (j + cv >= 0 && j + cv < 10) opts.push([i, j + cv, cu, -cv]);
  if (i + cu >= 0 && i + cu < 7) opts.push([i + cu, j, -cu, cv]);
  let ok = opts.filter(o => !p.prev || o.join() !== p.prev);
  if (!ok.length) ok = opts;
  let pick = ok[Math.random() * ok.length | 0];
  if (p.flee) { let bd = -1; for (const o of ok) { const [x, z] = nodePos(p.c, o), d = Math.hypot(x - GS.P.x, z - GS.P.z); if (d > bd) { bd = d; pick = o; } } }
  p.prev = p.n.join(); p.n = pick;
  [p.tx, p.tz] = nodePos(p.c, pick);
}
function spawnPed(c) {
  const n = [Math.random() * 7 | 0, Math.random() * 10 | 0, Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? -1 : 1];
  const [x, z] = nodePos(c, n), d = Math.hypot(x - GS.P.x, z - GS.P.z);
  if (d < 40 || d > 170) return false;
  const roll = Math.random(), tier = roll < 0.015 ? 2 : (roll < 0.085 ? 1 : 0), m = makePed(tier);
  const sc = 0.92 + Math.random() * 0.2; m.g.scale.setScalar(sc);
  scene.add(m.g);
  const p = { kind: 'ped', c, g: m.g, body: m.body, legs: m.legs, arms: m.arms, per: m.per, aura: m.aura, tier, name: 'ped', n, x, z, y: surfaceAt(x, z) + 0.14, yaw: 0, sp0: 1.1 + Math.random() * 0.6, ph: Math.random() * 6, legsOn: true, flee: false, sc, dead: false, age: 0, prev: null };
  p.tx = x; p.tz = z; pedNext(p);
  cityPeds.push(p);
  return true;
}
function killPed(p) {
  p.dead = true; p.age = 0; p.bleed = 5; p.bt = 0;
  p.kvx = GS.P.vx * 0.8 + (Math.random() - 0.5) * 4; p.kvz = GS.P.vz * 0.8 + (Math.random() - 0.5) * 4;
  p.kvy = 5 + Math.random() * 7 + Math.min(Math.hypot(GS.P.vx, GS.P.vz), 60) * 0.15; p.spin = (Math.random() - 0.5) * 12;
  setPersonLOD(p.per, false); p.per.root.rotation.x = 0; p.per.root.position.y = 0;
  for (const l of p.legs) l.pv.rotation.x = (Math.random() - 0.5) * 1.6;
  for (const l of p.arms) { l.pv.rotation.x = (Math.random() - 0.5) * 2.6; l.pv.rotation.z = (Math.random() - 0.5) * 1.4; }
  bleed(p.x, p.y + 0.9, p.z, 0.9, GS.P.vx, GS.P.vz);
  if (p.aura) p.aura.visible = false;
  pedCombo = pedComboT > 0 ? Math.min(pedCombo + 1, 5) : 1; pedComboT = 4;     // enchaîner les passants multiplie le gain (×5 max)
  pedsKilled++;
  GS.addMoney(12 * TIER_MUL[p.tier] * pedCombo, 'Passant' + TIER_TXT[p.tier] + (pedCombo > 1 ? ' · combo ×' + pedCombo : ''));
  GS.heatAdd(18, 'passant');
}
function pedStep(p, dt, pd, pspd) {
  const sx = GS.P.x - GS.P.px, sz = GS.P.z - GS.P.pz, l2 = sx * sx + sz * sz;
  const tt = l2 > 1e-6 ? clamp(((p.x - GS.P.px) * sx + (p.z - GS.P.pz) * sz) / l2, 0, 1) : 0;
  if (GS.P.alt < 3 && pspd > 4 && Math.hypot(GS.P.px + sx * tt - p.x, GS.P.pz + sz * tt - p.z) < 1.7) { killPed(p); return; }
  p.flee = pd < 26 && pspd > 8;
  const spd = p.flee ? 5.5 : p.sp0, ex = p.tx - p.x, ez = p.tz - p.z, d = Math.hypot(ex, ez);
  if (d < 0.5) pedNext(p);
  else {
    p.x += ex / d * spd * dt; p.z += ez / d * spd * dt;
    p.yaw += clamp(normAngle(Math.atan2(-ex, -ez) - p.yaw), -7 * dt, 7 * dt);
  }
  p.y = surfaceAt(p.x, p.z) + 0.14;
  const near = pd < 90;
  setPersonLOD(p.per, !near);
  if (near) animatePerson(p.per, dt, spd, 0, 0);
}

// ---------- voitures de la ville : circulent à droite, certaines sont garées ----------
// axe 0 : rue nord-sud (position u = côté, v = distance) ; axe 1 : rue est-ouest (u = distance, v = côté)
const laneOff = o => o.ax ? (o.dir > 0 ? 3.3 : -3.3) : (o.dir > 0 ? -3.3 : 3.3);      // on roule à droite
const centre = o => o.ax ? C_VS[o.st] : C_US[o.st];
const carLane = o => centre(o) + laneOff(o);
function carSetup(o) { o.l = centre(o) + (o.park ? laneOff(o) * 1.91 : laneOff(o)); }   // garée : 6,3 m de l'axe, contre le trottoir
function spawnCityCar(c, park) {
  const ax = Math.random() < 0.5 ? 0 : 1, dir = Math.random() < 0.5 ? 1 : -1;
  let st, s;
  if (ax === 0) { st = [0, 1, 2, 4, 5, 6][Math.random() * 6 | 0]; s = (Math.random() - 0.5) * 680; }
  else { st = Math.random() * 10 | 0; s = (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 260); }
  const o = { c, ax, st, dir, s, l: 0, park, v: 0, lastX: -1 };
  carSetup(o);
  const [x, z] = cW(c, ax ? s : o.l, ax ? o.l : s), d = Math.hypot(x - GS.P.x, z - GS.P.z);
  if (d < 50 || d > 230) return false;
  if (park) {                                                 // garées : jamais dans un carrefour
    const list = ax ? C_US : C_VS;
    if (list.some((q, i) => !(ax && i === C_AVE) && Math.abs(s - q) < 16)) return false;
  }
  for (const q of cityCars) if (Math.hypot(q.x - x, q.z - z) < 12) return false;
  const type = pickCarType(true);
  const m = makeTrafficCar(type, carColor(type));
  Object.assign(o, { type, g: m.g, body: m.body, spins: m.spins, circles: m.circles, x, z, y: surfaceAt(x, z) + 0.08, yaw: 0, pitch: 0, base: 8 + Math.random() * 6, wOn: true });
  o.yaw = carYaw(o); cityCars.push(o);
  return true;
}
function carYaw(o) {
  const du = o.ax ? o.dir : 0, dv = o.ax ? 0 : o.dir, c = o.c;
  return Math.atan2(-(du * c.cs + dv * c.sn), -(-du * c.sn + dv * c.cs));
}
function carStep(o, dt, pd) {
  const c = o.c, tl = carLane(o);
  if (!o.park) {
    // vitesse : on ralentit derrière une voiture ou devant le joueur
    const fx = o.ax ? o.dir : 0, fz = o.ax ? 0 : o.dir, wfx = fx * c.cs + fz * c.sn, wfz = -fx * c.sn + fz * c.cs;
    let vt = o.base;
    const chk = (x, z, v) => { const dx = x - o.x, dz = z - o.z, ah = dx * wfx + dz * wfz, sd = Math.abs(-dx * wfz + dz * wfx); if (ah > 0 && ah < 30 && sd < 2.7) vt = Math.min(vt, v, Math.max(0, (ah - 7) * 1.2)); };
    for (const q of cityCars) if (q !== o && (!q.park || Math.abs(q.l - carLane(q)) < 2.4)) chk(q.x, q.z, q.v);
    for (const q of traffic) chk(q.x, q.z, q.v);
    chk(GS.P.x, GS.P.z, 0);
    o.v += clamp(vt - o.v, -25 * dt, 6 * dt);
    const s0 = o.s; o.s += o.dir * o.v * dt;
    o.l += (tl - o.l) * Math.min(1, 4 * dt);
    const list = o.ax ? C_US : C_VS;
    for (let i = 0; i < list.length; i++) {                   // carrefour : tout droit, ou tourner
      if (o.ax && i === C_AVE) continue;
      const key = (1 - o.ax) * 100 + i;
      if ((s0 - list[i]) * (o.s - list[i]) <= 0 && o.lastX !== key) {
        o.lastX = key;
        if (Math.random() < 0.4) { const old = o.st; o.ax = 1 - o.ax; o.st = i; o.dir = Math.random() < 0.5 ? 1 : -1; const t = o.s; o.s = o.l; o.l = t; o.lastX = o.ax * 100 + old; }
        break;
      }
    }
    // bout de rue (bord de la ville, ou bord de l'avenue) : demi-tour
    if (o.ax === 0 && Math.abs(o.s) > 345) o.dir = o.s > 0 ? -1 : 1;
    if (o.ax === 1 && (Math.abs(o.s) > 335 || Math.abs(o.s) < 36)) o.dir = o.s > 0 ? (Math.abs(o.s) < 36 ? 1 : -1) : (Math.abs(o.s) < 36 ? -1 : 1);
    const [x, z] = cW(c, o.ax ? o.s : o.l, o.ax ? o.l : o.s); o.x = x; o.z = z;
    o.yaw += normAngle(carYaw(o) - o.yaw) * Math.min(1, 6 * dt);
  }
  const hf = surfaceAt(o.x - Math.sin(o.yaw) * 1.8, o.z - Math.cos(o.yaw) * 1.8), hb = surfaceAt(o.x + Math.sin(o.yaw) * 1.8, o.z + Math.cos(o.yaw) * 1.8);
  o.y = (hf + hb) / 2 + 0.08; o.pitch = Math.atan2(hf - hb, 3.6);
  const nearC = pd < (o.g.userData.lib ? 90 : 40);   // agent 14 : voitures simples fondues dès 40 m (les modèles détaillés à 90)
  if (nearC) for (const s of o.spins) s.rotation.x -= o.v * dt / 0.4;
  if (nearC !== o.wOn) { o.wOn = nearC; setTrafficFar(o, !nearC); }   // au loin : un seul maillage + les feux
  o.body.castShadow = pd < 125; o.g.visible = pd < 640;
}
function destroyCityCar(o, i, power, lite) {
  GS.createExplosion(o.x, o.y, o.z, power, lite);
  cityCars.splice(i, 1);
  if (lite) scene.remove(o.g);
  else {   // comme le trafic de la route : l'épave est projetée en avant en tournoyant, puis retombe et explose une seconde fois
    const fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw), sp = 16 + 9 * power + Math.hypot(GS.P.vx, GS.P.vz) * 0.45;
    if (!o.wOn) { o.wOn = true; setTrafficFar(o, false); }
    wrecks.push({ g: o.g, x: o.x, y: o.y, z: o.z, vx: fx * sp + (Math.random() - 0.5) * 6, vz: fz * sp + (Math.random() - 0.5) * 6, vy: 11 + Math.random() * 6,
      sx: (Math.random() - 0.5) * 7, sy: (Math.random() - 0.5) * 5, sz: (Math.random() - 0.5) * 8, rx: o.pitch || 0, ry: o.yaw, rz: 0, age: 0, pf: 0 });
  }
  GS.carsDestroyed++;
  GS.addMoney(GS.CAR_REW[o.type] || 30, CAR_NAME[o.type] || 'Voiture');
  GS.heatAdd(9, 'voiture');
}
function cityCarHits() {
  for (let i = cityCars.length - 1; i >= 0; i--) {
    const o = cityCars[i], tbx = Math.sin(o.yaw), tbz = Math.cos(o.yaw);
    let hit = false, impact = 0, hnx = 0, hnz = 0;
    for (const q of o.circles) {
      const cx = o.x + tbx * q.z, cz = o.z + tbz * q.z, ex = GS.P.x - cx, ez = GS.P.z - cz, rr = q.r + 1.7, d2 = ex * ex + ez * ez;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001, nx = ex / d, nz = ez / d;
        impact = Math.abs((GS.P.vx - tbx * -o.v) * nx + (GS.P.vz - tbz * -o.v) * nz);
        GS.P.x += nx * (rr - d) * 0.45; GS.P.z += nz * (rr - d) * 0.45; hit = true; hnx = nx; hnz = nz; break;
      }
    }
    if (!hit) continue;
    const pw = clamp(impact / 22, 0.8, 1.8);
    destroyCityCar(o, i, pw, false);
    const kick = 12 + 8 * pw, fx = -Math.sin(GS.P.yaw), fz = -Math.cos(GS.P.yaw);   // le souffle propulse la voiture
    GS.P.vx += fx * kick; GS.P.vz += fz * kick; GS.nitK = Math.min(1, GS.nitK + 0.7);
  }
}
function cityBlast(x, z, r) {                  // appelé par blastAt (météores, explosions) : tue passants et voitures de la ville
  for (let i = cityCars.length - 1; i >= 0; i--) { const o = cityCars[i]; if (Math.hypot(o.x - x, o.z - z) < r) destroyCityCar(o, i, 1, true); }
  for (const p of cityPeds) if (!p.dead && Math.hypot(p.x - x, p.z - z) < r) killPed(p);
}

// ---------- gestion : villes proches, population, mode, interface ----------
function cityManage() {
  const k = Math.round(GS.P.x / ROAD_SP), s = Math.floor(GS.P.z / C_SLOT);
  for (let d = -1; d <= 1; d++) {
    const c = citySite(k, s + d);
    if (c && !cityLive.has(c.key) && Math.hypot(GS.P.x - c.x, GS.P.z - c.z) < 1000) { c.job = cityBuildGen(c); cityLive.set(c.key, c); }
  }
  for (const [key, c] of cityLive) if (Math.hypot(GS.P.x - c.x, GS.P.z - c.z) > 1700) { cityDispose(c); cityLive.delete(key); }
  for (let i = animals.length - 1; i >= 0; i--) if (cityMask(animals[i].x, animals[i].z) > 0.3) { scene.remove(animals[i].g); animals.splice(i, 1); }
  const inside = inCity > 0.5;                 // étiquette et teinte du panneau : « Ville » tant qu'on y est
  if (inside !== themeCity) { themeCity = inside; GS.applyTheme(GS.curBiome >= 0 ? GS.curBiome : 2); }
}
let teleDone = false;
function cityTeleport() {                      // ?city : démarre 560 m avant la première ville, sur l'autoroute, en route vers elle
  for (let s = -1; s >= -10; s--) {
    const c = citySite(0, s);
    if (c) { const z = c.z + 560 * c.cs; GS.P.x = xRoad(z, 0); GS.P.z = z; GS.P.px = GS.P.x; GS.P.pz = GS.P.z; GS.P.yaw = c.a; GS.P.vx = GS.P.vz = 0; return; }
  }
}
function cityStep(dt) {
  if (!teleDone) { teleDone = true; if (QS.has('city')) cityTeleport(); }
  inCity = cityMask(GS.P.x, GS.P.z);
  cityTimer -= dt; cityDenyT -= dt; pedComboT -= dt;
  if (cityTimer <= 0) { cityTimer = 0.5; cityManage(); }
  if (inCity > 0.5 && (GS.flying || GS.dashing)) setMode(0);
  const ox = Math.round(GS.P.x / 1000) * 1000, oz = Math.round(GS.P.z / 1000) * 1000;
  const nl = clamp(1.1 - GS.daylight * 2.2, 0, 1.1);
  cityWallMat.emissiveIntensity = nl;           // fenêtres allumées la nuit
  cityPoolMat.opacity = nl * 0.55;              // et lampadaires qui éclairent le sol
  let near = null, nd = 1e9;
  for (const c of cityLive.values()) {
    if (c.job && c.job.next().done) c.job = null;      // une tranche de construction par image
    if (!c.group) continue;
    c.group.position.set(c.x - ox, 0, c.z - oz);
    const d = cityDist(c, GS.P.x, GS.P.z);
    if (d < nd) { nd = d; near = c; }
  }
  if (!near) return;
  cityCollide(near);
  const active = nd < 160;
  cityPop -= dt;
  if (active && cityPop <= 0) {
    cityPop = 0.18;
    for (let i = 0, ok = 0; i < 8 && ok < 2 && cityPeds.length < 34; i++) if (spawnPed(near)) ok++;
    for (let i = 0, ok = 0; i < 10 && ok < 2 && cityCars.length < 22; i++) if (spawnCityCar(near, Math.random() < 0.4)) ok++;
  }
  for (let i = cityPeds.length - 1; i >= 0; i--) {
    const p = cityPeds[i], pd = Math.hypot(GS.P.x - p.x, GS.P.z - p.z);
    if (pd > 260 || !p.c.group) { scene.remove(p.g); cityPeds.splice(i, 1); continue; }
    if (p.dead) { updateCorpse(p, dt); if (p.age > 30) { scene.remove(p.g); cityPeds.splice(i, 1); continue; } }
    else pedStep(p, dt, pd, GS.onFoot ? 0 : Math.hypot(GS.P.vx, GS.P.vz));
    p.g.position.set(p.x - ox, p.y, p.z - oz); p.g.rotation.y = p.yaw; p.g.visible = pd < 260;
  }
  for (let i = cityCars.length - 1; i >= 0; i--) {
    const o = cityCars[i], pd = Math.hypot(GS.P.x - o.x, GS.P.z - o.z);
    if (pd > 300 || !o.c.group) { scene.remove(o.g); cityCars.splice(i, 1); continue; }
    carStep(o, dt, pd);
    o.g.position.set(o.x - ox, o.y, o.z - oz); o.g.rotation.set(o.pitch, o.yaw, 0);
  }
  if (GS.P.alt < 2.5 && !GS.onFoot) cityCarHits();
}
function cityBlocked(x, z, r) {
  for (const c of cityLive.values()) {
    if (!c.group) continue;
    const [u, v] = cL(c, x, z);
    if (Math.abs(u) > C_HU + 20 || Math.abs(v) > C_HV + 20) continue;
    for (const b of c.boxes) { const dx = u - clamp(u, b.u0, b.u1), dz = v - clamp(v, b.v0, b.v1); if (dx * dx + dz * dz < r * r) return true; }
    for (const q of c.circ) { const dx = u - q.u, dz = v - q.v, rr = q.r + r; if (dx * dx + dz * dz < rr * rr) return true; }
  }
  return false;
}
function cityFlush() { for (const c of cityLive.values()) while (c.job) { if (c.job.next().done) c.job = null; } }   // finit toutes les constructions en cours (tests)
return { pedKills: () => pedsKilled, blocked: cityBlocked, push: cityPush, flush: cityFlush, inside: () => inCity > 0.5, mask: cityMask, tint: cityTint, filter: cityFilter, locksMode: cityLocksMode, step: cityStep, blast: cityBlast,   // crochets du moteur
  site: citySite, build: cityBuild, live: cityLive, peds: cityPeds, cars: cityCars, spawnPed, spawnCar: spawnCityCar, killPed, collide: cityCollide, nodePos, cW, cL, teleport: cityTeleport };   // aussi utilisés par les tests
})();
GS.CITY = CITY;

