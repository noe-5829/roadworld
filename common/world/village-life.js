// Vie des villages et des fermes : fumée animée sur les vraies cheminées des maisons de la bibliothèque, et enclos (clôtures cuites dans la
// cellule) où des bêtes de ferme se promènent. Les cellules proches déclarent leurs cheminées et leurs enclos (`env.chimneys`, `env.pens`) ;
// seuls ceux qui sont près de la caméra sont animés (un InstancedMesh pour la fumée, un par espèce).
import { template, blob, lin } from './builder.js';
import { heightAt } from './terrain.js';
import { nearestRoad } from './roads.js';
import { SEA } from './shape.js';
import { hash2 } from './noise.js';
import { landmarkAt } from './landmarks.js';
import { placeModel } from './models/tree-lod.js';

// haut de la cheminée dans le repère du gabarit (échelle 1) ; les autres maisons de la bibliothèque n'en ont pas
const CHIMNEY = { lib_v_house1: [-0.76, 11.5, -2.5], lib_v_house2: [-2.9, 9.55, -1.1], lib_v_smith: [-0.73, 7.8, -2.4] };
const PEN = 5.89;                                            // demi-côté d'un enclos : deux travées de clôture par côté
const KINDS = [['lib_a_sheep', 4], ['lib_a_pig', 3], ['lib_a_cow', 3], ['lib_a_horse', 2]];

/** Déclare la cheminée de la maison `name` posée en (x, y, z) monde. */
export function addChimney(env, name, x, y, z, yaw, sc) {
  const c = CHIMNEY[name];
  if (!c || !env.chimneys || hash2(Math.round(x), Math.round(z), 641) > 0.8) return;      // quelques foyers éteints
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  env.chimneys.push(x + (c[0] * cs + c[2] * sn) * sc, y + c[1] * sc, z + (-c[0] * sn + c[2] * cs) * sc);
}

/** Peut-on poser un enclos en (x, z) ? Terrain presque plat, au sec, loin de la chaussée. */
export function penFits(x, z, flat = 0.7) {
  const y = heightAt(x, z);
  return y > SEA + 1 && nearestRoad(x, z).d >= PEN + 8 && !landmarkAt(x, z, PEN * 1.4) && [[PEN, PEN], [-PEN, PEN], [PEN, -PEN], [-PEN, -PEN]].every(([a, b]) => Math.abs(heightAt(x + a, z + b) - y) <= flat);
}

/** Pose un enclos carré centré en (px, pz) : clôture de la ferme, collisions, et les bêtes déclarées pour l'animation. */
export function makePen(env, ground, px, pz, seed) {
  const { x0, z0, M } = env, t = M && M.get('lib_f_fence');
  if (!t || !env.pens) return;
  for (const [ox, oz, yaw] of [[0, PEN, 0], [0, -PEN, 0], [PEN, 0, Math.PI / 2], [-PEN, 0, Math.PI / 2]]) {
    for (const u of [-PEN / 2, PEN / 2]) {
      const x = px + ox + (yaw ? 0 : u), z = pz + oz + (yaw ? u : 0);
      placeModel(env, t, x - x0, ground(x - x0, z - z0) - 0.04, z - z0, yaw);
    }
    env.boxes.push(px + ox, pz + oz, yaw ? 0.15 : PEN, yaw ? PEN : 0.15, heightAt(px + ox, pz + oz) + 1.1);
  }
  env.excl.push(px, pz, PEN * 1.45);
  env.pens.push({ x: px, z: pz, kind: Math.floor(hash2(seed, 7, 642) * KINDS.length) % KINDS.length, seed });
}

export function createVillageLife(ctx, { models, material, heightAt: groundAt, cells }) {
  const THREE = ctx.THREE, group = new THREE.Group(); group.name = 'village-life'; ctx.scene.add(group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const PUFFS = 6, SMOKERS = 24, HERD = 16, SMOKE_FAR = 160, PEN_FAR = 130;
  const meshes = new Map(), herds = new Map();             // maillage par gabarit ; état des bêtes par enclos
  let time = 0, scan = 0, smokers = [], pens = [];

  function meshOf(key, tpl, cap) {
    let m = meshes.get(key);
    if (!m) {
      const t = tpl(); if (!t) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(t.col, 3));
      m = new THREE.InstancedMesh(g, material, cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = false; m.name = 'life:' + key;
      meshes.set(key, m); group.add(m);
    }
    return m;
  }
  const put = (m, x, y, z, yaw, s) => { if (m.count >= m.instanceMatrix.count) return; Q.setFromAxisAngle(UP, yaw); P.set(x, y, z); S.set(s, s, s); M.compose(P, Q, S); m.setMatrixAt(m.count++, M); };

  function herd(pen) {
    const key = pen.x.toFixed(1) + ',' + pen.z.toFixed(1);
    let h = herds.get(key);
    if (!h) {
      const [name, n] = KINDS[pen.kind];
      h = { key, name, beasts: Array.from({ length: n }, (_, i) => {
        const x = pen.x + (hash2(pen.seed, i, 643) - 0.5) * (PEN * 2 - 3), z = pen.z + (hash2(pen.seed, i, 644) - 0.5) * (PEN * 2 - 3);
        return { x, z, tx: x, tz: z, yaw: hash2(pen.seed, i, 645) * 6.283, wait: hash2(pen.seed, i, 646) * 4, sc: 0.9 + 0.2 * hash2(pen.seed, i, 647) };
      }) };
      herds.set(key, h);
    }
    return h;
  }

  // promenade lente : on vise un point de l'enclos, on tourne vers lui, on avance, puis on broute un moment
  function walk(pen, h, dt) {
    for (const a of h.beasts) {
      if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) { a.tx = pen.x + (Math.random() - 0.5) * (PEN * 2 - 3); a.tz = pen.z + (Math.random() - 0.5) * (PEN * 2 - 3); } a.bob = 0; continue; }
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { a.wait = 2 + Math.random() * 6; continue; }
      let turn = Math.atan2(dx, dz) - a.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      a.yaw += Math.max(-2.2 * dt, Math.min(2.2 * dt, turn));
      if (Math.abs(turn) < 0.7) { a.x += (dx / d) * 0.55 * dt; a.z += (dz / d) * 0.55 * dt; a.bob = Math.abs(Math.sin(time * 7 + a.sc * 40)) * 0.04; }
    }
  }

  function rescan(cam) {
    smokers = []; pens = [];
    for (const c of cells.values()) {
      const s = c.chimneys;
      for (let i = 0; i < s.length; i += 3) { const d = Math.hypot(s[i] - cam.x, s[i + 2] - cam.z); if (d < SMOKE_FAR) smokers.push([d, s[i], s[i + 1], s[i + 2]]); }
      for (const p of c.pens) { const d = Math.hypot(p.x - cam.x, p.z - cam.z); if (d < PEN_FAR) pens.push([d, p]); }
    }
    smokers.sort((a, b) => a[0] - b[0]); smokers.length = Math.min(smokers.length, SMOKERS);
    pens.sort((a, b) => a[0] - b[0]); pens.length = Math.min(pens.length, 6);
    if (herds.size > 24) herds.clear();
  }

  return {
    update(dt, cam) {
      dt = Math.min(dt, 0.1); time += dt; scan -= dt;
      if (scan <= 0) { scan = 0.5; rescan(cam); }
      for (const m of meshes.values()) m.count = 0;
      if (smokers.length) {
        const m = meshOf('smoke', () => template((b) => blob(b, 0, 0, 0, 0.5, 0.45, 0.5, lin(0xf6f6f8), 5, 0.12)), SMOKERS * PUFFS);
        for (const [d, x, y, z] of smokers) {
          const fade = Math.min(1, (SMOKE_FAR - d) / 30);                 // grandit à l'approche au lieu de surgir
          for (let k = 0; k < PUFFS; k++) {
            const ph = (time * 0.2 + k / PUFFS + x * 0.13) % 1, f = ph < 0 ? ph + 1 : ph, lean = f * f * 2.4;
            put(m, x + lean + Math.sin(time * 1.3 + k * 2) * 0.12 * f, y + 0.2 + f * 3.8, z + lean * 0.35, k * 1.7 + time * 0.4, (0.6 + f * 1.3) * Math.min(1, (1 - f) * 3.5) * fade);
          }
        }
      }
      for (const [d, pen] of pens) {
        const h = herd(pen), m = meshOf(h.name, () => models.get(h.name), HERD);
        if (!m) continue;
        walk(pen, h, dt);
        const grow = Math.max(0.02, Math.min(1, (PEN_FAR - d) / 25));
        for (const a of h.beasts) put(m, a.x, groundAt(a.x, a.z) + (a.bob || 0), a.z, a.yaw, a.sc * grow);
      }
      for (const m of meshes.values()) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; }
    },
    dispose() { ctx.scene.remove(group); for (const m of meshes.values()) m.geometry.dispose(); },
  };
}
