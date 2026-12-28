// Repères visibles de loin : moulins à vent, éoliennes, phares, châteaux d'eau et clochers. Positions tirées de la carte seule
// (jamais de la cellule chargée en premier), pièces fixes cuites dans la géométrie des cellules (proches ET lointaines), ailes,
// feux et faisceau de phare animés à part (createLandmarkLife).
import { viewpointNear } from './viewpoints.js';
import { template, box, cyl, gable, lin, shade } from './builder.js';
import { heightAt } from './terrain.js';
import { biomeAt, SEA } from './shape.js';
import { nearestRoad, settlementAt, settlementNear, S } from './roads.js';
import { hash2 } from './noise.js';

const G = 576;                                  // un repère au plus par carré de 576 m (hors villages)
const WIND = 0.7;                               // tous les rotors face au même vent
const GAP = 55;                                 // distance mini d'une route (les maisons de bord de route restent en deçà)

// ----- emplacements ------------------------------------------------------------------------------------------------
const squares = new Map(), villages = new Map();
const flat = (x, z, y, r, tol) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => Math.abs(heightAt(x + a, z + b) - y) <= tol);
const clear = (x, z) => nearestRoad(x, z).d >= GAP && !viewpointNear(x, z, 45) && ![[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]].some(([a, b]) => settlementNear(x + a, z + b));
const item = (type, x, z, yaw = 0) => ({ type, x, z, y: heightAt(x, z), yaw, key: type + Math.round(x) + ',' + Math.round(z) });

/** Tour à moins de 30 m de la mer, sur une côte basse. */
function lighthouseAt(gi, gj) {
  for (let k = 0; k < 220; k++) {
    const x = (gi + 0.08 + 0.84 * hash2(gi * 311 + k, gj, 7101)) * G, z = (gj + 0.08 + 0.84 * hash2(gi, gj * 317 + k, 7102)) * G, y = heightAt(x, z);
    if (y < SEA + 1.2 || y > SEA + 8) continue;
    let sea = 0;
    for (let a = 0; a < 8; a++) if (heightAt(x + Math.cos(a * 0.785) * 30, z + Math.sin(a * 0.785) * 30) < SEA - 1) sea++;
    if (sea < 2 || sea > 6 || !flat(x, z, y, 4, 2.2) || !clear(x, z)) continue;
    return item('lighthouse', x, z, hash2(gi, gj, 7103) * 6.28);
  }
  return null;
}

function square(gi, gj) {
  const key = gi + ',' + gj;
  let list = squares.get(key);
  if (list) return list;
  squares.set(key, list = []);
  const coast = hash2(gi, gj, 7001) < 0.3 ? lighthouseAt(gi, gj) : null;
  if (coast) { list.push(coast); return list; }
  const roll = hash2(gi, gj, 7002);
  if (roll > 0.8) return list;
  // le point le plus haut et assez plat parmi 48 essais : un repère se pose en vue
  let best = null;
  for (let k = 0; k < 48; k++) {
    const x = (gi + 0.15 + 0.7 * hash2(gi * 331 + k, gj, 7003)) * G, z = (gj + 0.15 + 0.7 * hash2(gi, gj * 337 + k, 7004)) * G, y = heightAt(x, z);
    if (y < SEA + 3 || y > 75 || (best && y <= best.y) || !flat(x, z, y, 6, 1.6) || !clear(x, z)) continue;
    const biome = biomeAt(x, z, y);
    if (!['plains', 'savanna', 'birch', 'taiga', 'badlands', 'desert'].includes(biome)) continue;
    best = { x, z, y, biome };
  }
  if (!best) return list;
  const mill = ['plains', 'savanna', 'birch'].includes(best.biome) && roll < 0.55;
  if (mill) list.push(item('mill', best.x, best.z, WIND));
  else {                                        // un alignement de trois éoliennes, en travers du vent
    const dx = Math.cos(WIND), dz = -Math.sin(WIND);
    for (const k of [-1, 0, 1]) {
      const x = best.x + dx * 46 * k, z = best.z + dz * 46 * k, y = heightAt(x, z);
      if (!k || (y > SEA + 3 && flat(x, z, y, 3, 1.8) && clear(x, z))) list.push(item('turbine', x, z, WIND));
    }
  }
  return list;
}

/** Église (et souvent château d'eau) d'un village, en retrait en diagonale : loin des maisons et des routes qui s'y croisent. */
function village(i, j) {
  const key = i * 100003 + j;
  let list = villages.get(key);
  if (list) return list;
  villages.set(key, list = []);
  const s = settlementAt(i, j);
  if (!s || s.kind !== 'village') return list;
  const place = (type, radius, salt) => {
    const first = Math.floor(hash2(i, j, salt) * 4);
    for (let k = 0; k < 4; k++) for (const extra of [0, 6, 14]) {
      const a = ((first + k) % 4) * 1.5708 + 0.7854, x = s.x + Math.cos(a) * (radius + extra), z = s.z + Math.sin(a) * (radius + extra), y = heightAt(x, z);
      if (y < SEA + 1.5 || !flat(x, z, y, 8, 1.3) || nearestRoad(x, z).d < 28 || list.some((q) => Math.hypot(q.x - x, q.z - z) < 40)) continue;
      // façade vers le centre du village, au quart de tour près (collisions alignées sur les axes)
      list.push(item(type, x, z, Math.round(Math.atan2(s.x - x, s.z - z) / 1.5708) * 1.5708));
      return;
    }
  };
  if (hash2(i, j, 7201) < 0.8) place('church', 80, 7202);
  if (hash2(i, j, 7203) < 0.6) place('watertower', 92, 7204);
  return list;
}

/** Repères dont le centre est à moins de r de (x, z). */
export function landmarksNear(x, z, r) {
  const out = [];
  const add = (list) => { for (const l of list) if (Math.hypot(l.x - x, l.z - z) <= r) out.push(l); };
  for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) add(square(i, j));
  for (let i = Math.round((x - r - 110) / S); i <= Math.round((x + r + 110) / S); i++) for (let j = Math.round((z - r - 110) / S); j <= Math.round((z + r + 110) / S); j++) add(village(i, j));
  return out;
}
const FOOT = { mill: 9, turbine: 7, lighthouse: 8, watertower: 8, church: 13 };
const CLEARING = { mill: 24, turbine: 14, lighthouse: 30, watertower: 18, church: 20 };
/** Un repère occupe-t-il le disque (x, z, r) ? (enclos, petits sites) */
export const landmarkAt = (x, z, r) => landmarksNear(x, z, r + 14).some((l) => Math.hypot(l.x - x, l.z - z) < r + FOOT[l.type]);

// ----- pièces fixes ------------------------------------------------------------------------------------------------
const WHITE = shade(lin(0xf6f4ee), 1.45), STONE = shade(lin(0xd8ccb0), 1.2), ROOF = lin(0x8d4a3a), SLATE = lin(0x4a5260), RED = lin(0xc8392f), DARK = lin(0x3a3f48), WOOD = lin(0x6e5035), CONCRETE = lin(0xc3c4bf), GLASS = lin(0x35506a), GOLD = lin(0xd9b13a);
const HUB = { mill: [9.9, 3.1], turbine: [32, 2.6] };            // hauteur du moyeu et avancée devant l'axe

const SHAPES = {
  mill: template((b) => {
    cyl(b, 0, -0.6, 0, 3.5, 2.5, 9.8, 10, STONE);
    cyl(b, 0, 9.2, 0, 2.9, 0.15, 3, 10, ROOF);
    box(b, 0, 9.4, 2.4, 0.7, 0.9, 1.4, WOOD);                    // arbre des ailes
    box(b, 0, -0.1, 3.35, 1.3, 2.3, 0.4, WOOD);
    for (const [y, r] of [[4, 3.05], [6.8, 2.75]]) box(b, 0, y, r, 0.8, 0.9, 0.3, DARK);
  }),
  turbine: template((b) => {
    cyl(b, 0, -0.6, 0, 1.35, 0.6, 32.6, 8, WHITE);
    box(b, 0, 31.3, -0.2, 1.7, 1.6, 4.2, WHITE);
  }),
  lighthouse: template((b) => {
    cyl(b, 0, -0.8, 0, 4.2, 3.8, 2, 10, STONE);
    cyl(b, 0, 1.2, 0, 2.7, 1.8, 16, 12, WHITE);
    cyl(b, 0, 17.2, 0, 2.6, 2.6, 0.4, 12, RED);                  // galerie
    cyl(b, 0, 17.6, 0, 1.35, 1.35, 2.2, 8, GLASS);
    cyl(b, 0, 19.8, 0, 1.8, 0.1, 1.8, 8, RED);
    for (let a = 0; a < 8; a++) box(b, Math.cos(a * 0.785) * 2.45, 17.6, Math.sin(a * 0.785) * 2.45, 0.12, 0.9, 0.12, DARK);
    box(b, 0, 1.2, 2.55, 1.2, 2.2, 0.4, RED);
    for (const y of [7, 12]) box(b, 0, y, 2.55 - (y - 1.2) * 0.056, 0.7, 1, 0.3, DARK);
  }),
  watertower: template((b) => {
    cyl(b, 0, -0.6, 0, 2.1, 1.7, 15.6, 10, CONCRETE);
    cyl(b, 0, 15, 0, 1.7, 5.2, 3.2, 12, CONCRETE);
    cyl(b, 0, 18.2, 0, 5.2, 5.2, 3, 12, shade(CONCRETE, 1.08));
    cyl(b, 0, 19.2, 0, 5.28, 5.28, 0.9, 12, lin(0x4d86b8));
    cyl(b, 0, 21.2, 0, 5.4, 0.3, 1.5, 12, SLATE);
    box(b, 0, -0.1, 1.95, 1, 2.1, 0.4, DARK);
  }),
  church: template((b) => {                                      // façade et clocher vers +z
    box(b, 0, -0.6, -3, 8, 7, 13, STONE); gable(b, 0, 6.4, -3, 8, 13, 3.6, SLATE, 0, 0.45);
    box(b, 0, -0.6, 5.4, 4.6, 15.6, 4.6, shade(STONE, 0.94));
    cyl(b, 0, 15, 5.4, 3.3, 0.05, 9.5, 4, SLATE, 0.785);         // flèche à quatre pans
    box(b, 0, 24.3, 5.4, 0.14, 1.6, 0.14, GOLD); box(b, 0, 25.2, 5.4, 0.8, 0.14, 0.14, GOLD);
    box(b, 0, -0.1, 7.75, 1.9, 3.1, 0.2, WOOD);
    for (const [x, z, w, d] of [[0, 7.72, 1.5, 0.12], [2.32, 5.4, 0.12, 1.5], [-2.32, 5.4, 0.12, 1.5]]) {
      box(b, x, 11.9, z, w, 1.5, d, WHITE);                      // cadrans
      box(b, x * 1.015, 12.6, z + (d < 1 ? 0.08 : 0), w < 1 ? 0.16 : 0.12, 0.6, d < 1 ? 0.12 : 0.16, DARK);
    }
    for (const x of [-4.02, 4.02]) for (const z of [-7, -3, 1]) box(b, x, 1.6, z, 0.1, 3, 1.2, DARK);
  }),
};
// vitraux allumés la nuit (dans la géométrie des fenêtres)
const PANES = template((b) => {                                  // bleu < 0,25 : visibles la nuit seulement (voir le matériau des vitres)
  for (const x of [-4.1, 4.1]) for (const z of [-7, -3, 1]) box(b, x, 1.8, z, 0.06, 2.6, 0.9, [1.6, 1.15, 0.22]);
  box(b, 0, 5.4, 7.76, 1.2, 1.6, 0.06, [1.6, 1.15, 0.22]);
});

export function makeLandmarks(env) {
  const { b, x0, z0, cell } = env;
  for (const l of landmarksNear(x0 + cell / 2, z0 + cell / 2, cell * 0.71 + 30)) {
    if (env.excl) env.excl.push(l.x, l.z, CLEARING[l.type]);      // ni arbres ni bottes autour, même depuis la cellule voisine : le repère reste en vue
    if (l.x < x0 || l.x >= x0 + cell || l.z < z0 || l.z >= z0 + cell) continue;
    const lx = l.x - x0, lz = l.z - z0;
    b.add(SHAPES[l.type], lx, l.y, lz, l.yaw);
    if (l.type === 'church' && env.win) env.win.add(PANES, lx, l.y, lz, l.yaw);
    if (!env.boxes) continue;
    if (l.type === 'church') {
      const turned = Math.abs(Math.sin(l.yaw)) > 0.5, sn = Math.round(Math.sin(l.yaw)), cs = Math.round(Math.cos(l.yaw));
      for (const [off, hw, hd, h] of [[-3, 4, 6.5, 10], [5.4, 2.3, 2.3, 24]]) env.boxes.push(l.x + sn * off, l.z + cs * off, turned ? hd : hw, turned ? hw : hd, l.y + h);
    } else env.circles.push(l.x, l.z, { mill: 3.6, turbine: 1.4, lighthouse: 4.2, watertower: 2.1 }[l.type], l.y + 18);
  }
}

// ----- animation : ailes, pales, feux rouges, faisceau --------------------------------------------------------------
const SAILS = template((b) => {                                  // quatre ailes à lattes dans le plan XY, moyeu à l'origine
  const put = (a, u, v, w, h, c, d = 0.14) => { const cs = Math.cos(a), sn = Math.sin(a), pts = [[u - w / 2, v - h / 2], [u + w / 2, v - h / 2], [u + w / 2, v + h / 2], [u - w / 2, v + h / 2]].map(([x, y]) => [x * cs - y * sn, x * sn + y * cs]);
    for (const [z, order] of [[d / 2, [0, 1, 2, 3]], [-d / 2, [3, 2, 1, 0]]]) b.quad(...order.map((k) => [pts[k][0], pts[k][1], z]), c); };
  for (let k = 0; k < 4; k++) {
    const a = k * 1.5708 + 0.4;
    put(a, 4, 0, 8, 0.3, WOOD, 0.3);
    put(a, 5, 0.95, 5.8, 1.5, lin(0xefe6d2), 0.08);
    for (let u = 2.4; u < 8; u += 1.4) put(a, u, 0.85, 0.12, 1.75, WOOD, 0.18);
  }
  box(b, 0, -0.45, 0, 0.9, 0.9, 0.7, DARK);
});
const BLADES = template((b) => {
  for (let k = 0; k < 3; k++) {
    const a = k * 2.0944, cs = Math.cos(a), sn = Math.sin(a), P = (u, v, z) => [u * cs - v * sn, u * sn + v * cs, z];
    const pts = [[0.5, -0.45], [4, -0.5], [15.5, -0.08], [15.5, 0.18], [4, 1.25], [0.5, 0.45]];
    for (let i = 1; i + 1 < pts.length; i++) {
      const tri = [pts[0], pts[i], pts[i + 1]];
      b.tri(...P(...tri[0], 0.1), ...P(...tri[1], 0.1), ...P(...tri[2], 0.1), WHITE);
      b.tri(...P(...tri[2], -0.1), ...P(...tri[1], -0.1), ...P(...tri[0], -0.1), shade(WHITE, 0.9));
    }
  }
  box(b, 0, -0.55, 0, 1.1, 1.1, 0.9, WHITE);
});

export function createLandmarkLife(ctx, { material, night, range }) {
  const THREE = ctx.THREE, group = new THREE.Group(); group.name = 'landmarks'; ctx.scene.add(group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const instanced = (name, geo, mat, cap) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.name = name; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = false; group.add(m); return m; };
  const geometry = (t) => { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', t.pos], ['normal', t.nor], ['color', t.col]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); return g; };
  const sails = instanced('landmark-sails', geometry(SAILS), material, 12), blades = instanced('landmark-blades', geometry(BLADES), material, 24);
  // feux (sans brouillard : on les voit percer la nuit) et faisceau tournant du phare
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const glow = instanced('landmark-glow', new THREE.IcosahedronGeometry(1, 0), glowMat, 40);
  const cone = new THREE.ConeGeometry(3.2, 42, 8, 4, true); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, 21);
  const at = cone.attributes.position, fade = new Float32Array(at.count * 3);            // le faisceau s'éteint vers le bout
  for (let i = 0; i < at.count; i++) fade.fill(Math.pow(Math.max(0, 1 - at.getZ(i) / 42), 1.3), i * 3, i * 3 + 3);
  cone.setAttribute('color', new THREE.BufferAttribute(fade, 3));
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0, vertexColors: true });
  const beams = instanced('landmark-beams', cone, beamMat, 8);
  const amber = new THREE.Color(1, 0.86, 0.5), red = new THREE.Color(1, 0.12, 0.08);
  glow.count = 40; glow.setColorAt(0, amber); glow.count = 0;                       // (three r128 : la taille des couleurs suit `count`)
  let list = [], scan = 0, time = 0;

  const put = (m, x, y, z, q, s = 1) => { if (m.count >= m.instanceMatrix.count) return -1; P.set(x, y, z); M.compose(P, q, s === 1 ? ONE : new THREE.Vector3(s, s, s)); m.setMatrixAt(m.count, M); return m.count++; };
  return {
    update(dt, cam) {
      dt = Math.min(dt, 0.1); time += dt; scan -= dt;
      if (scan <= 0) { scan = 1.5; list = landmarksNear(cam.x, cam.z, range()).sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z)); }
      const k = night();
      sails.count = blades.count = glow.count = beams.count = 0;
      for (const l of list) {
        const hub = HUB[l.type];
        if (hub) {
          Q.setFromAxisAngle(UP, l.yaw).multiply(R.setFromAxisAngle(Z, time * (l.type === 'mill' ? 0.55 : 1.1) + l.x * 0.37));
          put(l.type === 'mill' ? sails : blades, l.x + Math.sin(l.yaw) * hub[1], l.y + hub[0], l.z + Math.cos(l.yaw) * hub[1], Q);
        }
        if (k < 0.25) continue;
        if (l.type === 'turbine' && (time + l.x * 0.01) % 2 < 1) {
          const n = put(glow, l.x, l.y + 33.3, l.z, Q.identity(), 0.85); if (n >= 0) glow.setColorAt(n, red);
        } else if (l.type === 'lighthouse') {
          const n = put(glow, l.x, l.y + 18.7, l.z, Q.identity(), 1.9); if (n >= 0) glow.setColorAt(n, amber);
          for (const half of [0, Math.PI]) put(beams, l.x, l.y + 18.7, l.z, Q.setFromAxisAngle(UP, time * 0.8 + half));
        }
      }
      glowMat.opacity = Math.min(1, k * 1.4); beamMat.opacity = 0.3 * k;
      for (const m of [sails, blades, glow, beams]) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; }
      if (glow.visible && glow.instanceColor) glow.instanceColor.needsUpdate = true;
    },
    dispose() { ctx.scene.remove(group); for (const m of group.children) { m.geometry.dispose(); if (m.material !== material) m.material.dispose(); } },
  };
}
