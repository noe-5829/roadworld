// createCreature : assemble un modèle (géométries partagées entre toutes les instances d'un même type/style/variante,
// UN matériau partagé) et l'anime par code : marche (trot, bond, bipède, oiseau, rampant), respiration au repos,
// tête, queue, abdomen. Aucun fichier d'animation, aucun son, aucune dépendance.
// Repère : avant = −Z, Y haut, origine au sol au centre de l'animal (contrat : mètres, secondes, radians).
import { bakeParts, TAU } from './geo.js';
import { resolveType, META } from './registry.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const caches = new WeakMap();          // THREE → { mat, baked: Map }

function env(THREE) {
  let e = caches.get(THREE);
  if (!e) { e = { mat: new THREE.MeshLambertMaterial({ vertexColors: true }), baked: new Map() }; caches.set(THREE, e); }
  return e;
}

/** Cuit (une seule fois par type/style/variante) les géométries d'un modèle. */
function bakeModel(THREE, id, style, variant) {
  const e = env(THREE), key = id + '|' + style + '|' + variant;
  let m = e.baked.get(key);
  if (m) return m;
  const def = META[id].build(variant);
  const unit = Math.max(0.035, def.height / 15);                  // pas des blocs en style voxel
  const bake = (parts) => bakeParts(THREE, parts, style, unit);
  m = { def, body: bake(def.body), head: def.head ? bake(def.head.parts) : null, tail: def.tail ? bake(def.tail.parts) : null, limbs: def.limbs.map((l) => bake(l.parts)), tris: 0 };
  const geos = [m.body, m.head, m.tail, ...m.limbs];
  for (const g of geos) if (g) m.tris += g.attributes.position.count / 3;
  e.baked.set(key, m);
  return m;
}

/** Libère les géométries et le matériau partagés (changement de scène, fin de partie). */
export function disposeCreatureCaches(THREE) {
  const e = caches.get(THREE);
  if (!e) return;
  for (const m of e.baked.values()) for (const g of [m.body, m.head, m.tail, ...m.limbs]) if (g) g.dispose();
  e.mat.dispose(); caches.delete(THREE);
}

/**
 * Crée une créature.
 *   createCreature('deer', { style: 'lowpoly', variant: 0 })               (THREE global, ou options.THREE)
 *   createCreature(ctx, 'deer', { style: 'voxel' })                         (forme « contrat » : ctx.THREE)
 * Options : style 'lowpoly' | 'voxel' · variant (couleur/motif) · scale · shadows (défaut true) · THREE.
 * @returns {{ group, id, name, kind, biomes, style, variant, speed, info, play, setSpeed, update, face, rebase, dispose }}
 */
export function createCreature(a, b, c) {
  let type, opts;
  if (typeof a === 'string') { type = a; opts = b || {}; } else { type = b; opts = Object.assign({ THREE: a && a.THREE }, c || {}); }
  const THREE = opts.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined);
  if (!THREE) throw new Error('createCreature : THREE introuvable (passe { THREE } ou charge three.min.js avant)');
  const id = resolveType(type);
  if (!id) throw new Error('createCreature : type inconnu « ' + type + ' » (voir listCreatures())');
  const style = opts.style === 'voxel' ? 'voxel' : 'lowpoly', meta = META[id];
  const variant = (opts.variant | 0) % meta.variants;
  const baked = bakeModel(THREE, id, style, variant), def = baked.def, mat = env(THREE).mat;
  const scale = (opts.scale === undefined ? 1 : opts.scale) * (meta.scale || 1), shadows = opts.shadows !== false;

  const group = new THREE.Group(); group.name = 'creature:' + id;
  const model = new THREE.Group(); model.scale.setScalar(scale); group.add(model);
  const rig = new THREE.Group(); rig.position.y = def.baseY; rig.rotation.z = def.roll; model.add(rig);
  let upper = null;
  if (def.upper) { upper = new THREE.Group(); upper.position.set(def.upper.pivot[0], def.upper.pivot[1], def.upper.pivot[2]); upper.rotation.x = def.upper.pitch; rig.add(upper); }
  const host = upper || rig;
  const mesh = (geo, parent, pivot) => {
    const p = new THREE.Group(); if (pivot) p.position.set(pivot[0], pivot[1], pivot[2]);
    const m = new THREE.Mesh(geo, mat); m.castShadow = shadows; p.add(m); parent.add(p); return p;
  };
  const bodyMesh = new THREE.Mesh(baked.body, mat); bodyMesh.castShadow = shadows; host.add(bodyMesh);
  const head = baked.head ? mesh(baked.head, host, def.head.pivot) : null;
  const tail = baked.tail ? mesh(baked.tail, host, def.tail.pivot) : null;
  const hb = def.head ? def.head.base : null;
  if (head && hb) head.rotation.set(hb.x, hb.y, hb.z);
  const limbs = def.limbs.map((l, i) => ({ l, o: mesh(baked.limbs[i], l.up ? host : rig, l.pivot), sg: l.sg === undefined ? 1 : l.sg }));
  const headZ = def.head ? def.head.pivot[2] : 0;

  const g = def.gait, seed = Math.random() * TAU;
  let cycle = seed, amp = 0, t = seed * 3;

  const C = {
    group, id, name: meta.name, kind: meta.kind, biomes: meta.biomes.slice(), style, variant, scale, speed: 0, anim: 'idle',
    info: { height: def.height * scale, length: def.length * scale, radius: def.radius * scale, triangles: baked.tris | 0, drawCalls: 1 + (head ? 1 : 0) + (tail ? 1 : 0) + limbs.length, walkSpeed: g.walk, runSpeed: g.run },
    /** 'idle' | 'walk' | 'run' (ou { speed } en m/s). La créature ne se déplace pas : le jeu déplace `group`. */
    play(anim, o) {
      C.anim = anim;
      C.speed = o && o.speed !== undefined ? o.speed : anim === 'run' ? g.run : anim === 'walk' ? g.walk : 0;
    },
    setSpeed(v) { C.speed = v; C.anim = v < 0.05 ? 'idle' : v > g.walk * 1.6 ? 'run' : 'walk'; },
    /** Tourne vers une direction monde (dx, dz) : l'avant du modèle est −Z. */
    face(dx, dz) { group.rotation.y = Math.atan2(-dx, -dz); },
    /** Origine flottante : à appeler avec le dx, dz de l'événement world:rebase. */
    rebase(dx, dz) { group.position.x -= dx; group.position.z -= dz; },
    update(dt) {
      t += dt;
      const sp = C.speed, moving = sp > 0.05;
      if (moving) cycle += dt * (sp / g.stride) * TAU;
      amp += ((moving ? clamp(0.5 + 0.5 * sp / g.run, 0.5, 1.15) : 0) - amp) * Math.min(1, dt * 8);
      const A = amp, idle = 1 - Math.min(1, A * 1.5), ph = cycle, bob = g.bob * A;
      for (const L of limbs) {                                       // membres : balancier + levée
        const s = Math.sin(ph + L.l.ph), o = L.o.rotation, ax = L.l.ax;
        o.set(0, 0, 0);
        const swing = s * L.l.amp * A;
        if (L.l.role === 'claw') o.y = L.sg * (swing + Math.sin(t * 1.7 + L.l.ph) * 0.07);
        else if (ax === 'y') { o.y = L.sg * swing; o.z = L.sg * Math.max(0, Math.cos(ph + L.l.ph)) * (L.l.lift || 0) * A; }
        else { o.x = swing; if (L.l.role === 'arm') o.z = L.sg * (0.04 + Math.sin(t * 1.8) * 0.02 * idle); }
      }
      const k = g.kind;
      rig.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * idle;            // respiration
      if (k === 'bound') {                                           // lièvre : bonds
        rig.position.y = def.baseY + Math.max(0, Math.sin(ph)) * bob * 3.5; rig.rotation.x = Math.cos(ph) * 0.22 * A;
      } else if (k === 'biped') {
        rig.position.y = def.baseY + Math.abs(Math.cos(ph)) * bob;
        if (upper) { upper.rotation.y = Math.sin(ph) * 0.1 * A; upper.rotation.z = Math.sin(ph) * 0.04 * A; upper.rotation.x = def.upper.pitch + Math.sin(t * 1.4) * 0.02 * idle; }
      } else if (k === 'crawl') {
        rig.position.y = def.baseY + Math.abs(Math.sin(ph * 2)) * bob; rig.rotation.y = Math.sin(ph) * 0.06 * A;
      } else {                                                       // trot, oiseau
        rig.position.y = def.baseY + Math.abs(Math.cos(ph)) * bob; rig.rotation.x = Math.sin(ph * 2) * 0.015 * A;
      }
      if (head) {
        head.rotation.x = hb.x + (k === 'bound' ? -Math.cos(ph) * 0.12 * A : Math.sin(ph * 2) * 0.05 * A) + Math.sin(t * 0.9) * 0.03 * idle;
        head.rotation.y = hb.y + Math.sin(t * 0.55 + seed) * 0.2 * idle; head.rotation.z = hb.z;
        if (k === 'bird') head.position.z = headZ + Math.sin(ph) * 0.045 * A;       // le pigeon avance la tête à chaque pas
        else if (id === 'spider') head.rotation.x += Math.sin(t * 6) * 0.04 * idle;  // mandibules qui frémissent
      }
      if (tail) {
        tail.rotation.y = (k === 'crawl' ? -Math.sin(ph) * 0.18 * A : Math.sin(ph * 2) * 0.25 * A) + Math.sin(t * 2.4 + seed) * 0.12 * idle;
        if (id === 'scorpion') tail.rotation.x = Math.sin(t * 2) * 0.1 - 0.05;
      }
    },
    dispose() { if (group.parent) group.parent.remove(group); },
  };
  C.update(0);
  return C;
}
