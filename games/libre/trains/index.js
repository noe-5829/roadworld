// Train de Libre : DÉCOR seulement. Une ligne à côté de chaque grande route (à 18 m), un train (modèles du Train Pack) qui traverse chaque tronçon libre, toujours dans le même sens.
// Pas de gare, on ne peut pas monter. Il a une vraie collision pour les voitures. Voie construite en code ; trains = modèles GLB du Train Pack (aucun son).
// L'horaire ne dépend que de l'horloge du jeu : le train est toujours au même endroit pour tout le monde, sans état à sauvegarder.
import { roadX, isHwy, flatLand, settlementNear, lin } from '../../../common/world/index.js';

const OFF = 18, SEG = 700, V = 26, MARGIN = 150, HALF_W = 1.5;
const sideCache = new Map();
// Poids : un train fait 40 000 à 45 000 triangles, dessinés jusqu'à 4 fois (vue, reflet, deux ombres), soit 90 000 à 120 000 à côté d'un village.
// Trois niveaux de détail par voiture (sommets regroupés sur une grille, faits une fois par modèle), ombre portée par une simple boîte, reflet de près seulement.
const GRIDS = [0.04, 0.12, 0.3], LOD_AT = [20, 70], MIRROR_D = 70;           // grille (m) et distances (m) à partir desquelles on passe au niveau suivant
const lowCache = new WeakMap();
function clustered(THREE, geo, cell) {
  let byCell = lowCache.get(geo); if (!byCell) lowCache.set(geo, byCell = new Map());
  if (byCell.has(cell)) return byCell.get(cell);
  const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
  const ids = new Map(), of = new Int32Array(p.count), sum = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = Math.round(x / cell) + ',' + Math.round(y / cell) + ',' + Math.round(z / cell);
    let k = ids.get(key); if (k === undefined) { k = sum.length; ids.set(key, k); sum.push([0, 0, 0, 0]); }
    of[i] = k; const c = sum[k]; c[0] += x; c[1] += y; c[2] += z; c[3]++;
  }
  const pos = [], seen = new Set();
  for (let t = 0; t + 2 < n; t += 3) {
    const a = of[idx ? idx.getX(t) : t], b = of[idx ? idx.getX(t + 1) : t + 1], c = of[idx ? idx.getX(t + 2) : t + 2];
    if (a === b || b === c || a === c) continue;                               // face écrasée
    const key = a < b ? (a < c ? a + ',' + b + ',' + c : c + ',' + a + ',' + b) : (b < c ? b + ',' + c + ',' + a : c + ',' + a + ',' + b);   // même face, même sens : une seule fois
    if (seen.has(key)) continue;
    seen.add(key);
    for (const k of [a, b, c]) { const v = sum[k]; pos.push(v[0] / v[3], v[1] / v[3], v[2] / v[3]); }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.computeVertexNormals();
  byCell.set(cell, out); return out;
}
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export function createTrains(ctx, world) {
  const THREE = ctx.THREE;
  const group = new THREE.Group(), railMat = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const track = new THREE.Mesh(new THREE.BufferGeometry(), railMat);
  track.frustumCulled = false; track.receiveShadow = true; group.add(track); ctx.scene.add(group);
  const state = { idx: null, k: null, trains: new Map(), win: { idx: null, k: null } };

  const trackSide = (idx) => {                                                  // côté de la route où la voie a le plus de terrain praticable (fixe pour toute la ligne)
    if (sideCache.has(idx)) return sideCache.get(idx);
    let best = -1, side = 1;
    for (const sd of [1, -1]) { let n = 0; for (let z = -6000; z < 6000; z += 40) if (flatLand(roadX(idx, z), z) >= 0.95 && flatLand(roadX(idx, z) + OFF * sd, z) > 0.3) n++; if (n > best) { best = n; side = sd; } }
    sideCache.set(idx, side); return side;
  };
  const trackX = (idx, z) => roadX(idx, z) + OFF * trackSide(idx);
  const segOk = (idx, k) => { for (let z = k * SEG + MARGIN - 40; z <= (k + 1) * SEG - MARGIN + 40; z += 30) if (flatLand(roadX(idx, z), z) < 0.95 || settlementNear(trackX(idx, z), z) || settlementNear(roadX(idx, z), z)) return false; return true; };
  const nearestHwy = (x) => { let best = 0, bd = 1e9; for (let i = Math.floor(x / 700) - 2; i <= Math.ceil(x / 700) + 2; i++) if (isHwy(i)) { const d = Math.abs(roadX(i, 0) - x); if (d < bd) { bd = d; best = i; } } return best; };

  // ----- horaire : le train traverse le tronçon dans UN SEUL sens (fixe pour ce tronçon), puis disparaît hors de vue un moment et repart du même bout -----
  const WAIT = 25, TL = (len) => (SEG - 2 * MARGIN + len) / V;
  function schedule(idx, k, now, len) {
    const run = TL(len), cyc = run + WAIT, c = (now + hash(idx, k) * cyc) % cyc, zA = k * SEG + MARGIN, span = SEG - 2 * MARGIN;
    const dir = hash(k, idx + 7) < 0.5 ? 1 : -1, visible = c < run, s = -len / 2 + (visible ? V * c : 0);     // le train entre entièrement hors de la voie (sous terre) et en ressort de l'autre côté
    return { z: dir > 0 ? zA + s : zA + span - s, dir, visible };
  }

  // ----- rails, traverses, quais : reconstruits quand on change de segment -----
  function rebuild(idx, kc) {
    const pos = [], col = [], nor = [], side = trackSide(idx);
    const g0 = lin(0x8a8378), s0 = lin(0x4a3a2c), r0 = lin(0xb9bcc2);
    const quad = (a, b, c, d, cl) => { for (const p of [a, c, b, a, d, c]) { pos.push(p[0], p[1], p[2]); nor.push(0, 1, 0); col.push(cl[0], cl[1], cl[2]); } };
    const quadN = (a, b, c, d, cl, n) => { for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(cl[0], cl[1], cl[2]); } };
    const bx = (x0, x1, y0, y1, z0, z1, cl) => {                               // boîte alignée
      quadN([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], cl, [0, 1, 0]);
      quadN([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], cl, [0, 0, 1]); quadN([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], cl, [0, 0, -1]);
      quadN([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], cl, [1, 0, 0]); quadN([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], cl, [-1, 0, 0]);
    };
    for (let k = kc - 1; k <= kc + 1; k++) {
      if (!segOk(idx, k)) continue;
      const z1 = k * SEG + MARGIN - 32, z2 = (k + 1) * SEG - MARGIN + 32;
      for (let z = z1; z < z2; z += 8) {
        const xa = trackX(idx, z), xb = trackX(idx, z + 8), ya = world.terrainAt(xa, z) + 0.45, yb = world.terrainAt(xb, z + 8) + 0.45;
        quad([xa - 2.1, ya, z], [xa + 2.1, ya, z], [xb + 2.1, yb, z + 8], [xb - 2.1, yb, z + 8], g0);
        for (const sd of [-0.72, 0.72]) quad([xa + sd - 0.09, ya + 0.1, z], [xa + sd + 0.09, ya + 0.1, z], [xb + sd + 0.09, yb + 0.1, z + 8], [xb + sd - 0.09, yb + 0.1, z + 8], r0);
        for (let q = 0; q < 8; q += 2) { const t = q / 8, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + 0.06, zz = z + q; quad([x - 1.4, y, zz], [x + 1.4, y, zz], [x + 1.4, y, zz + 0.45], [x - 1.4, y, zz + 0.45], s0); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    track.geometry.dispose(); track.geometry = geo;
    state.win.idx = idx; state.win.k = kc;
  }

  // ----- un train : modèles du Train Pack (Quaternius, CC0), composition fixe par tronçon -----
  // Fichiers utilisés (pour le tri hors connexion) : assets/bibliotheque/train/Locomotive_Front.glb assets/bibliotheque/train/Locomotive_CoalTender.glb assets/bibliotheque/train/Locomotive_PassengerWagon.glb assets/bibliotheque/train/Locomotive_Wagon.glb assets/bibliotheque/train/CargoTrain_Front.glb assets/bibliotheque/train/CargoTrain_Wagon.glb assets/bibliotheque/train/CargoTrain_WagonEmpty.glb assets/bibliotheque/train/CargoTrain_WagonOpenContainer.glb assets/bibliotheque/train/CargoTrain_Container.glb assets/bibliotheque/train/CargoTrain_CoalContainer.glb assets/bibliotheque/train/HighSpeed_Front.glb assets/bibliotheque/train/HighSpeed_Wagon.glb
  const DIR = '../../../assets/bibliotheque/train/';
  const PARTS = ['Locomotive_Front', 'Locomotive_CoalTender', 'Locomotive_PassengerWagon', 'Locomotive_Wagon', 'CargoTrain_Front', 'CargoTrain_Wagon', 'CargoTrain_WagonEmpty', 'CargoTrain_WagonOpenContainer', 'CargoTrain_Container', 'CargoTrain_CoalContainer', 'HighSpeed_Front', 'HighSpeed_Wagon'];
  const manifest = {}; for (const n of PARTS) manifest['train/' + n] = { type: 'gltf', url: new URL(DIR + n + '.glb', import.meta.url).href };
  ctx.loader.register(manifest, import.meta.url);
  let ready = false; setTimeout(() => ctx.loader.load(PARTS.map(n => 'train/' + n)).then(() => { ready = true; }, (e) => console.warn('[trains]', e.message || e)), 6000);   // 6 s après le départ : les 5 Mo de trains ne gênent pas le chargement
  const sizes = {};
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), boxGeo = new THREE.BoxGeometry(1, 1, 1);     // porte l'ombre, ne se voit pas
  const part = (n) => {                                                          // une voiture centrée sur son milieu, tournée pour que l'avant regarde +Z
    const src = ctx.loader.get('train/' + n).scene, m = src.clone(true), box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -box.min.y, -c.z);
    const w = new THREE.Group(); w.add(m); m.rotation.y = 0; const holder = new THREE.Group(); holder.add(w); w.rotation.y = FRONT_ROT;
    const meshes = [], found = []; holder.updateMatrixWorld(true);
    m.traverse(o => { if (o.isMesh) found.push(o); });
    for (const o of found) {
      const scale = new THREE.Vector3().setFromMatrixScale(o.matrixWorld).x || 1;
      meshes.push({ o, lods: GRIDS.map((g) => clustered(THREE, o.geometry, g / scale)) }); o.geometry = meshes[meshes.length - 1].lods[0]; o.castShadow = false;
    }
    sizes[n] = sizes[n] || (box.max.x - box.min.x);
    const size = box.getSize(new THREE.Vector3()), shade = new THREE.Mesh(boxGeo, ghost);                       // après la rotation : longueur le long de z
    shade.name = 'train-ombre'; shade.scale.set(size.z * 0.9, size.y * 0.8, size.x * 0.96); shade.position.y = size.y * 0.45; shade.castShadow = true; holder.add(shade);
    return { g: holder, len: sizes[n], meshes };
  };
  const FRONT_ROT = Math.PI / 2;                                                // l'avant des modèles regarde vers -X ; on le tourne vers +Z
  const composition = (idx, k) => {                                              // locomotive à vapeur, fret ou TGV : toujours le même pour un tronçon
    const r = hash(idx * 3 + 1, k * 5 + 2);
    if (r < 0.4) return ['Locomotive_Front', 'Locomotive_CoalTender', 'Locomotive_PassengerWagon', 'Locomotive_Wagon', 'Locomotive_PassengerWagon', 'Locomotive_Wagon'];
    if (r < 0.75) { const w = ['CargoTrain_Wagon', 'CargoTrain_WagonEmpty', 'CargoTrain_WagonOpenContainer', 'CargoTrain_Container', 'CargoTrain_CoalContainer']; const l = ['CargoTrain_Front']; for (let i = 0; i < 6; i++) l.push(w[Math.floor(hash(idx + i * 11, k + i * 7) * w.length)]); return l; }
    return ['HighSpeed_Front', 'HighSpeed_Wagon', 'HighSpeed_Wagon', 'HighSpeed_Wagon', 'HighSpeed_Wagon'];
  };
  function makeTrain(idx, k) {
    const g = new THREE.Group(), wag = [], names = composition(idx, k), GAP2 = 0.5;
    const items = names.map(part); const total = items.reduce((a, b) => a + b.len, 0) + GAP2 * (items.length - 1);
    let off = 0;
    items.forEach((it) => { it.g.userData = { len: it.len, off: total / 2 - off - it.len / 2, meshes: it.meshes }; off += it.len + GAP2; g.add(it.g); wag.push(it.g); });    // off > 0 : devant le centre
    g.visible = false; ctx.scene.add(g); return { g, wag, boxes: [], st: null, total };
  }
  function place(tr, idx, k, now) {
    const st = schedule(idx, k, now, tr.total); tr.st = st; tr.boxes.length = 0; tr.g.visible = st.visible;
    if (!st.visible) return;
    const zA = k * SEG + MARGIN, span = SEG - 2 * MARGIN;
    let near = Infinity;
    for (const w of tr.wag) {
      const z = st.z + st.dir * w.userData.off, x = trackX(idx, z), z2 = z + 2 * st.dir, x2 = trackX(idx, z2);
      const dEnd = Math.min(z - zA, zA + span - z), u = Math.min(1, Math.max(0, dEnd / 30)), sink = 5 * (1 - u * u * (3 - 2 * u));     // aux deux bouts de la voie le train sort de terre (plus d'apparition en plein air)
      const y = world.terrainAt(x, z) + 0.5 - sink, y2 = world.terrainAt(x2, z2) + 0.5 - sink;     // le relief DESSINÉ (pas la formule) : ni rails flottants ni rails enterrés
      w.position.set(x, y, z); w.rotation.set(0, 0, 0); w.lookAt(x2, y2, z2); w.visible = sink < 4.9;
      const cam = ctx.camera.position, d = Math.max(0, Math.hypot(x - cam.x, z - cam.z) - w.userData.len / 2), lv = d > LOD_AT[1] ? 2 : d > LOD_AT[0] ? 1 : 0;
      for (const e of w.userData.meshes) e.o.geometry = e.lods[lv];
      near = Math.min(near, d);
      if (sink < 1.5) tr.boxes.push({ x, z, hl: w.userData.len / 2, y });                   // pas de collision tant qu'il est sous terre
    }
    tr.g.userData.noMirror = near > MIRROR_D;
  }

  const api = {
    /** Appelé à chaque pas. */
    update(dt, px, pz, now) {
      let idx = nearestHwy(px); const kc = Math.floor(pz / SEG);
      if (state.idx !== null && idx !== state.idx && Math.abs(roadX(state.idx, pz) - px) < Math.abs(roadX(idx, pz) - px) + 60) idx = state.idx;     // hystérésis : pas de va-et-vient de la voie entre deux autoroutes
      if (state.win.idx !== idx || state.win.k !== kc) rebuild(idx, kc);
      for (let k = kc - 1; k <= kc + 1; k++) {
        const key = idx + ':' + k;
        if (!segOk(idx, k)) continue;
        let tr = state.trains.get(key);
        if (!ready) continue;
        if (!tr) { tr = makeTrain(idx, k); tr.idx = idx; tr.k = k; state.trains.set(key, tr); }
        place(tr, idx, k, now);
      }
      for (const [key, tr] of state.trains) if (tr.idx !== idx || Math.abs(tr.k - kc) > 1) { ctx.scene.remove(tr.g); state.trains.delete(key); }
      state.idx = idx;
    },
    /** Collision pour les voitures : { nx, nz } (normale vers l'extérieur) ou false. */
    blocked(x, z, r) {
      for (const tr of state.trains.values()) {
        for (const b of tr.boxes) {
          const bx = trackX(tr.idx, b.z), dx = x - bx, dz = z - b.z, ex = HALF_W + r - Math.abs(dx), ez = b.hl + r - Math.abs(dz);
          if (ex > 0 && ez > 0) return ex < ez ? { nx: Math.sign(dx) || 1, nz: 0 } : { nx: 0, nz: Math.sign(dz) || 1 };
        }
      }
      return false;
    },
    dispose() { ctx.scene.remove(group); for (const tr of state.trains.values()) ctx.scene.remove(tr.g); state.trains.clear(); },
  };
  return api;
}
