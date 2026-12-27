// Bord de mer : petits ports (ponton praticable en voiture, cabane, bateaux amarrés), plages aménagées (parasols, cabines,
// poste de secours, filet de volley) et voiliers au mouillage. Emplacements tirés de la carte seule (jamais de la cellule chargée en
// premier) ; pièces fixes cuites dans les cellules proches et lointaines, bateaux animés à part (createSeasideLife).
import { template, box, cyl, gable, lin, shade } from './builder.js';
import { heightAt } from './terrain.js';
import { SEA } from './shape.js';
import { nearestRoad, settlementNear } from './roads.js';
import { landmarksNear } from './landmarks.js';
import { hash2 } from './noise.js';

const G = 320;                                   // au plus un port ou une plage par carré
const DECK = SEA + 0.6;                          // dessus du ponton
const LONG = 30, WIDE = 3.6;                     // avancée dans l'eau et largeur du ponton
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

// ----- emplacements ------------------------------------------------------------------------------------------------
const squares = new Map();
const depth = (x, z) => SEA - heightAt(x, z);    // > 0 : sous l'eau
const free = (x, z, r) => nearestRoad(x, z).d > r + 9 && !settlementNear(x, z) && !settlementNear(x + r, z) && !settlementNear(x - r, z)
  && !landmarksNear(x, z, r + 26).length;

/** Sens (un des quatre) où la mer s'ouvre à partir de la rive (x, z), avec la distance du bord. */
function seaward(x, z, turn) {
  for (let k = 0; k < 4; k++) {
    const [dx, dz] = DIRS[(turn + k) % 4], at = (t, side = 0) => depth(x + dx * t + dz * side, z + dz * t - dx * side);
    if (!(at(14) > 0.5 && at(24) > 1 && at(36) > 1 && at(24, 9) > 0.6 && at(24, -9) > 0.6 && at(-6) < -0.2)) continue;
    let s = 0; while (s < 14 && at(s) < -0.1) s += 1;
    if (s < 14) return { dx, dz, s, yaw: ((turn + k) % 4) * 1.5708 };
  }
  return null;
}

function harbour(x, z, d, R) {
  const { dx, dz, s, yaw } = d;
  const P = (t, side) => [x + dx * t + dz * side, z + dz * t - dx * side];
  const end = s + LONG;
  // bateaux amarrés le long du ponton (hors de l'eau trop basse) et deux au large
  const boats = [];
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) {
    const [bx, bz] = P(s + 9 + i * 7.5, side * (WIDE / 2 + 1.7)), r = R(20 + i * 2 + (side > 0 ? 1 : 0));
    if (r < 0.3 || depth(bx, bz) < 0.5) continue;
    boats.push({ x: bx, z: bz, yaw: yaw + (R(40 + i + side) < 0.5 ? Math.PI : 0), kind: r < 0.65 ? 'row' : 'motor', tint: Math.floor(R(60 + i * side) * 5) });
  }
  for (const [t, side] of [[end + 9, -11], [end + 16, 9]]) {
    const [bx, bz] = P(t, side);
    if (depth(bx, bz) > 1.2) boats.push({ x: bx, z: bz, yaw: R(70 + side) * 6.28, kind: 'sail', tint: Math.floor(R(80 + side) * 5) });
  }
  // cabane sur la berge, d'un côté du ponton
  let hut = null;
  for (const side of [1, -1]) for (const back of [3, 7]) {
    const [hx, hz] = P(-back, side * 7), y = heightAt(hx, hz);
    if (!hut && y > SEA + 0.3 && y < SEA + 6 && Math.abs(heightAt(hx + 2.5, hz) - y) < 1.2 && Math.abs(heightAt(hx, hz + 2.5) - y) < 1.2) hut = { x: hx, z: hz, y };
  }
  return { type: 'harbour', x, z, dx, dz, s, yaw, end, hut, boats, r: 16 };
}

function beach(x, z, y, R) {
  // sens de la mer : la direction la plus basse ; les rangées sont alignées le long du rivage
  let best = null;
  for (let a = 0; a < 8; a++) { const h = heightAt(x + Math.sin(a * 0.785) * 22, z + Math.cos(a * 0.785) * 22); if (!best || h < best.h) best = { h, a: a * 0.785 }; }
  if (best.h > SEA - 0.3) return null;
  const dx = Math.sin(best.a), dz = Math.cos(best.a), items = [];
  const put = (type, t, side, extra, lo = 0.3, hi = 4) => {                         // t : vers la mer
    const px = x + dx * t + dz * side, pz = z + dz * t - dx * side, py = heightAt(px, pz);
    if (py < SEA + lo || py > SEA + hi || Math.abs(heightAt(px + 1.5, pz) - py) > 0.9 || Math.abs(heightAt(px, pz + 1.5) - py) > 0.9) return false;
    items.push({ type, x: px, z: pz, y: py, ...extra }); return true;
  };
  for (let i = 0; i < 12; i++) put('parasol', 1 + (i % 2) * 4.5 + R(100 + i) * 2, (i - 5.5) * 3.4 + R(120 + i), { tint: Math.floor(R(140 + i) * 5) });
  for (let i = 0; i < 6; i++) put('cabin', -7, (i - 2.5) * 2.7, { tint: i % 5 }, 0.3, 5);
  put('guard', 3, 24, {}); if (R(5) < 0.7) put('net', 0, -25, {});
  if (items.filter((q) => q.type === 'parasol').length < 4) return null;
  const boats = [];
  for (let i = 0; i < 2; i++) {
    const bx = x + dx * (34 + i * 14) + dz * (i ? -14 : 12), bz = z + dz * (34 + i * 14) - dx * (i ? -14 : 12);
    if (depth(bx, bz) > 1) boats.push({ x: bx, z: bz, yaw: R(150 + i) * 6.28, kind: 'sail', tint: Math.floor(R(160 + i) * 5) });
  }
  return { type: 'beach', x, z, y, yaw: best.a, items, boats, r: 22 };
}

function square(gi, gj) {
  const key = gi + ',' + gj;
  let item = squares.get(key);
  if (item !== undefined) return item;
  item = null;
  const R = (k) => hash2(gi * 613 + k, gj * 617 - k, 8101);
  if (R(2) > 0.72) { squares.set(key, item); return item; }          // des côtes restent sauvages
  const wantHarbour = R(1) < 0.45;
  let second = null;                             // une plage trouvée en chemin, si aucun port ne convient
  for (let k = 0; k < 260 && !item; k++) {
    const x = (gi + 0.1 + 0.8 * hash2(gi * 401 + k, gj, 8102)) * G, z = (gj + 0.1 + 0.8 * hash2(gi, gj * 409 + k, 8103)) * G, y = heightAt(x, z);
    if (y < SEA + 0.25 || y > SEA + 2.6) continue;
    if (wantHarbour && y < SEA + 1.8) {
      const d = seaward(x, z, k % 4);
      if (d && free(x, z, 16)) { item = harbour(x, z, d, R); continue; }
    }
    if (!second && y < SEA + 2.3 && free(x, z, 30)) { second = beach(x, z, y, R); if (second && !wantHarbour) item = second; }
  }
  item = item || second;
  squares.set(key, item);
  return item;
}

/** Ports et plages dont le centre est à moins de r de (x, z). */
export function seasideNear(x, z, r) {
  const out = [];
  for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) {
    const s = square(i, j);
    if (s && Math.hypot(s.x - x, s.z - z) <= r) out.push(s);
  }
  return out;
}

// ----- pièces fixes ------------------------------------------------------------------------------------------------
const PLANK = lin(0xa47c52), PLANK2 = lin(0x8d6a45), POST = lin(0x5c4330), IRON = lin(0x343a42), RED = lin(0xc8392f), WHITE = shade(lin(0xf4f2ea), 1.3), BLUE = lin(0x2f6f9e), SAND = lin(0xd9c48f);
const TINTS = [lin(0xd8433a), lin(0x2f7fc1), lin(0xf2b531), lin(0x3f9c6b), lin(0xe77fa8)];

const HUTS = TINTS.map((c) => template((b) => {                                     // cabine de plage rayée
  box(b, 0, -0.5, 0, 2, 2.7, 1.9, WHITE);
  for (const x of [-0.75, 0, 0.75]) box(b, x, 0, 0.02, 0.36, 2.2, 1.92, c);
  gable(b, 0, 2.2, 0, 2, 1.9, 0.8, c, 0, 0.18);
  box(b, 0, 0, 0.98, 0.8, 1.7, 0.06, POST);
}));
const PARASOLS = TINTS.map((c) => template((b) => {
  cyl(b, 0, -0.3, 0, 0.06, 0.05, 2.4, 5, WHITE);
  for (let a = 0; a < 8; a++) {                                                    // toile en quartiers alternés
    const P = (k, r, y) => [Math.cos(k * 0.785) * r, y, Math.sin(k * 0.785) * r], col = a % 2 ? c : WHITE;
    b.tri(...P(a, 1.55, 1.85), ...[0, 2.45, 0], ...P(a + 1, 1.55, 1.85), col);
    b.tri(...P(a + 1, 1.55, 1.85), ...[0, 2.3, 0], ...P(a, 1.55, 1.85), shade(col, 0.7));
  }
  box(b, 1.5, 0.02, 0.4, 0.9, 0.06, 1.9, c, 0.25);                                 // serviette
}));
const GUARD = template((b) => {                                                    // poste de secours, face à la mer (+z)
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(b, x, -0.6, z, 0.18, 3.4, 0.18, POST);
  box(b, 0, 2.8, 0, 2.9, 0.18, 2.9, PLANK);
  box(b, 0, 2.98, -0.3, 2, 1.5, 1.7, WHITE); gable(b, 0, 4.48, -0.3, 2, 1.7, 0.6, RED, 0, 0.35);
  box(b, 0, 3.4, 0.58, 1.3, 0.7, 0.04, BLUE);
  box(b, 1.35, 2.9, 1.35, 0.08, 3, 0.08, IRON); box(b, 1.75, 5.4, 1.35, 0.75, 0.45, 0.04, RED);
  for (let k = 0; k < 6; k++) box(b, -0.3, 0.1 + k * 0.46, 1.55 + (5 - k) * 0.16, 0.8, 0.07, 0.22, PLANK2);
});
const NET = template((b) => {
  for (const x of [-4, 4]) cyl(b, x, -0.4, 0, 0.09, 0.07, 3, 6, IRON);
  box(b, 0, 2.3, 0, 8, 0.1, 0.05, WHITE); box(b, 0, 1.45, 0, 8, 0.06, 0.04, WHITE);
  for (let x = -3.5; x < 4; x += 0.7) box(b, x, 1.45, 0, 0.04, 0.9, 0.03, WHITE);
});
const HARBOUR_HUT = template((b) => {
  box(b, 0, -0.8, 0, 4.2, 3.6, 3.2, lin(0xd8d2c2)); gable(b, 0, 2.8, 0, 4.2, 3.2, 1.4, BLUE, 0, 0.35);
  box(b, 0, -0.1, 1.62, 1, 2.1, 0.06, POST);
  for (const x of [-1.35, 1.35]) box(b, x, 1.1, 1.62, 0.8, 0.8, 0.05, IRON);
  for (const [x, z, s] of [[2.8, 1, 0.9], [2.75, -0.2, 0.7], [-2.8, 0.9, 0.8]]) box(b, x, -0.2, z, s, s, s, PLANK2, x);   // caisses
  cyl(b, -2.7, -0.2, -0.6, 0.45, 0.45, 1.1, 8, RED);
});

/** Ponton en coordonnées locales : z = 0 au point de rive, +z vers la mer ; l'eau commence à z = s. */
function pier(it, floor) {
  return template((b) => {
    const { s, end } = it, top = DECK;
    for (let z = -3; z < end; z += 1.5) box(b, 0, top - 0.22, z + 0.75, WIDE, 0.22, 1.42, Math.round(z / 1.5) % 2 ? PLANK : PLANK2);
    box(b, 0, top - 0.24, end + 1.6, 13, 0.24, 3.4, PLANK);                        // quai en T au bout
    const post = (x, z) => { const bed = Math.min(floor(x, z), top - 1) - 0.5; cyl(b, x, bed, z, 0.2, 0.2, top - bed + 0.35, 6, POST); };
    for (let z = Math.max(0, s - 2); z <= end; z += 5) for (const x of [-WIDE / 2, WIDE / 2]) post(x, z);
    for (const x of [-6.4, -2.2, 2.2, 6.4]) post(x, end + 3.2);
    for (const x of [-WIDE / 2 + 0.25, WIDE / 2 - 0.25]) for (let z = s + 4; z < end - 1; z += 7.5) cyl(b, x, top, z, 0.13, 0.17, 0.42, 6, IRON);
    for (const x of [-6, 6]) { box(b, x, top, end + 3, 0.14, 3, 0.14, IRON); box(b, x, top + 3, end + 3, 0.34, 0.34, 0.34, IRON); }
    box(b, -WIDE / 2 - 0.02, top - 0.55, s + 6, 0.2, 0.6, 0.6, RED, 0);            // bouée accrochée
  });
}
const LANTERNS = (it) => template((b) => { for (const x of [-6, 6]) box(b, x, DECK + 3.02, it.end + 3, 0.4, 0.3, 0.4, [1.6, 1.15, 0.22]); });   // visibles la nuit seulement
const HUT_PANES = template((b) => { for (const x of [-1.35, 1.35]) box(b, x, 1.15, 1.66, 0.62, 0.62, 0.03, [1.6, 1.15, 0.22]); });

export function makeSeaside(env) {
  const { b, x0, z0, cell } = env;
  const inC = (x, z) => x >= x0 && x < x0 + cell && z >= z0 && z < z0 + cell;
  for (const it of seasideNear(x0 + cell / 2, z0 + cell / 2, cell * 0.71 + 40)) {
    if (env.excl) env.excl.push(it.x, it.z, it.r);                                  // plage et port dégagés
    if (!inC(it.x, it.z)) continue;
    const sn = Math.round(Math.sin(it.yaw)), cs = Math.round(Math.cos(it.yaw));
    if (it.type === 'harbour') {
      const lx = it.x - x0, lz = it.z - z0;
      const floor = (u, v) => heightAt(it.x + u * cs + v * sn, it.z - u * sn + v * cs);
      it.mesh = it.mesh || pier(it, floor);
      b.add(it.mesh, lx, 0, lz, it.yaw);
      if (env.win) env.win.add(LANTERNS(it), lx, 0, lz, it.yaw);
      if (it.hut) b.add(HARBOUR_HUT, it.hut.x - x0, it.hut.y, it.hut.z - z0, it.yaw);
      if (it.hut && env.win) env.win.add(HUT_PANES, it.hut.x - x0, it.hut.y, it.hut.z - z0, it.yaw);
      if (!env.boxes) continue;
      // le ponton est praticable : le dessus des boîtes porte la voiture
      const boxAt = (u, v, w, d, top) => env.boxes.push(it.x + u * cs + v * sn, it.z - u * sn + v * cs, (sn ? d : w) / 2, (sn ? w : d) / 2, top);
      boxAt(0, (it.end - 3) / 2, WIDE, it.end + 3, DECK);
      boxAt(0, it.end + 1.6, 13, 3.4, DECK);
      for (const u of [-6, 6]) env.circles.push(it.x + u * cs + (it.end + 3) * sn, it.z - u * sn + (it.end + 3) * cs, 0.2, DECK + 3.3);
      if (it.hut) env.boxes.push(it.hut.x, it.hut.z, sn ? 1.6 : 2.1, sn ? 2.1 : 1.6, it.hut.y + 4);
    } else {
      for (const q of it.items) {
        const x = q.x - x0, z = q.z - z0;
        if (q.type === 'parasol') { b.add(PARASOLS[q.tint], x, q.y, z, it.yaw + q.tint); if (env.circles) env.circles.push(q.x, q.z, 0.15, q.y + 2.2); }
        else if (q.type === 'cabin') { b.add(HUTS[q.tint], x, q.y, z, it.yaw); if (env.circles) env.circles.push(q.x, q.z, 1.15, q.y + 2.8); }
        else if (q.type === 'guard') { b.add(GUARD, x, q.y, z, it.yaw); if (env.circles) env.circles.push(q.x, q.z, 1.5, q.y + 4.5); }
        else { b.add(NET, x, q.y, z, it.yaw); if (env.circles) for (const k of [-4, 4]) env.circles.push(q.x + Math.cos(it.yaw) * k, q.z - Math.sin(it.yaw) * k, 0.15, q.y + 2.4); }
      }
    }
  }
}

// ----- bateaux (tangage et roulis) ---------------------------------------------------------------------------------
/** Coque pointue vers +z : la teinte peint la coque. */
function hull(b, len, wid, h, col, deck) {
  const L = len / 2, W = wid / 2, top = [[-W * 0.85, -L], [-W, -L * 0.3], [-W * 0.8, L * 0.45], [0, L], [W * 0.8, L * 0.45], [W, -L * 0.3], [W * 0.85, -L]];
  const low = top.map(([x, z]) => [x * 0.55, z * 0.86]);
  for (let i = 0; i < top.length; i++) {
    const a = top[i], c = top[(i + 1) % top.length], d = low[(i + 1) % top.length], e = low[i];
    b.quad([e[0], -0.15, e[1]], [d[0], -0.15, d[1]], [c[0], h, c[1]], [a[0], h, a[1]], col);
  }
  for (let i = 1; i + 1 < top.length; i++) b.tri(top[0][0], h - 0.02, top[0][1], top[i][0], h - 0.02, top[i][1], top[i + 1][0], h - 0.02, top[i + 1][1], deck);
}
const HULL = [0.75, 0.75, 0.75];
const BOATS = {
  row: template((b) => { hull(b, 3.4, 1.5, 0.45, HULL, lin(0x6b4a2c)); for (const z of [-0.6, 0.5]) box(b, 0, 0.4, z, 1.2, 0.1, 0.3, PLANK); }),
  motor: template((b) => { hull(b, 5, 2, 0.7, HULL, lin(0xcfc8b8)); box(b, 0, 0.68, -0.4, 1.4, 0.75, 1.8, [0.9, 0.9, 0.9]); box(b, 0, 1.02, 0.52, 1.3, 0.35, 0.08, [0.04, 0.07, 0.12]); box(b, 0, 0.3, -2.55, 0.5, 0.7, 0.4, [0.02, 0.02, 0.02]); }),
  sail: template((b) => {
    hull(b, 7, 2.3, 0.8, HULL, lin(0xb98d5c));
    box(b, 0, 0.78, -1.2, 1.3, 0.55, 2, [0.9, 0.9, 0.9]);
    box(b, 0, 0.7, 0.5, 0.14, 9.2, 0.14, IRON); box(b, 0, 1.55, -1.1, 0.1, 0.1, 3.3, IRON);
    const cloth = [0.95, 0.93, 0.86];
    for (const [a, c, d] of [[[0, 9.6, 0.42], [0, 1.65, 0.42], [0, 1.65, -2.7]], [[0, 8.6, 0.6], [0, 1.2, 3.2], [0, 1.5, 0.65]]]) { b.tri(...a, ...c, ...d, cloth); b.tri(...d, ...c, ...a, cloth); }
  }),
};
const HULL_TINT = [[1.1, 0.35, 0.3], [0.35, 0.65, 1.15], [1.2, 1.2, 1.2], [1.2, 0.9, 0.25], [0.35, 0.95, 0.65]];

export function createSeasideLife(ctx, { material, range }) {
  const THREE = ctx.THREE, group = new THREE.Group(); group.name = 'seaside'; ctx.scene.add(group);
  const meshes = {};
  // matériau À PART : three r128 garde le programme « avec couleurs d'instance » d'un matériau et planterait ensuite sur les autres InstancedMesh du monde
  const tinted = material.clone(); tinted.onBeforeCompile = material.onBeforeCompile; tinted.customProgramCacheKey = () => 'world-tinted';
  for (const [kind, t] of Object.entries(BOATS)) {
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', t.pos], ['normal', t.nor], ['color', t.col]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3));
    const m = new THREE.InstancedMesh(g, tinted, 40); m.name = 'seaside-' + kind; m.castShadow = false; m.frustumCulled = false;
    m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.visible = false; group.add(m); meshes[kind] = m;
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
  let boats = [], scan = 0, time = 0;
  return {
    update(dt, cam) {
      dt = Math.min(dt, 0.1); time += dt; scan -= dt;
      if (scan <= 0) {
        scan = 1.5;
        const r = range();
        boats = seasideNear(cam.x, cam.z, r + 60).flatMap((s) => s.boats).filter((q) => Math.hypot(q.x - cam.x, q.z - cam.z) < r)
          .sort((a, c) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(c.x - cam.x, c.z - cam.z));
      }
      for (const m of Object.values(meshes)) m.count = 0;
      const tide = Math.sin(time * 0.8) * 0.04;
      for (const q of boats) {
        const m = meshes[q.kind];
        if (m.count >= m.instanceMatrix.count) continue;
        const ph = q.x * 0.61 + q.z * 0.37;
        E.set(Math.sin(time * 1.1 + ph) * 0.03, q.yaw, Math.sin(time * 0.9 + ph) * 0.05);
        P.set(q.x, SEA - 0.05 + tide + Math.sin(time * 1.3 + ph) * 0.06, q.z);
        m.setMatrixAt(m.count, M.compose(P, Q.setFromEuler(E), ONE));
        m.setColorAt(m.count, C.fromArray(HULL_TINT[q.tint % 5]));
        m.count++;
      }
      for (const m of Object.values(meshes)) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
    },
    dispose() { ctx.scene.remove(group); tinted.dispose(); for (const m of group.children) m.geometry.dispose(); },
  };
}
