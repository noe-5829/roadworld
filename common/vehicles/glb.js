// Modèles Kenney Car Kit 3.1 et Quaternius (assets/models/vehicles*, CC0) → gabarits de véhicules.
// Chaque .glb est chargé UNE fois (ctx.loader) puis « cuit » : on lit ses triangles, on remet le modèle dans notre repère (avant = −Z,
// échelle du jeu), on classe chaque triangle (peinture repeignable / vitres / feux / reste) d'après la couleur de la palette Kenney
// (ou le nom du matériau Quaternius) et on fabrique les mêmes trois couches que les modèles en code. Résultat : aucune texture ni
// matériau propre au modèle à l'exécution (un matériau par couleur de carrosserie, comme avant), déformation, dégâts, feux,
// vue intérieure et flammes identiques. Les roues du Kenney deviennent de vraies roues qui tournent ; les pièces `debris-*` servent de débris.
// Tant qu'un modèle n'est pas chargé (ou s'il échoue), le modèle en code reste utilisé : le jeu n'est jamais bloqué.
import { boxPart, assemble, refineAssemble } from './geo.js';

const BASE = (p) => '../../assets/models/' + p + '.glb';
/** modèle du catalogue → fichier. repaint:false = livrée d'origine gardée (police, ambulance, pompiers…). */
export const GLB_ENTRIES = {
  sedan: { src: 'vehicles/sedan' }, compact: { src: 'vehicles/hatchback-sports' }, taxi: { src: 'vehicles/taxi' }, sport: { src: 'vehicles/sedan-sports' },
  suv: { src: 'vehicles/suv' }, van: { src: 'vehicles/van' }, ambulance: { src: 'vehicles/ambulance', repaint: false }, truck: { src: 'vehicles/truck' },
  police_patrol: { src: 'vehicles/police', repaint: false }, police_interceptor: { src: 'vehicles-quaternius/Cop', pack: 'quaternius', repaint: false },
  tracteur: { src: 'vehicles/tractor' }, bulldozer: { src: 'vehicles/tractor-shovel' }, camion_pompiers: { src: 'vehicles/firetruck', repaint: false },
  kart: { src: 'vehicles/kart-ooli' }, bolide: { src: 'vehicles/race' }, glacier: { src: 'vehicles/delivery' },
  suv_luxe: { src: 'vehicles/suv-luxury' }, livraison: { src: 'vehicles/delivery-flat' }, plateau: { src: 'vehicles/truck-flat' }, camion_ordures: { src: 'vehicles/garbage-truck', repaint: false },
  bolide_futur: { src: 'vehicles/race-future' }, tracteur_police: { src: 'vehicles/tractor-police', repaint: false },
  berline_b: { src: 'vehicles-quaternius/NormalCar1', pack: 'quaternius' }, berline_c: { src: 'vehicles-quaternius/NormalCar2', pack: 'quaternius' },
  coupe: { src: 'vehicles-quaternius/SportsCar2', pack: 'quaternius' }, sport_b: { src: 'vehicles-quaternius/SportsCar', pack: 'quaternius' },
};
/** pièce détachable → débris Kenney utilisé quand elle « part » (la carrosserie du .glb est d'un seul bloc) */
export const DEBRIS_FOR = { hood: 'debris-plate-a', door_l: 'debris-door', door_r: 'debris-door-window', bumper_f: 'debris-bumper', bumper_r: 'debris-bumper', mirror_l: 'debris-plate-small-a', mirror_r: 'debris-plate-small-b' };
const DEBRIS_IDS = [...new Set(Object.values(DEBRIS_FOR))];
const SCALE = { kenney: 1.5, quaternius: 1.05 };

const bakedStore = new WeakMap(), debrisStore = new WeakMap(), registered = new WeakSet();
const mapOf = (store, THREE) => { let m = store.get(THREE); if (!m) store.set(THREE, (m = new Map())); return m; };
export const hasGlb = (THREE, id) => mapOf(bakedStore, THREE).has(id);
export const bakedDebris = (THREE) => mapOf(debrisStore, THREE);

// ---------- couleurs ----------
function hsl(hex) {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: ((h * 60) + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}
const hueDist = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const palettes = new WeakMap();
/** Échantillonneur de la palette (texture colormap) : (u, v) → couleur sRGB 0xRRGGBB. Accepte une image canvas/bitmap ou des données brutes. */
function paletteOf(tex) {
  let f = palettes.get(tex); if (f) return f;
  const img = tex.image; let data, w, h, ch;
  if (img && img.data) { data = img.data; w = img.width; h = img.height; ch = data.length / (w * h); }
  else { const c = document.createElement('canvas'); w = c.width = img.width; h = c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); data = g.getImageData(0, 0, w, h).data; ch = 4; }
  const flip = !!tex.flipY;
  f = (u, v) => {
    u -= Math.floor(u); v -= Math.floor(v);
    const x = Math.min(w - 1, (u * w) | 0), y = Math.min(h - 1, ((flip ? 1 - v : v) * h) | 0), k = (y * w + x) * ch;
    return (data[k] << 16) | (data[k + 1] << 8) | data[k + 2];
  };
  palettes.set(tex, f); return f;
}

// ---------- cuisson d'une scène glTF ----------
/** @returns {{parts, wheels, dims, interior, lamps, anchors, glassHex, paintable, triangles}} dans le repère du jeu (avant = −Z, mètres) */
export function bakeScene(THREE, scene, entry) {
  const quat = entry.pack === 'quaternius', s = entry.scale || SCALE[quat ? 'quaternius' : 'kenney'], repaint = entry.repaint !== false;
  scene.updateMatrixWorld(true);
  const tris = [], wheelMeshes = [], v3 = new THREE.Vector3(), nm = new THREE.Matrix3(), tcol = new THREE.Color();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, idx = g.index, M = o.matrixWorld, mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const name = o.name || (o.parent && o.parent.name) || '', isWheel = /^wheel-(front|back)-(left|right)$/.test(name);
    nm.getNormalMatrix(M);
    const pal = mat && mat.map ? paletteOf(mat.map) : null;
    let matHex = 0xcccccc; if (mat && mat.color) { tcol.copy(mat.color).convertLinearToSRGB(); matHex = tcol.getHex(); }
    const n = idx ? idx.count : P.count, get = (i) => (idx ? idx.getX(i) : i);
    const list = isWheel ? [] : tris;
    for (let t = 0; t < n; t += 3) {
      const a = get(t), b = get(t + 1), c = get(t + 2), pp = [], nn = [];
      for (const i of [a, b, c]) {
        v3.fromBufferAttribute(P, i).applyMatrix4(M); pp.push(v3.x, v3.y, v3.z);
        v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nn.push(v3.x, v3.y, v3.z);
      }
      let hex = matHex;
      if (pal && UV) hex = pal((UV.getX(a) + UV.getX(b) + UV.getX(c)) / 3, (UV.getY(a) + UV.getY(b) + UV.getY(c)) / 3);
      list.push({ P: pp, N: nn, hex, mat: mat ? mat.name || '' : '' });
    }
    if (isWheel) { const c = new THREE.Vector3().setFromMatrixPosition(M); wheelMeshes.push({ name, c, tris: list }); }
  });
  // orientation : Kenney regarde vers +Z ; Quaternius : on la déduit des phares
  let flip = !quat;
  if (quat) { let z = 0, k = 0; for (const t of tris) if (/headlight|whitelight/i.test(t.mat)) { z += (t.P[2] + t.P[5] + t.P[8]) / 3; k++; } flip = k ? z / k > 0 : false; }
  const X = (x) => (flip ? -x : x) * s, Z = (z) => (flip ? -z : z) * s;
  const conv = (t, cx = 0, cy = 0, cz = 0) => {
    const P = [], N = [];
    for (let i = 0; i < 9; i += 3) { P.push(X(t.P[i]) - cx, t.P[i + 1] * s - cy, Z(t.P[i + 2]) - cz); N.push(flip ? -t.N[i] : t.N[i], t.N[i + 1], flip ? -t.N[i + 2] : t.N[i + 2]); }
    return { P, N, hex: t.hex, mat: t.mat };
  };
  let T = tris.map((t) => conv(t));
  let minY = 9; for (const t of T) for (let i = 1; i < 9; i += 3) minY = Math.min(minY, t.P[i]);
  const lift = quat && minY < 0 ? -minY : 0; if (lift) for (const t of T) for (let i = 1; i < 9; i += 3) t.P[i] += lift;
  const bb = { x: 0, y: 0, zmin: 9, zmax: -9 };
  for (const t of T) for (let i = 0; i < 9; i += 3) { bb.x = Math.max(bb.x, Math.abs(t.P[i])); bb.y = Math.max(bb.y, t.P[i + 1]); bb.zmin = Math.min(bb.zmin, t.P[i + 2]); bb.zmax = Math.max(bb.zmax, t.P[i + 2]); }
  const L = bb.zmax - bb.zmin, H = bb.y;
  const cen = (t) => [(t.P[0] + t.P[3] + t.P[6]) / 3, (t.P[1] + t.P[4] + t.P[7]) / 3, (t.P[2] + t.P[5] + t.P[8]) / 3];
  const area = (t) => { const a = t.P, ux = a[3] - a[0], uy = a[4] - a[1], uz = a[5] - a[2], vx = a[6] - a[0], vy = a[7] - a[1], vz = a[8] - a[2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };

  // ---- classes ----
  const cls = new Array(T.length).fill('fixed');
  let paintHue = null;
  if (!quat) {
    const bins = new Array(12).fill(0), total = T.reduce((a, t) => a + area(t), 0), hs = [];
    T.forEach((t, i) => {
      const c = hsl(t.hex);
      if (c.h >= 185 && c.h <= 232 && c.l > 0.8) { cls[i] = 'glass'; return; }
      if (c.s > 0.35 && c.l > 0.25 && c.l < 0.9) { const a = area(t); bins[Math.floor(c.h / 30) % 12] += a; hs.push([c.h, a]); }
    });
    if (repaint) {
      let best = -1, bv = 0; for (let b = 0; b < 12; b++) { const v = bins[(b + 11) % 12] + bins[b] + bins[(b + 1) % 12]; if (v > bv) { bv = v; best = b; } }
      if (best >= 0 && bv > 0.06 * total) {
        let sx = 0, sy = 0; for (const [h, a] of hs) if (hueDist(h, best * 30 + 15) <= 45) { sx += Math.cos(h * Math.PI / 180) * a; sy += Math.sin(h * Math.PI / 180) * a; }
        paintHue = (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360;
        T.forEach((t, i) => { const c = hsl(t.hex); if (cls[i] === 'fixed' && c.s > 0.3 && c.l > 0.25 && c.l < 0.92 && hueDist(c.h, paintHue) <= 24) cls[i] = 'paint'; });
      }
    }
  } else {
    T.forEach((t, i) => {
      const m = t.mat.toLowerCase(), c = cen(t);
      if (/window/.test(m)) cls[i] = 'glass';
      else if (/headlight|whitelight/.test(m)) cls[i] = c[2] < (bb.zmin + bb.zmax) / 2 ? 'head' : 'rev';
      else if (/taillight|redlight/.test(m)) cls[i] = 'tail';
      else if (/bluelight/.test(m)) cls[i] = 'siren_b';
      else if (/black|grey|gray|dark(?!orange)|tire|wheel|chrome|metal/.test(m)) cls[i] = 'fixed';
      else cls[i] = repaint ? 'paint' : 'fixed';
    });
  }
  // feux Kenney : jaune à l'avant, rouge vif à l'arrière (hors famille de la peinture)
  if (!quat) T.forEach((t, i) => {
    if (cls[i] !== 'fixed') return;
    const c = hsl(t.hex), z = cen(t)[2], y = cen(t)[1];
    if (y > 0.8 * H) return;
    if (z < bb.zmin + 0.3 * s && c.h >= 38 && c.h <= 65 && c.s > 0.75 && c.l > 0.5) cls[i] = 'head';
    else if (z > bb.zmax - 0.3 * s && (c.h <= 8 || c.h >= 350) && c.s > 0.5 && c.l > 0.35 && c.l < 0.68 && (paintHue === null || hueDist(paintHue, 0) > 16)) cls[i] = 'tail';
  });

  // ---- pièces ----
  const parts = [], groups = new Map();
  T.forEach((t, i) => {
    const c = cls[i], lamp = c === 'head' || c === 'tail' || c === 'rev' || c === 'siren_a' || c === 'siren_b';
    if (lamp) return;                                                       // les feux sont refaits en boîtes plus bas
    const layer = c === 'paint' ? 'paint' : 'fixed', tag = c === 'glass' ? 'glass' : '', hex = c === 'paint' ? 0xffffff : t.hex, key = layer + '|' + tag + '|' + hex;
    let g = groups.get(key); if (!g) groups.set(key, (g = { pos: [], nor: [], hex, tag, layer }));
    g.pos.push(...t.P); g.nor.push(...t.N);
  });
  for (const g of groups.values()) parts.push({ pos: Float32Array.from(g.pos), nor: Float32Array.from(g.nor), hex: g.hex, tag: g.tag, layer: g.layer });

  // ---- feux : les vrais triangles de feux du modèle (couleurs recalculées à l'exécution) ; boîtes émissives seulement s'il en manque ----
  const idxOf = (c) => T.map((_, i) => i).filter((i) => cls[i] === c);
  const W2 = bb.x, lw = 0.3 * s, lh = 0.1 * s;
  const lampGeom = (tag) => {
    const ids = idxOf(tag), pos = [], nor = [], sides = { l: false, r: false }; let sx = 0, sy = 0, n = 0;
    for (const i of ids) { const t = T[i], c = cen(t); pos.push(...t.P); nor.push(...t.N); sides[c[0] < 0 ? 'l' : 'r'] = true; sx += Math.abs(c[0]); sy += c[1]; n++; }
    if (n) parts.push({ pos: Float32Array.from(pos), nor: Float32Array.from(nor), hex: tag === 'tail' ? 0xc41c1c : tag === 'head' ? 0xfff1c9 : T[ids[0]].hex, tag, layer: 'lamp' });
    return { sides, x: n ? sx / n : 0.3 * W2, y: n ? sy / n : 0.5 * H, n };
  };
  const hd = lampGeom('head'), tl = lampGeom('tail');
  const fillBoxes = (tag, info, zEdge, inward, hex) => {
    for (const [side, sg] of [['l', -1], ['r', 1]]) if (!info.sides[side]) parts.push(boxPart(THREE, [sg * (info.n ? info.x : 0.3 * W2), info.n ? info.y : 0.5 * H, zEdge + inward * 0.01], [lw, lh, 0.06], hex, tag, 'lamp'));
  };
  fillBoxes('head', hd, bb.zmin - 0.015, 1, 0xfff1c9);
  fillBoxes('tail', tl, bb.zmax + 0.015, -1, 0xc41c1c);
  const lampInfo = { lx: tl.n ? tl.x : hd.n ? hd.x : 0.3 * W2, ly: tl.n ? tl.y : hd.n ? hd.y : 0.5 * H };
  if (quat) lampGeom('rev'); else for (const sg of [-1, 1]) parts.push(boxPart(THREE, [sg * lampInfo.lx * 0.62, Math.max(0.2 * H, lampInfo.ly - 0.22 * s), bb.zmax + 0.012], [lw * 0.5, lh * 0.7, 0.05], 0x35302c, 'rev', 'lamp'));
  if (quat) { lampGeom('siren_b'); lampGeom('siren_a'); }
  if (quat && !idxOf('rev').length) for (const sg of [-1, 1]) parts.push(boxPart(THREE, [sg * lampInfo.lx * 0.62, Math.max(0.2 * H, lampInfo.ly - 0.2 * s), bb.zmax + 0.012], [lw * 0.5, lh * 0.7, 0.05], 0x35302c, 'rev', 'lamp'));
  const rv = lampInfo;

  // ---- roues (Kenney) : géométrie propre à chaque roue, centrée sur son axe ----
  const wheels = [];
  for (const w of wheelMeshes) {
    const cx = X(w.c.x), cy = w.c.y * s + lift, cz = Z(w.c.z), wt = w.tris.map((t) => conv(t, cx, cy - lift, cz)), g = new Map();
    for (const t of wt) { let e = g.get(t.hex); if (!e) g.set(t.hex, (e = { pos: [], nor: [] })); e.pos.push(...t.P); e.nor.push(...t.N); }
    const wp = [...g.entries()].map(([hex, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex, tag: '', layer: 'fixed' }));
    let ymax = -9; for (const t of wt) for (let i = 1; i < 9; i += 3) ymax = Math.max(ymax, t.P[i]);
    wheels.push({ x: cx, y: cy, z: cz, front: /front/.test(w.name), r: ymax, parts: wp });
  }
  for (const w of wheels) for (const t of [w]) { /* rayon = demi-hauteur mesurée */ }

  // ---- mesures, intérieur, ancrages ----
  for (const w of wheels) bb.x = Math.max(bb.x, Math.abs(w.x) + 0.15 * s);
  const fw = wheels.filter((w) => w.front), rw = wheels.filter((w) => !w.front), mean = (a, k) => a.reduce((q, w) => q + w[k], 0) / Math.max(1, a.length);
  const dims = { length: L, width: bb.x * 2, height: H, zFront: bb.zmin, zBack: bb.zmax, wheelBase: wheels.length >= 4 ? Math.abs(mean(rw, 'z') - mean(fw, 'z')) : 0.62 * L, track: wheels.length ? mean(wheels.map((w) => ({ a: Math.abs(w.x) })), 'a') : 0.42 * bb.x * 2 };
  const glassIdx = idxOf('glass'); let gy0 = 9, gy1 = -9, gz0 = 9, gz1 = -9, gx = 0;
  for (const i of glassIdx) for (let k = 0; k < 9; k += 3) { const P = T[i].P; gy0 = Math.min(gy0, P[k + 1]); gy1 = Math.max(gy1, P[k + 1]); gz0 = Math.min(gz0, P[k + 2]); gz1 = Math.max(gz1, P[k + 2]); gx = Math.max(gx, Math.abs(P[k])); }
  const hasGlass = glassIdx.length > 0;
  let rz0 = 9, rz1 = -9; if (hasGlass) for (const i of glassIdx) for (let k = 0; k < 9; k += 3) { const P = T[i].P; if (P[k + 1] > gy1 - 0.06 * s) { rz0 = Math.min(rz0, P[k + 2]); rz1 = Math.max(rz1, P[k + 2]); } }
  const interior = hasGlass
    ? { hasCabin: true, cabW: gx * 2, zmin: gz0, zmax: gz1, top: gy1, belt: gy0, roofZ0: rz0, roofZ1: rz1, eye: null }
    : { hasCabin: false, cabW: bb.x * 1.6, eye: [-bb.x * 0.2, H * 0.7, bb.zmin + L * 0.3] };
  if (hasGlass) interior.eye = [-gx * 0.4, Math.min(gy0 + 0.3 * s, gy1 - 0.45 * s + 0.12), Math.min(Math.max(rz0 + 0.55 * s, gz0 + 0.9 * s), gz1 - 0.45 * s)];
  // capot : dessus de la partie avant ; ancrage des flammes
  let hy = 0, hz = 0, hn = 0;
  for (const t of T) { const c = cen(t); if (c[2] < bb.zmin + 0.38 * L && c[2] < (hasGlass ? gz0 : bb.zmin + 0.3 * L) && Math.abs(c[0]) < 0.4 * bb.x && t.N[1] > 0.5) { hy = Math.max(hy, c[1]); hz += c[2]; hn++; } }
  const hoodZ = hn ? hz / hn : bb.zmin + 0.25 * L, hoodY = hn ? hy : 0.6 * H;
  const midZ = hasGlass ? (gz0 + gz1) / 2 : (bb.zmin + bb.zmax) / 2, beltY = hasGlass ? gy0 : 0.5 * H;
  const anchors = { hood: [0, hoodY + 0.05, hoodZ], door_l: [-bb.x, beltY - 0.15 * s, midZ], door_r: [bb.x, beltY - 0.15 * s, midZ], bumper_f: [0, 0.25 * H, bb.zmin], bumper_r: [0, 0.25 * H, bb.zmax], mirror_l: [-bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ], mirror_r: [bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ] };
  const glassHex = glassIdx.length ? T[glassIdx[0]].hex : 0x0f1b28;
  return { id: entry.id, parts, wheels, dims, interior, lamps: { lx: rv.lx, ly: rv.ly, hz: bb.zmin - 0.02, tz: bb.zmax + 0.02 }, anchors, hoodAnchor: anchors.hood, hoodExtent: [Math.max(0.6, 0.55 * bb.x * 2), Math.max(0.6, hasGlass ? gz0 - bb.zmin - 0.3 : 0.25 * L)], glassHex, paintable: parts.some((p) => p.layer === 'paint'), scale: s };
}

/** Débris Kenney : pièces centrées sur leur origine, repère du jeu ; les couleurs vives (teinte de carrosserie) sont marquées `paint`. */
export function bakeDebris(THREE, scene, scale = SCALE.kenney) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), v3 = new THREE.Vector3(), nm = new THREE.Matrix3();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, idx = g.index, M = o.matrixWorld, mat = o.material, pal = mat && mat.map ? paletteOf(mat.map) : null;
    nm.getNormalMatrix(M); const n = idx ? idx.count : P.count, get = (i) => (idx ? idx.getX(i) : i);
    for (let t = 0; t < n; t += 3) {
      const ids = [get(t), get(t + 1), get(t + 2)], pp = [], nn = [];
      for (const i of ids) { v3.fromBufferAttribute(P, i).applyMatrix4(M); pp.push(-v3.x * scale, v3.y * scale, -v3.z * scale); v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nn.push(-v3.x, v3.y, -v3.z); }
      const hex = pal && UV ? pal((UV.getX(ids[0]) + UV.getX(ids[1]) + UV.getX(ids[2])) / 3, (UV.getY(ids[0]) + UV.getY(ids[1]) + UV.getY(ids[2])) / 3) : 0xaaaaaa;
      const c = hsl(hex), paint = c.s > 0.35 && c.l > 0.25 && c.l < 0.92, key = hex + '|' + paint;
      let e = groups.get(key); if (!e) groups.set(key, (e = { pos: [], nor: [], hex, paint })); e.pos.push(...pp); e.nor.push(...nn);
    }
  });
  let cx = 0, cy = 0, cz = 0, k = 0;
  for (const e of groups.values()) for (let i = 0; i < e.pos.length; i += 3) { cx += e.pos[i]; cy += e.pos[i + 1]; cz += e.pos[i + 2]; k++; }
  cx /= k; cy /= k; cz /= k;                                   // pièce recentrée sur son milieu
  return [...groups.values()].map((e) => { for (let i = 0; i < e.pos.length; i += 3) { e.pos[i] -= cx; e.pos[i + 1] -= cy; e.pos[i + 2] -= cz; } return { pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex: e.hex, paint: e.paint }; });
}

// ---------- gabarit ----------
/** Gabarit d'un modèle d'après sa cuisson (null si le .glb n'est pas chargé). Même forme que les gabarits en code. */
export function glbTemplateFor(THREE, id, spec, detailLen, budget) {
  const b = mapOf(bakedStore, THREE).get(id); if (!b) return null;
  const parts = b.parts.map((p) => ({ ...p }));
  if (!parts.some((p) => p.layer === 'paint')) parts.push({ pos: new Float32Array(9), nor: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]), hex: 0xffffff, tag: '', layer: 'paint' });   // livrée fixe : couche de peinture vide mais valide
  const layers = refineAssemble(THREE, parts, detailLen, budget, false);
  const wheelGeos = b.wheels.map((w) => {
    const a = assemble(w.parts, THREE), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere(); g.userData.shared = true; return g;
  });
  const d = b.dims, ip = { ...b.interior };
  return {
    spec: { ...spec, w: d.width, wheelR: b.wheels.length ? b.wheels[0].r : spec.wheelR }, style: 'lowpoly', layers, glb: true, source: 'glb', paintable: b.paintable, glassHex: b.glassHex, anchors: b.anchors, scale: b.scale,
    wheels: b.wheels.map((w) => [w.x, w.z, w.front, w.r]), wheelY: b.wheels.map((w) => w.y), wheelGeos, rearMarks: b.wheels.length ? [] : [[-d.track, d.zBack - 0.5 * d.wheelBase * 0.3], [d.track, d.zBack - 0.5 * d.wheelBase * 0.3]],
    dims: { ...d }, interior: ip, lamps: b.lamps, hoodExtent: b.hoodExtent, hoodAnchor: b.hoodAnchor,
    triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0),
  };
}

// ---------- chargement ----------
function manifest() {
  const m = {};
  for (const e of Object.values(GLB_ENTRIES)) m[e.src] = { type: 'gltf', url: BASE(e.src) };
  for (const d of DEBRIS_IDS) m['vehicles/' + d] = { type: 'gltf', url: BASE('vehicles/' + d) };
  return m;
}
/**
 * Charge (une seule fois) les modèles Kenney / Quaternius demandés et les convertit. À appeler au chargement du jeu :
 *   await preloadVehicles(ctx, ['sedan', 'taxi', 'police_patrol'], (p) => …);   // ou 'all'
 * Un modèle absent ou en échec n'est PAS bloquant : createVehicle garde le modèle en code. Renvoie { loaded: [...], failed: [{ id, reason }] }.
 */
export async function preloadVehicles(ctx, models = 'all', onProgress) {
  const THREE = ctx.THREE, ids = (models === 'all' ? Object.keys(GLB_ENTRIES) : models).filter((id) => GLB_ENTRIES[id]);
  if (!ctx.loader || !ctx.loader.register || !ctx.loader.load) return { loaded: ids.filter((id) => hasGlb(THREE, id)), failed: ids.filter((id) => !hasGlb(THREE, id)).map((id) => ({ id, reason: 'pas de chargeur (ctx.loader)' })) };
  if (!registered.has(ctx.loader)) { ctx.loader.register(manifest(), import.meta.url); registered.add(ctx.loader); }
  const keys = [...new Set(ids.map((id) => GLB_ENTRIES[id].src))], failed = [];
  if (ids.length) keys.push(...DEBRIS_IDS.map((d) => 'vehicles/' + d));
  let loadErr = null;
  try { await ctx.loader.load(keys, onProgress); } catch (e) { loadErr = e.message; }
  const loaded = [];
  for (const id of ids) {
    if (hasGlb(THREE, id)) { loaded.push(id); continue; }
    const v = ctx.loader.get(GLB_ENTRIES[id].src);
    if (!v) { failed.push({ id, reason: loadErr || 'modèle non chargé' }); continue; }
    try { storeBaked(THREE, id, v.scene); loaded.push(id); } catch (e) { failed.push({ id, reason: e.message }); }
  }
  for (const d of DEBRIS_IDS) { const v = ctx.loader.get('vehicles/' + d); if (v && !bakedDebris(THREE).has(d)) try { bakedDebris(THREE).set(d, bakeDebris(THREE, v.scene)); } catch (e) { /* débris facultatif */ } }
  return { loaded, failed };
}
/** Cuit une scène déjà chargée (utilisé par preloadVehicles ; sert aussi aux essais hors navigateur). */
export function storeBaked(THREE, id, scene) { const baked = bakeScene(THREE, scene, { ...GLB_ENTRIES[id], id }); mapOf(bakedStore, THREE).set(id, baked); return baked; }
export function storeDebris(THREE, name, scene) { bakedDebris(THREE).set(name, bakeDebris(THREE, scene)); }

const pending = new WeakMap();
/**
 * Demande en arrière-plan le chargement d'un modèle .glb (appelé par createVehicle quand un véhicule lowpoly est créé avant que son .glb soit prêt :
 * ce véhicule garde alors le modèle en code, les suivants auront le modèle Kenney/Quaternius). Émet 'vehicles:glb' { loaded, failed } à l'arrivée.
 */
export function requestGlb(ctx, id) {
  if (!ctx.loader || !ctx.loader.register || !GLB_ENTRIES[id]) return;
  let set = pending.get(ctx.loader); if (!set) pending.set(ctx.loader, (set = new Set()));
  if (set.has(id) || hasGlb(ctx.THREE, id)) return;
  set.add(id);
  preloadVehicles(ctx, [id]).then((r) => { if (ctx.events && r.loaded.length) ctx.events.emit('vehicles:glb', r); }, () => {});
}
