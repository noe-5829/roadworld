// Feux tricolores aux carrefours du centre des villes : le croisement des deux grandes routes et les deux rues les plus proches sur l'avenue.
// Un seul jeu de maillages, placé sur la ville proche du joueur (7 appels de rendu, rien ailleurs). Cycle de 24 s, commun à tous les carrefours.
// Pour le trafic : `lightState(x, z, dx, dz, t)` donne la couleur vue par un véhicule qui arrive dans la direction (dx, dz) ; `t` = lightClock().
import { settlementNear, HWY_HALF } from './roads.js';
import { template, box, lin } from './builder.js';

const PERIOD = 24, STREET_HALF = 8, SHOW = 420;
let clock = 0;
/** Horloge des feux (s), avancée par le monde à chaque image. */
export const lightClock = () => clock;

/** Carrefours équipés de la ville `s` : centre, demi-largeur de la voie est-ouest (hz) et de l'avenue nord-sud (hx). */
const junctions = (s) => [
  { x: s.x, z: s.z, hx: HWY_HALF, hz: HWY_HALF, back: 4.4 },
  { x: s.x, z: s.z - 40, hx: HWY_HALF, hz: STREET_HALF, back: 1.6 },
  { x: s.x, z: s.z + 40, hx: HWY_HALF, hz: STREET_HALF, back: 1.6 },
];

/** Les feux de la ville `s` : un par sens d'arrivée, à droite de la chaussée. { x, z, dx, dz (sens de circulation), ns } */
export function lightPoles(s) {
  const out = [];
  for (const j of junctions(s)) {
    for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const ns = dx === 0, own = ns ? j.hx : j.hz, cross = ns ? j.hz : j.hx;       // demi-largeur de sa voie / de la voie croisée
      const before = cross + j.back, side = own + 1.0;
      out.push({ x: j.x - dx * before - dz * side, z: j.z - dz * before + dx * side, dx, dz, ns, jx: j.x, jz: j.z });
    }
  }
  return out;
}

/** 'green' | 'amber' | 'red' pour l'axe nord-sud (ns = true) ou est-ouest, à l'instant t. */
export function phase(ns, t) {
  let u = t % PERIOD;
  if (!ns) u = (u + PERIOD / 2) % PERIOD;
  return u < 9 ? 'green' : u < 11 ? 'amber' : 'red';
}
export const lightState = (dx, dz, t = clock) => phase(Math.abs(dz) > Math.abs(dx), t);

const poleCache = new Map();                                                     // poteaux par ville (évite de les recalculer à chaque image)
/** Distance (m) jusqu'au feu non vert devant un véhicule placé en (x, z) et roulant vers (hx, hz) ; Infinity s'il peut passer. */
export function redAhead(x, z, hx, hz, speed = 0) {
  const s = settlementNear(x, z);
  if (!s || s.kind !== 'city') return Infinity;
  const key = s.x + ',' + s.z;
  let poles = poleCache.get(key);
  if (!poles) poleCache.set(key, poles = lightPoles(s));
  let best = Infinity;
  for (const p of poles) {
    if (p.dx * hx + p.dz * hz < 0.9) continue;
    const f = (p.x - x) * p.dx + (p.z - z) * p.dz, lat = Math.abs((p.x - x) * p.dz - (p.z - z) * p.dx);
    if (f < 1.5 || f > 45 || f >= best || lat > 10) continue;                     // déjà engagé, trop loin, ou feu d'une autre rue
    const state = lightState(p.dx, p.dz);
    if (state === 'green' || (state === 'amber' && f < speed * 0.9)) continue;    // orange trop près pour freiner : on passe
    best = f;
  }
  return best;
}

const COLORS = { red: [[1, 0.12, 0.08], [0.16, 0.03, 0.02]], amber: [[1, 0.65, 0.05], [0.16, 0.1, 0.02]], green: [[0.1, 1, 0.35], [0.02, 0.15, 0.06]] };
const HEIGHT = { red: 4.22, amber: 3.9, green: 3.58 };

export function createCityLights(ctx, { material }) {
  const THREE = ctx.THREE, group = new THREE.Group(); group.name = 'city-lights'; group.visible = false;
  let city = null, timer = 0, meshes = null;
  const lamps = [];                                                              // { mat, ns, color }

  function mesh(t, mat, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(t.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(t.col, 3));
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = false; group.add(m); return m;
  }
  function build(s) {
    if (meshes) meshes.forEach((m) => { group.remove(m); m.geometry.dispose(); });
    meshes = []; lamps.forEach((l) => l.mat.dispose()); lamps.length = 0;
    const poles = lightPoles(s), dark = lin(0x25282c), metal = lin(0x3a3f45);
    meshes.push(mesh(template((b) => {
      for (const p of poles) {
        const x = p.x - s.x, z = p.z - s.z, w = p.ns ? 0.46 : 0.3, d = p.ns ? 0.3 : 0.46;
        box(b, x, 0, z, 0.16, 3.35, 0.16, metal);
        box(b, x, 3.35, z, w, 1.1, d, dark);
      }
    }), material, 'city-lights:poles'));
    for (const ns of [true, false]) for (const color of ['red', 'amber', 'green']) {
      const t = template((b) => {
        for (const p of poles) {
          if (p.ns !== ns) continue;
          const x = p.x - s.x - p.dx * 0.17, z = p.z - s.z - p.dz * 0.17, y = HEIGHT[color];     // face tournée vers le conducteur
          box(b, x, y - 0.12, z, ns ? 0.24 : 0.06, 0.24, ns ? 0.06 : 0.24, [1, 1, 1]);
        }
      });
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      meshes.push(mesh(t, mat, 'city-lights:' + (ns ? 'ns-' : 'ew-') + color)); lamps.push({ mat, ns, color, on: null });
    }
  }
  ctx.scene.add(group);
  return {
    update(dt, cam) {
      clock += dt;
      const o = ctx.origin && ctx.origin.toWorld ? ctx.origin.toWorld(0, 0) : { x: 0, z: 0 };
      if ((timer -= dt) <= 0) {
        timer = 0.7;
        const s = settlementNear(cam.x + o.x, cam.z + o.z);
        const near = s && s.kind === 'city' && Math.hypot(cam.x + o.x - s.x, cam.z + o.z - s.z) < SHOW ? s : null;
        if (near && near !== city) { city = near; build(city); }
        group.visible = !!near;
      }
      if (!group.visible) return;
      group.position.set(city.x - o.x, city.h, city.z - o.z);
      for (const l of lamps) {
        const on = phase(l.ns, clock) === l.color;
        if (on === l.on) continue;
        l.on = on; const c = COLORS[l.color][on ? 0 : 1]; l.mat.color.setRGB(c[0], c[1], c[2]);
      }
    },
    dispose() { ctx.scene.remove(group); if (meshes) meshes.forEach((m) => m.geometry.dispose()); lamps.forEach((l) => l.mat.dispose()); },
  };
}
