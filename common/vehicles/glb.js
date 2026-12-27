// Modèles Kenney Car Kit 3.1 et Quaternius (assets/models/vehicles*, CC0) → gabarits de véhicules.
// Chaque .glb est chargé UNE fois (ctx.loader) puis « cuit » : on lit ses triangles, on remet le modèle dans notre repère (avant = −Z,
// échelle du jeu), on classe chaque triangle (peinture repeignable / vitres / feux / reste) d'après la couleur de la palette Kenney
// (ou le nom du matériau Quaternius) et on fabrique les mêmes trois couches que les modèles en code. Résultat : aucune texture ni
// matériau propre au modèle à l'exécution (un matériau par couleur de carrosserie, comme avant), déformation, dégâts, feux,
// vue intérieure et flammes identiques. Les roues Quaternius, soudées au corps dans le .glb, en sont séparées au chargement (pneu noir + jante grise)
// pour tourner et braquer comme celles des modèles en code.
// Tant qu'un modèle n'est pas chargé (ou s'il échoue), le modèle en code reste utilisé : le jeu n'est jamais bloqué.
import { boxPart, assemble, refineAssemble } from './geo.js';

import { manifest } from './manifest.js';
/** modèle du catalogue → fichier (Quaternius uniquement). repaint:false = livrée d'origine gardée (taxi, police). */
export const GLB_ENTRIES = {
  sedan: { src: 'vehicles-quaternius/NormalCar1', pack: 'quaternius' }, berline_b: { src: 'vehicles-quaternius/NormalCar2', pack: 'quaternius' },
  sport: { src: 'vehicles-quaternius/SportsCar', pack: 'quaternius' }, coupe: { src: 'vehicles-quaternius/SportsCar2', pack: 'quaternius' },
  suv: { src: 'vehicles-quaternius/SUV', pack: 'quaternius' }, taxi: { src: 'vehicles-quaternius/Taxi', pack: 'quaternius', repaint: false },
  police_patrol: { src: 'vehicles-quaternius/Cop', pack: 'quaternius', repaint: false },
  // Public Transport Pack (Quaternius, CC0). yaw : amène l'avant sur −Z ; size : échelle [largeur, hauteur, longueur] (hauteur = longueur : roues rondes) ;
  // tire : matériau des roues ; paint : seul matériau repeint.
  bus: { src: 'transports/Bus', pack: 'transports', yaw: -Math.PI / 2, size: [1.45, 1.8, 1.8], tire: /^material$/i, paint: /^top$/i, glassOut: 0.07 },
  // car scolaire : variante du bus (vehicle.js), livrée jaune fixe
  bus_scolaire: { src: 'transports/SchoolBus', pack: 'transports', yaw: -Math.PI / 2, size: [1.36, 1.45, 1.45], tire: /^wheel$/i, repaint: false, glassOut: 0.07 },
  ambulance: { src: 'transports/Ambulance', pack: 'transports', yaw: Math.PI, size: [0.78, 0.85, 0.85], tire: /^material$/i, repaint: false },
};
// Un modèle « transports » est tourné, mis à l'échelle et recentré dans un groupe à part (la scène chargée n'est pas modifiée).
function normalized(THREE, scene, entry) {
  const turned = new THREE.Group(), sized = new THREE.Group(), root = new THREE.Group();
  turned.add(scene.clone(true)); turned.rotation.y = entry.yaw; sized.add(turned); sized.scale.set(...entry.size); root.add(sized);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3());
  sized.position.set(-c.x, -box.min.y, -c.z);
  return root;
}
const SCALE = { kenney: 1.5, quaternius: 1.05, transports: 1 };

const bakedStore = new WeakMap(), registered = new WeakSet();
const mapOf = (store, THREE) => { let m = store.get(THREE); if (!m) store.set(THREE, (m = new Map())); return m; };
export const hasGlb = (THREE, id) => mapOf(bakedStore, THREE).has(id);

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
  const lib = entry.pack === 'transports', quat = lib || entry.pack === 'quaternius', s = entry.scale || SCALE[entry.pack], repaint = entry.repaint !== false;
  if (lib) scene = normalized(THREE, scene, entry);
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
  const cen = (t) => [(t.P[0] + t.P[3] + t.P[6]) / 3, (t.P[1] + t.P[4] + t.P[7]) / 3, (t.P[2] + t.P[5] + t.P[8]) / 3];
  let T = tris.map((t) => conv(t));
  let minY = 9; for (const t of T) for (let i = 1; i < 9; i += 3) minY = Math.min(minY, t.P[i]);
  const lift = quat && minY < 0 ? -minY : 0; if (lift) for (const t of T) for (let i = 1; i < 9; i += 3) t.P[i] += lift;
  // ---- Quaternius : les 4 roues sont des morceaux connexes de matériau « Black » (pneu) + « Grey » (jante) ; on les sépare du corps ----
  const quatWheels = [];
  if (quat) {
    const key = (x, y, z) => Math.round(x * 200) + ',' + Math.round(y * 200) + ',' + Math.round(z * 200), parent = new Map();
    const find = (a) => { let r = a; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(a) !== r) { const n = parent.get(a); parent.set(a, r); a = n; } return r; };
    const blk = [], tire = entry.tire || /^black$/i; T.forEach((t, i) => { if (tire.test(t.mat)) blk.push(i); });
    for (const i of blk) for (let k = 0; k < 9; k += 3) { const kk = key(T[i].P[k], T[i].P[k + 1], T[i].P[k + 2]); if (!parent.has(kk)) parent.set(kk, kk); }
    for (const i of blk) { const t = T[i], k0 = key(t.P[0], t.P[1], t.P[2]); for (const k of [3, 6]) { const a = find(k0), b = find(key(t.P[k], t.P[k + 1], t.P[k + 2])); if (a !== b) parent.set(b, a); } }
    const comps = new Map(); for (const i of blk) { const r = find(key(T[i].P[0], T[i].P[1], T[i].P[2])); let c = comps.get(r); if (!c) comps.set(r, (c = { ids: [], mn: [9, 9, 9], mx: [-9, -9, -9] })); c.ids.push(i); for (let k = 0; k < 9; k += 3) for (let a = 0; a < 3; a++) { c.mn[a] = Math.min(c.mn[a], T[i].P[k + a]); c.mx[a] = Math.max(c.mx[a], T[i].P[k + a]); } }
    const wh = [...comps.values()].filter((c) => { const dx = c.mx[0] - c.mn[0], dy = c.mx[1] - c.mn[1], dz = c.mx[2] - c.mn[2], cx = (c.mx[0] + c.mn[0]) / 2; return dy > 0.35 && dy < 0.9 && Math.abs(dz - dy) < 0.25 * dy && dx < 0.45 && c.mn[1] < 0.15 && Math.abs(cx) > 0.4; });
    if (wh.length === 4) {
      const drop = new Set(), zc = wh.reduce((a, c) => a + (c.mx[2] + c.mn[2]) / 2, 0) / 4;
      for (const c of wh) {
        const cx = (c.mx[0] + c.mn[0]) / 2, cy = (c.mx[1] + c.mn[1]) / 2, cz = (c.mx[2] + c.mn[2]) / 2, ids = [...c.ids];
        T.forEach((t, i) => { if (!lib && /^grey$/i.test(t.mat)) { const m = cen(t); if (m[0] > c.mn[0] - 0.05 && m[0] < c.mx[0] + 0.05 && m[1] > c.mn[1] - 0.02 && m[1] < c.mx[1] + 0.02 && m[2] > c.mn[2] - 0.02 && m[2] < c.mx[2] + 0.02) ids.push(i); } });
        const g = new Map();
        for (const i of ids) { drop.add(i); const t = T[i], P = [], N = t.N; for (let k = 0; k < 9; k += 3) P.push(t.P[k] - cx, t.P[k + 1] - cy, t.P[k + 2] - cz); let e = g.get(t.hex); if (!e) g.set(t.hex, (e = { pos: [], nor: [] })); e.pos.push(...P); e.nor.push(...N); }
        quatWheels.push({ x: cx, y: cy, z: cz, front: cz < zc, r: (c.mx[1] - c.mn[1]) / 2, parts: [...g.entries()].map(([hex, e]) => ({ pos: Float32Array.from(e.pos), nor: Float32Array.from(e.nor), hex, tag: '', layer: 'fixed' })) });
      }
      T = T.filter((_, i) => !drop.has(i));
    }
  }
  const bb = { x: 0, y: 0, zmin: 9, zmax: -9 };
  for (const t of T) for (let i = 0; i < 9; i += 3) { bb.x = Math.max(bb.x, Math.abs(t.P[i])); bb.y = Math.max(bb.y, t.P[i + 1]); bb.zmin = Math.min(bb.zmin, t.P[i + 2]); bb.zmax = Math.max(bb.zmax, t.P[i + 2]); }
  const L = bb.zmax - bb.zmin, H = bb.y;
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
  } else if (lib) {
    T.forEach((t, i) => {
      const m = t.mat.toLowerCase(), c = cen(t), rear = c[2] > (bb.zmin + bb.zmax) / 2;
      if (rear && c[1] > 0.93 * H && /^(red|windows)$/.test(m)) cls[i] = m === 'red' ? 'siren_a' : 'siren_b';     // gyrophares arrière de l'ambulance
      else if (/window/.test(m)) cls[i] = 'glass';
      else if (/^lights$/.test(m)) cls[i] = rear ? 'tail' : 'head';
      else if (repaint && entry.paint && entry.paint.test(t.mat)) cls[i] = 'paint';
    });
    // La conversion OBJ → .glb a découpé la tôle par-dessus les vitres latérales du bus (en retrait de 6 cm) : on les ressort devant.
    if (entry.glassOut) T.forEach((t, i) => { const c = cen(t); if (cls[i] === 'glass' && Math.abs(t.N[0]) > 0.7) for (let k = 0; k < 9; k += 3) t.P[k] += Math.sign(c[0]) * entry.glassOut; });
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
  for (const w of quatWheels) wheels.push(w);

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
  if (hasGlass) interior.eye = [-gx * 0.4, gy0 + 0.5 * (gy1 - gy0), Math.min(rz0 + 0.3 * s, gz1 - 0.45 * s)];   // yeux à mi-hauteur des vitres, près du bord du pavillon
  // capot : dessus de la partie avant ; ancrage des flammes
  let hy = 0, hz = 0, hn = 0;
  for (const t of T) { const c = cen(t); if (c[2] < bb.zmin + 0.38 * L && c[2] < (hasGlass ? gz0 : bb.zmin + 0.3 * L) && Math.abs(c[0]) < 0.4 * bb.x && t.N[1] > 0.5) { hy = Math.max(hy, c[1]); hz += c[2]; hn++; } }
  const hoodZ = hn ? hz / hn : bb.zmin + 0.25 * L, hoodY = hn ? hy : 0.6 * H;
  const midZ = hasGlass ? (gz0 + gz1) / 2 : (bb.zmin + bb.zmax) / 2, beltY = hasGlass ? gy0 : 0.5 * H;
  const anchors = { hood: [0, hoodY + 0.05, hoodZ], door_l: [-bb.x, beltY - 0.15 * s, midZ], door_r: [bb.x, beltY - 0.15 * s, midZ], bumper_f: [0, 0.25 * H, bb.zmin], bumper_r: [0, 0.25 * H, bb.zmax], mirror_l: [-bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ], mirror_r: [bb.x, beltY + 0.1 * s, hasGlass ? gz0 + 0.2 * s : midZ] };
  const glassHex = glassIdx.length ? T[glassIdx[0]].hex : 0x0f1b28;
  return { id: entry.id, lineFixed: lib, parts, wheels, dims, interior, lamps: { lx: rv.lx, ly: rv.ly, hz: bb.zmin - 0.02, tz: bb.zmax + 0.02 }, anchors, hoodAnchor: anchors.hood, hoodExtent: [Math.max(0.6, 0.55 * bb.x * 2), Math.max(0.6, hasGlass ? gz0 - bb.zmin - 0.3 : 0.25 * L)], glassHex, paintable: parts.some((p) => p.layer === 'paint'), scale: s };
}

// ---------- gabarit ----------
/** Gabarit d'un modèle d'après sa cuisson (null si le .glb n'est pas chargé). Même forme que les gabarits en code. */
export function glbTemplateFor(THREE, id, spec, detailLen, budget) {
  const b = mapOf(bakedStore, THREE).get(id); if (!b) return null;
  const parts = b.parts.map((p) => ({ ...p }));
  if (!parts.some((p) => p.layer === 'paint')) parts.push({ pos: new Float32Array(9), nor: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0]), hex: 0xffffff, tag: '', layer: 'paint' });   // livrée fixe : couche de peinture vide mais valide
  const layers = refineAssemble(THREE, parts, detailLen * (b.lineFixed ? 2.2 : 1), budget, false);   // bus, ambulance : mailles plus grosses, ils ne servent qu'au trafic
  const wheelGeos = b.wheels.map((w) => {
    const a = assemble(w.parts, THREE), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere(); g.userData.shared = true; return g;
  });
  const d = b.dims, ip = { ...b.interior };
  return {
    spec: { ...spec, w: d.width, wheelR: b.wheels.length ? b.wheels[0].r : spec.wheelR }, style: 'lowpoly', layers, glb: true, source: 'glb', lineFixed: b.lineFixed, paintable: b.paintable, glassHex: b.glassHex, anchors: b.anchors, scale: b.scale,
    wheels: b.wheels.map((w) => [w.x, w.z, w.front, w.r]), wheelY: b.wheels.map((w) => w.y), wheelGeos, rearMarks: b.wheels.length ? [] : [[-d.track, d.zBack - 0.5 * d.wheelBase * 0.3], [d.track, d.zBack - 0.5 * d.wheelBase * 0.3]],
    dims: { ...d }, interior: ip, lamps: b.lamps, hoodExtent: b.hoodExtent, hoodAnchor: b.hoodAnchor,
    triangles: Object.values(layers).reduce((a, l) => a + l.count / 3, 0),
  };
}

// ---------- version figée ----------
/**
 * Forme d'origine d'un modèle .glb, sans découpage ni dégâts, pour un trafic qui gère lui-même ses véhicules.
 * null tant que le .glb n'est pas chargé (le chargement est alors demandé). hex : couleur de la partie repeinte.
 * → { body, lamp (BufferGeometry à couleurs de sommets), wheels: [{ geo, x, y, z, r }], length }. Géométries à mettre en cache par (id, hex).
 */
export function staticVehicle(ctx, id, hex = 0xcccccc) {
  const THREE = ctx.THREE, b = mapOf(bakedStore, THREE).get(id);
  if (!b) { requestGlb(ctx, id); return null; }
  const make = (parts) => {
    const a = assemble(parts, THREE), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3));
    g.computeBoundingSphere(); g.userData.glass = a.regions.get('glass') || []; return g;
  };
  return {
    body: make(b.parts.filter((p) => p.layer !== 'lamp').map((p) => (p.layer === 'paint' ? { ...p, hex } : p))),
    lamp: make(b.parts.filter((p) => p.layer === 'lamp')),
    wheels: b.wheels.map((w) => ({ geo: make(w.parts), x: w.x, y: w.y, z: w.z, r: w.r })),
    length: b.dims.length,
  };
}

// ---------- chargement ----------
/**
 * Charge (une seule fois) les modèles Kenney / Quaternius demandés et les convertit. À appeler au chargement du jeu :
 *   await preloadVehicles(ctx, ['sedan', 'taxi', 'police_patrol'], (p) => …);   // ou 'all'
 * Un modèle absent ou en échec n'est PAS bloquant : createVehicle garde le modèle en code. Renvoie { loaded: [...], failed: [{ id, reason }] }.
 */
export async function preloadVehicles(ctx, models = 'all', onProgress) {
  const THREE = ctx.THREE, ids = (models === 'all' ? Object.keys(GLB_ENTRIES) : models).filter((id) => GLB_ENTRIES[id]);
  if (!ctx.loader || !ctx.loader.register || !ctx.loader.load) return { loaded: ids.filter((id) => hasGlb(THREE, id)), failed: ids.filter((id) => !hasGlb(THREE, id)).map((id) => ({ id, reason: 'pas de chargeur (ctx.loader)' })) };
  if (!registered.has(ctx.loader)) { ctx.loader.register(manifest, import.meta.url); registered.add(ctx.loader); }
  const keys = [...new Set(ids.map((id) => GLB_ENTRIES[id].src))], failed = [];
  let loadErr = null;
  try { await ctx.loader.load(keys, onProgress); } catch (e) { loadErr = e.message; }
  const loaded = [];
  for (const id of ids) {
    if (hasGlb(THREE, id)) { loaded.push(id); continue; }
    const v = ctx.loader.get(GLB_ENTRIES[id].src);
    if (!v) { failed.push({ id, reason: loadErr || 'modèle non chargé' }); continue; }
    try { storeBaked(THREE, id, v.scene); loaded.push(id); } catch (e) { failed.push({ id, reason: e.message }); }
  }
  return { loaded, failed };
}
/** Cuit une scène déjà chargée (utilisé par preloadVehicles ; sert aussi aux essais hors navigateur). */
export function storeBaked(THREE, id, scene) { const baked = bakeScene(THREE, scene, { ...GLB_ENTRIES[id], id }); mapOf(bakedStore, THREE).set(id, baked); return baked; }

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
