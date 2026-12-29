// createCreature : assemble un modèle (géométries partagées entre toutes les instances d'un même type/style/variante,
// UN matériau partagé) et l'anime par code : marche (trot, galop, bipède, oiseau, rampant), vol, nage, respiration au repos,
// tête qui cherche, brouter, queue en retard, levée de patte. Aucun fichier d'animation, aucun son, aucune dépendance.
// Repère : avant = −Z, Y haut, origine au sol au centre de l'animal (contrat : mètres, secondes, radians).
// Mode « sans maillage » (options._noMesh) : la hiérarchie existe et s'anime mais ne dessine rien ; crowd.js lit
// `parts` (objet + géométrie partagée) pour dessiner des centaines d'instances en quelques appels de rendu.
import { bakeParts, mergeBaked, TAU } from './geo.js';
import { makeFlex, applyFlex, strikePose } from './flex.js';
import { woundLevel, makeHpBar, makeAlphaRing } from './wounds.js';
import { buildZones } from './combat.js';
import { createGlbCreature, staticDef } from './glb.js';
import { batchRigidMeshes } from '../render/index.js';     // pièces rigides → un SkinnedMesh (agent 9) : 1 appel de rendu par créature au lieu de 5 à 12
import { resolveType, META } from './registry.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapA = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const caches = new WeakMap();          // THREE → { mat, baked: Map }

function env(THREE) {
  let e = caches.get(THREE);
  if (!e) { e = { mat: new THREE.MeshLambertMaterial({ vertexColors: true }), unlit: new THREE.MeshBasicMaterial({ vertexColors: true }), baked: new Map() }; caches.set(THREE, e); }
  return e;
}
/** Matériau partagé (utile pour les foules instanciées). */
export function sharedMaterial(THREE, unlit) { const e = env(THREE); return unlit ? e.unlit : e.mat; }   // unlit : couleurs pures, sans éclairage (lucioles qui brillent la nuit)

/** Cuit (une seule fois par type/style/variante) les géométries d'un modèle. */
function bakeModel(THREE, id, style, variant) {
  const e = env(THREE), key = id + '|' + style + '|' + variant;
  let m = e.baked.get(key);
  if (m) return m;
  if (META[id].glbStatic) {                                       // modèle de la bibliothèque sans squelette : maillage fondu, animé par code
    const st = staticDef(THREE, id);
    m = { def: st.def, body: st.geo, head: null, tail: null, limbs: st.limbGeos, tris: st.tris, lodGeo: st.lodGeo };
    e.baked.set(key, m); return m;
  }
  const def = META[id].build(variant);
  const unit = Math.max(0.035, def.height / 15);                  // pas des blocs en style voxel
  const bake = (parts) => bakeParts(THREE, parts, style, unit);
  m = { def, body: bake(def.body), head: def.head ? bake(def.head.parts) : null, tail: def.tail ? bake(def.tail.parts) : null, limbs: def.limbs.map((l) => bake(l.parts)), tris: 0 };
  for (const g of [m.body, m.head, m.tail, ...m.limbs]) if (g) m.tris += g.attributes.position.count / 3;
  e.baked.set(key, m);
  return m;
}

/** Nombre de modèles (type × style × variante) cuits jusqu'ici : le chargement est PARESSEUX, rien n'est cuit avant le premier usage. */
export function bakedModels(THREE) { const e = caches.get(THREE); return e ? e.baked.size : 0; }

/** Libère les géométries et le matériau partagés (changement de scène, fin de partie). */
export function disposeCreatureCaches(THREE) {
  const e = caches.get(THREE);
  if (!e) return;
  for (const m of e.baked.values()) for (const g of [m.body, m.head, m.tail, ...m.limbs, m.lod1]) if (g) g.dispose();
  e.mat.dispose(); e.unlit.dispose(); caches.delete(THREE);
}

/**
 * Crée une créature.
 *   createCreature('deer', { style: 'lowpoly', variant: 0 })               (THREE global, ou options.THREE)
 *   createCreature(ctx, 'deer', { style: 'voxel' })                         (forme « contrat » : ctx.THREE)
 * Options : style 'lowpoly' | 'voxel' · variant (couleur/motif) · scale · shadows (défaut true) · THREE.
 * Vol/nage : `bank` (virage, rad, + = à gauche), `pitch` (+ = nez en haut) et `glide` (0 bat des ailes … 1 plane) sont écrits par le comportement.
 * @returns {{ group, id, name, kind, biomes, style, variant, speed, bank, pitch, glide, info, parts, play, setSpeed, update, face, rebase, dispose }}
 */
export function createCreature(a, b, c) {
  let type, opts;
  if (typeof a === 'string') { type = a; opts = b || {}; } else { type = b; opts = Object.assign({ THREE: a && a.THREE }, c || {}); }
  const THREE = opts.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined);
  if (!THREE) throw new Error('createCreature : THREE introuvable (passe { THREE } ou charge three.min.js avant)');
  const id = resolveType(type);
  if (!id) throw new Error('createCreature : type inconnu « ' + type + ' » (voir listCreatures())');
  const style = opts.style === 'voxel' ? 'voxel' : 'lowpoly', meta = META[id];
  if (meta.glb && !meta.glbStatic) return createGlbCreature(THREE, id, opts);       // animal de la bibliothèque (modèle GLB animé, chargé à la demande)
  const variant = (opts.variant | 0) % meta.variants, noMesh = !!opts._noMesh;
  const baked = bakeModel(THREE, id, style, variant), def = baked.def, mat = sharedMaterial(THREE, meta.unlit);
  const scale = (opts.scale === undefined ? 1 : opts.scale) * (meta.scale || 1), shadows = opts.shadows !== false;
  const parts = [];                                               // { obj, geo } : de quoi dessiner sans scène

  const group = new THREE.Group(); group.name = 'creature:' + id;
  const model = new THREE.Group(); model.scale.setScalar(scale); group.add(model);
  const rig = new THREE.Group(); rig.position.y = def.baseY; rig.rotation.z = def.roll; model.add(rig);
  let upper = null;
  if (def.upper) { upper = new THREE.Group(); upper.position.set(def.upper.pivot[0], def.upper.pivot[1], def.upper.pivot[2]); upper.rotation.x = def.upper.pitch; rig.add(upper); }
  const host = upper || rig;
  const meshes = [];                                             // maillages à masquer quand le niveau de détail change
  const mesh = (geo, parent, pivot) => {
    const p = new THREE.Group(); if (pivot) p.position.set(pivot[0], pivot[1], pivot[2]);
    parts.push({ obj: p, geo });
    if (!noMesh) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadows; p.add(m); meshes.push(m); }
    parent.add(p); return p;
  };
  parts.push({ obj: host, geo: baked.body });
  if (!noMesh) { const bm = new THREE.Mesh(baked.body, mat); bm.castShadow = shadows; host.add(bm); meshes.push(bm); }
  const head = baked.head ? mesh(baked.head, host, def.head.pivot) : null;
  const tail = baked.tail ? mesh(baked.tail, host, def.tail.pivot) : null;
  const hb = def.head ? def.head.base : null;
  if (head && hb) head.rotation.set(hb.x, hb.y, hb.z);
  const limbs = def.limbs.map((l, i) => ({ l, o: mesh(baked.limbs[i], l.up ? host : rig, l.pivot), sg: l.sg === undefined ? 1 : l.sg }));
  if ((opts._lod || opts.lod) && !baked.lod1) {                                // niveau de détail lointain : tout le modèle, pose de repos, un seul maillage
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
    baked.lod1 = mergeBaked(THREE, parts.map((p) => ({ geo: p.geo, m: new THREE.Matrix4().multiplyMatrices(inv, p.obj.matrixWorld) })));
    if (baked.lodGeo) { baked.lod1.dispose(); baked.lod1 = baked.lodGeo; }         // modèle sans squelette : maillage allégé calculé au chargement (decimateGeo)
    baked.lod1Tris = baked.lod1.attributes.position.count / 3;
  }
  model.updateMatrix();
  let lodObj = null;                                              // créature individuelle avec `lod: true` : version fusionnée (1 appel) pour la distance
  if (opts.lod && !noMesh) { lodObj = new THREE.Mesh(baked.lod1, mat); lodObj.visible = false; model.add(lodObj); }
  if (!baked.zones) baked.zones = buildZones(def, meta.hit);
  const detachables = [];                                         // têtes, queues, membres arrachables (gore)
  const headObj = baked.head ? parts[1].obj : null;
  const headY = def.head ? def.head.pivot[1] : 0, headZ = def.head ? def.head.pivot[2] : 0;
  const drop = headY * 0.42;                                      // de combien la tête descend pour brouter

  const g = def.gait, k = g.kind, seed = Math.random() * TAU, isQuad = def.rig === 'quad';
  let cycle = seed, amp = 0, t = seed * 3, fl = seed, sw = seed;  // phase de marche · amplitude · temps · battement · nage
  let lk = 0, lyaw = 0, al = 0;                                    // regard (poids, angle lissé) · alerte lissée
  let hGone = false, tGone = false, batch = null;                                // tête / queue arrachées
  let bk = 0, pt = 0, gr = 0, grT = 3 + Math.random() * 6, grD = 0; // virage · tangage · brouter (progression, minuteur, durée)

  const dRoll = def.deathRoll !== undefined ? def.deathRoll : k === 'crawl' ? Math.PI : (k === 'fly' || k === 'swim') ? 3 : 1.5;
  const dLift = def.deathLift !== undefined ? def.deathLift : k === 'crawl' ? def.height * 0.95 : (k === 'fly' || k === 'swim') ? 0 : def.height * 0.1;
  const corpse = meta.corpse;
  function deadStep(dt) {                                         // s'effondrer, rester, rétrécir puis disparaître
    C.deadT += dt;
    const fp = Math.min(1, C.deadT / 0.55), e = fp * fp * (3 - 2 * fp);
    rig.rotation.set(0, 0, def.roll + C.fallSide * dRoll * e); rig.position.y = def.baseY + dLift * e; rig.scale.y = 1;
    if (upper) upper.rotation.set(def.upper.pitch + 0.45 * e, 0, 0);
    for (let i = 0; i < limbs.length; i++) {
      const L = limbs[i], o = L.o.rotation; o.set(0, 0, 0);
      if (L.gone) { L.o.scale.set(0, 0, 0); continue; }
      L.o.scale.set(1, 1, 1);
      if (L.l.role === 'arm') o.z = L.sg * 0.5 * e; else if (L.l.ax === 'y') o.z = L.sg * 0.95 * e; else if (L.l.role === 'wing') o.z = L.sg * 0.15; else o.x = (i % 2 ? 1 : -1) * 0.35 * e;
    }
    if (head) { head.rotation.set(hb.x - 0.5 * e, 0, hb.z); head.position.y = headY; if (hGone) head.scale.set(0, 0, 0); }
    if (tail) { tail.rotation.set(0.2 * e, 0, 0); if (tGone) tail.scale.set(0, 0, 0); }
    if (C.deadT > corpse - 1.5) { const sh = clamp((corpse - C.deadT) / 1.5, 0, 1); model.scale.setScalar(scale * sh); model.updateMatrix(); }
    if (C.deadT > corpse) C.removable = true;
  }

  // modèles sans squelette ni pattes découpées (dinosaures) : géométrie propre à la créature, déformée (queue, morsure) quand on la voit de près
  let flexMesh = null, flexData = null, strikeT = -1, strikeW = 0.6, viewDist = 0, flexTick = 0;
  const canFlex = !noMesh && meta.glbStatic && !limbs.length;
  function flexStep(dt, sp, moving) {
    if (strikeT >= 0) strikeT += dt;
    let pose = strikeT >= 0 ? strikePose(strikeT, strikeW) : null; if (strikeT >= 0 && !pose) strikeT = -1;
    // budget : de près à chaque image ; au-delà de 30 m une image sur deux ; au-delà de 60 m la pose reste figée (sauf pendant une attaque)
    if (!pose && flexMesh && (viewDist > 60 || (viewDist > 30 && (flexTick++ & 1)))) return;
    if (!flexMesh) {
      const src = meshes.find((m) => m.geometry === baked.body); if (!src) return;
      if (!baked.flex) baked.flex = makeFlex(baked.body.attributes.position.array);
      flexData = baked.flex; src.geometry = baked.body.clone(); src.geometry.userData = {}; flexMesh = src;
    }
    const tailYaw = (moving ? Math.sin(cycle - 0.9) * 0.16 : 0) + Math.sin(t * 1.3 + seed) * 0.09;
    const head = pose ? pose.pitch : Math.sin(t * 0.8 + seed) * 0.04 - woundLevel(C.hp, C.maxHp) * 0.16, reach = pose ? pose.reach * flexData.headLen * 0.12 : 0;
    const g2 = flexMesh.geometry, P2 = g2.attributes.position, N2 = g2.attributes.normal;
    applyFlex(flexData, baked.body.attributes.position.array, baked.body.attributes.normal.array, P2.array, N2.array, head, reach, tailYaw);
    P2.needsUpdate = true; N2.needsUpdate = true;
  }

  // blessures visibles (monstres) : boiterie à partir de 50 % de vie, barre de vie au-dessus des gros dès le premier coup
  let hpBar = null, hpShown = -1, ring = null;
  function woundStep() {
    const w = woundLevel(C.hp, C.maxHp);
    if ((meta.kind !== 'monster' && meta.kind !== 'spider') || Math.max(C.info.length, C.info.height) < 3) return;              // « gros » : long OU haut
    const r = C.dead ? 0 : C.hp / C.maxHp;
    if (C.rare) { if (!ring) { ring = makeAlphaRing(THREE, Math.max(2.6, C.info.radius * 1.4)); group.add(ring.mesh); } ring.mesh.visible = r > 0; }
    if (r > 0 && (r < 0.999 || C.rare) && !hpBar) { hpBar = makeHpBar(THREE, Math.min(7, Math.max(2, Math.max(C.info.length, C.info.height) * 0.35)) * (C.rare ? 1.35 : 1), C.rare); hpBar.group.position.y = Math.max(C.info.height * 1.15 + 0.4, C.info.height + 2.6); group.add(hpBar.group); }   // au-dessus des étiquettes de nom des jeux (hauteur + 1,2)
    if (hpBar) { hpBar.group.visible = r > 0 && (r < 0.999 || C.rare); if (hpBar.group.visible && r !== hpShown) { hpShown = r; hpBar.set(r); } }
  }

  // boiterie (réécrite à chaque image sur `model` et sur la première patte) : un pas sur deux le nez plonge et le corps roule ; une patte reste repliée
  let limping = false;
  function limp(moving) {
    const w = woundLevel(C.hp, C.maxHp);
    if (w <= 0) { if (limping) { model.rotation.x = 0; model.rotation.z = 0; model.position.y = 0; limping = false; } return; }
    limping = true;
    const k = moving ? Math.pow(Math.max(0, Math.sin(cycle)), 2) : 0;
    model.rotation.x = -w * (0.035 + k * 0.13); model.rotation.z = w * (0.03 + k * 0.2); model.position.y = -w * k * C.info.length * 0.02;
    const bad = limbs.find((L) => L.l.role === 'leg' && !L.gone);
    if (bad) { bad.o.rotation.x = bad.o.rotation.x * (1 - 0.8 * w) - 0.55 * w; bad.o.scale.y *= 1 - 0.22 * w; }
  }

  const C = {
    group, model, lod1: baked.lod1 || null, lod1Tris: baked.lod1Tris || 0, id, name: meta.name, kind: meta.kind, look: null, alert: 0,
    zones: baked.zones, hp: meta.hp, maxHp: meta.hp, dead: false, deadT: 0, removable: false, hurt: 0, fallSide: 1, resist: meta.resist, mass: meta.mass, blood: meta.blood, hitKind: meta.kind, onDamage: null, onDeath: null, detail: 0,
    biomes: meta.biomes.slice(), style, variant, scale, speed: 0, anim: 'idle', bank: 0, pitch: 0, glide: 0, parts,
    info: { height: def.height * scale, length: def.length * scale, radius: def.radius * scale, triangles: baked.tris | 0, drawCalls: noMesh ? 1 + (head ? 1 : 0) + (tail ? 1 : 0) + limbs.length : 1, walkSpeed: g.walk, runSpeed: g.run },
    /** 'idle' | 'walk' | 'run' (ou { speed } en m/s). La créature ne se déplace pas : le jeu déplace `group`. */
    play(anim, o) {
      C.anim = anim;
      C.speed = o && o.speed !== undefined ? o.speed : anim === 'run' ? g.run : anim === 'walk' ? g.walk : 0;
    },
    /** Regarde un point du monde (la tête tourne, ±63°, avec un poids w 0–1) ; lookOff() pour arrêter. Le corps, lui, se tourne via group.rotation.y. */
    lookAt(x, z, w) { if (!C.look) C.look = { x, z, w: 1 }; C.look.x = x; C.look.z = z; C.look.w = w === undefined ? 1 : w; },
    lookOff() { C.look = null; },
    /** Dégâts : retire des points de vie, secoue la bête ; retourne true si elle meurt. info : { kind, zone, point, dir, from }. */
    damage(amount, info) {
      if (C.dead || amount <= 0) return false;
      C.hp -= amount; C.hurt = 1;
      if (C.onDamage) C.onDamage(amount, info || null);
      if (C.hp <= 0) { C.kill(info); return true; }
      return false;
    },
    /** Mort : la bête s'effondre (animation), reste `corpse` secondes puis `removable` passe à true (le jeu ou wildlife/threats la retire). */
    kill(info) {
      if (C.dead) return;
      C.dead = true; C.hp = 0; C.deadT = 0; C.speed = 0; C.alert = 0; C.look = null; C.anim = 'dead';
      if (ring) ring.mesh.visible = false; if (hpBar) hpBar.group.visible = false;                        // les marques disparaissent avec la vie
      C.fallSide = info && info.dir ? (info.dir.x * Math.cos(group.rotation.y) - info.dir.z * Math.sin(group.rotation.y) >= 0 ? -1 : 1) : (Math.random() < 0.5 ? -1 : 1);
      if (C.detail !== 0) C.setDetail(0);
      if (C.onDeath) C.onDeath(info || null);
    },
    /** Arrache une partie (tête, queue ou membre, par index dans detachables()) : renvoie { name, geo, matrix (monde) } pour le gore, ou null. */
    detach(idx) {
      if (!detachables.length) return null;
      let d = idx === undefined ? null : detachables[idx];
      if (!d) { const free = detachables.filter((q) => !q.gone); if (!free.length) return null; d = free[(Math.random() * free.length) | 0]; }
      if (d.gone) return null;
      group.updateMatrixWorld(true);
      const m = new THREE.Matrix4().copy(d.obj.matrixWorld); d.gone = true; if (d.name === 'head') hGone = true; if (d.name === 'tail') tGone = true;
      d.obj.scale.set(0, 0, 0);
      return { name: d.name, geo: d.geo, matrix: m };
    },
    detachables() { return detachables.map((q) => ({ name: q.name, gone: q.gone })); },
    /** Niveau de détail d'une créature individuelle (créée avec `lod: true`) : 0 complet animé, 1 fusionné fixe (1 appel), −1 masqué. */
    setDetail(level) {
      if (noMesh || !lodObj || level === C.detail) return;
      C.detail = level; if (batch) { for (const s of batch.skinned) s.visible = level === 0; } else for (let i = 0; i < meshes.length; i++) meshes[i].visible = level === 0;   // lot rigide : les pièces d'origine sont les os, jamais visibles
      lodObj.visible = level === 1;
    },
    /** Choisit le niveau selon la distance (m) : complet sous `near`, fusionné jusqu'à `far`, masqué au-delà ; une morte reste complète. */
    detailByDistance(d, near, far) {
      viewDist = d; const Lm = def.length * scale, n = near === undefined ? Math.max(70, Lm * 6) : near, f = far === undefined ? Math.max(260, Lm * 22) : far;   // un grand dinosaure garde son détail plus loin
      C.setDetail(C.dead ? 0 : d < (C.detail === 0 ? n * 1.12 : n) ? 0 : d < f ? 1 : -1);
    },
    /** Morsure / coup de tête (modèles sans squelette) : la tête s'arme pendant `windup` secondes puis frappe. Sans effet sur les autres créatures. */
    strike(windup) { if (canFlex) { strikeT = 0; strikeW = Math.max(0.1, windup || 0.6); } },
    setSpeed(v) { C.speed = v; C.anim = v < 0.05 ? 'idle' : v > g.walk * 1.6 ? 'run' : 'walk'; },
    /** Tourne vers une direction monde (dx, dz) : l'avant du modèle est −Z. */
    face(dx, dz) { group.rotation.y = Math.atan2(-dx, -dz); },
    /** Origine flottante : à appeler avec le dx, dz de l'événement world:rebase. */
    rebase(dx, dz) { group.position.x -= dx; group.position.z -= dz; },
    update(dt) {
      if (C.detail !== 0) return;                                 // niveau de détail fusionné ou masqué : pas d'animation
      if (C.dead) { deadStep(dt); return; }
      t += dt;
      const sp = C.speed, moving = sp > 0.05, flying = k === 'fly', swimming = k === 'swim';
      if (moving && !flying && !swimming) cycle += dt * (sp / g.stride) * TAU;
      amp += ((moving ? clamp(0.5 + 0.5 * sp / g.run, 0.5, 1.15) : 0) - amp) * Math.min(1, dt * 8);
      al += (C.alert - al) * Math.min(1, dt * 5);                  // alerte : tête haute, immobile, sans balancement
      const A = amp, idle = (1 - Math.min(1, A * 1.5)) * (1 - al * 0.7), ph = cycle, bob = g.bob * A;
      const gal = isQuad && k === 'trot' ? clamp((sp - g.walk * 1.8) / (g.run - g.walk * 1.8 + 1e-3), 0, 1) : 0;   // trot → galop
      const wk = isQuad && k === 'trot' ? 1 - clamp((sp - g.walk * 1.05) / (g.walk * 0.8 + 1e-3), 0, 1) : 0;   // 1 = allure de pas
      const e = Math.min(1, dt * 6); bk += (C.bank - bk) * e; pt += (C.pitch - pt) * e;
      if (canFlex) flexStep(dt, sp, moving);
      woundStep();
      if (flying) fl += dt * g.flap * (1 - 0.8 * C.glide);
      if (swimming) sw += dt * (2.2 + sp * 2.6);

      for (let i = 0; i < limbs.length; i++) {                      // membres
        const L = limbs[i], l = L.l, o = L.o.rotation, role = l.role;
        o.set(0, 0, 0);
        if (L.gone) { L.o.scale.set(0, 0, 0); continue; }
        if (role === 'wing') { o.z = L.sg * (0.12 + C.glide * 0.1 + Math.sin(fl) * l.amp * (1 - 0.88 * C.glide)); o.x = Math.cos(fl) * 0.14 * (1 - C.glide); continue; }
        if (role === 'fin') { o.z = L.sg * (0.3 + Math.sin(sw * 0.8 + L.sg) * 0.3); continue; }
        let phs = l.ph;                                         // pas (4 temps) → trot (diagonales) → galop (paires), selon la vitesse
        if (wk > 0 && l.wph !== undefined) phs = l.ph + (l.wph - l.ph) * wk;
        if (gal > 0 && l.front !== undefined) phs += ((l.front ? 0 : 0.9) - phs) * gal;
        const th = ph + phs, s = Math.sin(th);
        if (role === 'claw') o.y = L.sg * (s * l.amp * A + Math.sin(t * 1.7 + l.ph) * 0.07);
        else if (l.ax === 'y') { o.y = L.sg * s * l.amp * A; o.z = L.sg * Math.max(0, Math.cos(th)) * (l.lift || 0) * A; }
        else {
          o.x = s * l.amp * A * (1 + 0.35 * gal - 0.2 * wk);
          if (role === 'arm') o.z = L.sg * (0.04 + Math.sin(t * 1.8) * 0.02 * idle);
          else if (role === 'leg') L.o.scale.y = 1 - (k === 'biped' ? 0.1 : 0.15) * A * Math.max(0, Math.cos(th));   // la patte se replie en avançant
        }
      }

      let pitch = 0;                                                // tangage du corps (pour que la tête le compense)
      rig.scale.y = 1 + Math.sin(t * 2.2) * 0.012 * idle - C.hurt * 0.07;   // respiration ; coup reçu : la bête se tasse
      C.hurt = C.hurt > 0 ? Math.max(0, C.hurt - dt * 5) : 0;
      if (flying) {
        rig.position.y = def.baseY + Math.sin(fl) * g.bob; rig.rotation.z = bk; rig.rotation.x = pt; pitch = pt;
      } else if (swimming) {
        const sa = 0.18 + 0.32 * clamp(sp / g.run, 0, 1);
        rig.rotation.y = Math.sin(sw - 1.1) * sa * 0.3; rig.rotation.z = bk; rig.rotation.x = pt;
      } else if (k === 'sway' || k === 'hop') {                     // modèle sans pattes séparées (ferme, dinosaures) : on se dandine, on bondit
        const hopping = k === 'hop';
        rig.position.y = def.baseY + (hopping ? Math.max(0, Math.sin(ph)) * bob * 3 : Math.abs(Math.sin(ph)) * bob);
        rig.rotation.z = Math.sin(ph) * g.sway * A * (hopping ? 0.3 : 1); pitch = rig.rotation.x = (hopping ? Math.cos(ph) * 0.2 : Math.sin(ph * 2) * 0.04) * A;
      } else if (k === 'bound') {                                   // lièvre : bonds
        rig.position.y = def.baseY + Math.max(0, Math.sin(ph)) * bob * 3.5; pitch = rig.rotation.x = Math.cos(ph) * 0.22 * A;
      } else if (k === 'biped') {
        rig.position.y = def.baseY + Math.abs(Math.cos(ph)) * bob;
        if (upper) { upper.rotation.y = Math.sin(ph) * 0.1 * A; upper.rotation.z = Math.sin(ph) * 0.04 * A; upper.rotation.x = def.upper.pitch + Math.sin(t * 1.4) * 0.02 * idle + Math.sin(ph * 2) * 0.02 * A; }
      } else if (k === 'crawl') {
        rig.position.y = def.baseY + Math.abs(Math.sin(ph * 2)) * bob; rig.rotation.y = Math.sin(ph) * 0.06 * A;
      } else {                                                      // trot, galop, oiseau
        rig.position.y = def.baseY + (Math.abs(Math.cos(ph)) * (1 - gal) + Math.max(0, Math.sin(ph)) * 2.5 * gal) * bob;
        pitch = rig.rotation.x = Math.sin(ph * 2) * 0.015 * A * (1 - gal) + Math.cos(ph) * 0.1 * gal * A;
        rig.rotation.z = def.roll + Math.sin(ph) * 0.02 * A * (1 - gal) + bk * 0.35;   // le poids passe d'un côté à l'autre ; le corps se penche dans les virages
      }

      if (head) {
        if (meta.graze && idle > 0.9 && al < 0.2) {                             // au repos, de temps en temps, on broute
          grT -= dt;
          if (grT <= 0) { if (grD <= 0) { grD = 2.5 + Math.random() * 2.5; grT = grD; } else { grD = 0; grT = 6 + Math.random() * 8; } }
        } else if (grD > 0) { grD = 0; grT = 6; }
        gr += ((grD > 0 ? 1 : 0) - gr) * Math.min(1, dt * 2.5);
        head.rotation.x = hb.x - pitch * 0.8 - gr * 0.85 + (k === 'bound' ? -Math.cos(ph) * 0.12 * A : Math.sin(ph * 2) * 0.05 * A) + Math.sin(t * 0.9) * 0.03 * idle;
        const lw = C.look ? C.look.w : 0;
        lk += (lw - lk) * Math.min(1, dt * 4);
        if (C.look) lyaw += (clamp(wrapA(Math.atan2(-(C.look.x - group.position.x), -(C.look.z - group.position.z)) - group.rotation.y), -1.1, 1.1) - lyaw) * Math.min(1, dt * 6);
        else lyaw -= lyaw * Math.min(1, dt * 4);
        head.rotation.y = hb.y + Math.sin(t * 0.55 + seed) * 0.2 * idle * (1 - gr) * (1 - lk) + lyaw * lk; head.rotation.z = hb.z;
        head.rotation.x += al * 0.22 - C.hurt * 0.35;
        if (hGone) head.scale.set(0, 0, 0);
        head.position.y = headY - gr * drop;
        if (k === 'bird') head.position.z = headZ + Math.sin(ph) * 0.045 * A;       // le pigeon avance la tête à chaque pas
        else if (id === 'spider') head.rotation.x += Math.sin(t * 6) * 0.04 * idle;  // mandibules qui frémissent
      }
      if (tail) {
        if (swimming) { const sa = 0.18 + 0.32 * clamp(sp / g.run, 0, 1); tail.rotation.y = Math.sin(sw) * sa * 1.6; }
        else {
          tail.rotation.y = (k === 'crawl' ? -Math.sin(ph) * 0.18 * A : Math.sin(ph * 2 - 0.9) * 0.25 * A) + Math.sin(t * 2.4 + seed) * 0.12 * idle;
          tail.rotation.x = flying ? Math.sin(fl + 1) * 0.12 + pt * 0.3 : Math.sin(ph * 2 - 1.2) * 0.1 * A ;   // secondaire : la queue traîne derrière le corps
          if (id === 'scorpion') tail.rotation.x = Math.sin(t * 2) * 0.1 - 0.05;
        }
        if (tGone) tail.scale.set(0, 0, 0);
      }
      limp(moving);
    },
    dispose() { if (ring) { ring.dispose(); group.remove(ring.mesh); ring = null; } if (hpBar) { hpBar.dispose(); group.remove(hpBar.group); hpBar = null; } if (flexMesh) { flexMesh.geometry.dispose(); flexMesh = null; } if (batch) batch.dispose(); if (group.parent) group.parent.remove(group); },
  };
  if (head) detachables.push({ name: 'head', obj: head, geo: baked.head, gone: false });
  if (tail) detachables.push({ name: 'tail', obj: tail, geo: baked.tail, gone: false });
  limbs.forEach((L, i) => { const q = { name: 'limb' + i, obj: L.o, geo: baked.limbs[i], gone: false }; Object.defineProperty(L, 'gone', { get: () => q.gone }); detachables.push(q); });
  // une créature = 1 appel de rendu : les pièces rigides deviennent un SkinnedMesh (l'animation par code continue de piloter les pièces d'origine, qui servent d'os)
  if (!noMesh && opts.batch !== false && limbs.length) batch = batchRigidMeshes(THREE, group, { name: 'creature-skin', cacheKey: id + '|' + style + '|' + variant + '|' + scale.toFixed(3) });
  C.update(0);
  return C;
}
