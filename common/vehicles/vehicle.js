// createVehicle(ctx, spec) : assemble un véhicule jouable. Contrat §8 :
//   { group, state, hp, step(dt, controls), damage({point, normal, impulse}), dispose() } + ajouts documentés dans AGENT.md.
// Aucun son : ce module n'en joue jamais. Aucun fichier à charger (tout est construit par code) : fonctionne hors connexion.
import { color } from '../core/index.js';
import { createFx } from '../fx/index.js';
import { getTemplate, wheelGeometry, pieceGeometry, resolveSpec } from './build.js';
import { ORIGINALS } from './catalog-voxel.js';
import { sharedMaterials } from './materials.js';
import { createDeformer } from './deform.js';
import { initState, resolvePreset, stepGround, stepHeli } from './physics.js';
import { installDamage } from './damage.js';
import { buildInterior } from './interior.js';
import { vehicleCollisions } from './collisions.js';
import { createWeapon, weaponSystem } from './weapons.js';
import { GLB_ENTRIES, hasGlb, requestGlb } from './glb.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const LAMP = { headOn: 0xfff6d5, headOff: 0xb9b39a, tailOn: 0xd61a1a, tailBrake: 0xff5a44, revOff: 0x35302c, revOn: 0xffffff, sirenA: [0xff3030, 0x5a1414], sirenB: [0x3a5aff, 0x141c5a], dead: 0x181818 };

/**
 * @param {object} ctx
 * @param {{model?:string, style?:'lowpoly'|'voxel', source?:'auto'|'code', color?:number, physics?:'arcade'|'realistic'|'explore'|'goofy', hp?:number, detail?:'high'|'normal'|'low', halos?:boolean, world?:object, fx?:object}} spec
 *  model : identifiant du catalogue (voir listVehicles) ; detail : 'high' pour le véhicule du joueur (creux plus nets), 'low' pour le trafic.
 */
// Ombre simplifiée (demande 9 → 8) : un bloc bas (toute la carrosserie) et un bloc haut (là où elle dépasse à mi-hauteur), 24 triangles.
function shadowGeometry(THREE, layers) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], all = [layers.paint.pos, layers.fixed.pos];
  for (const P of all) for (let i = 0; i < P.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], P[i]); hi[k] = Math.max(hi[k], P[i]); }
  const mid = lo[1] + (hi[1] - lo[1]) * 0.55, a = [1e9, 1e9], c = [-1e9, -1e9];
  for (const P of all) for (let i = 0; i < P.length; i += 3) if (P[i + 1] > mid + 0.1) { a[0] = Math.min(a[0], P[i]); c[0] = Math.max(c[0], P[i]); a[1] = Math.min(a[1], P[i + 2]); c[1] = Math.max(c[1], P[i + 2]); }
  const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed().attributes.position.array;
  const low = box(lo[0] * 0.9, hi[0] * 0.9, lo[1], mid, lo[2] * 0.97, hi[2] * 0.97), up = c[0] > a[0] ? box(a[0], c[0], mid, hi[1], a[1], c[1]) : [];
  const pos = new Float32Array(low.length + up.length); pos.set(low); pos.set(up, low.length);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeBoundingSphere();
  return g;
}

export function createVehicle(ctx, spec = {}) {
  const THREE = ctx.THREE, model = spec.model || 'sedan', tier = spec.tier | 0, rs = resolveSpec(model, tier);
  const style = spec.style || (ORIGINALS[model] ? 'voxel' : 'lowpoly');
  // car scolaire : variante d'apparence du bus, tirée au sort pour le trafic (detail 'low') ou demandée avec spec.variant
  const variant = model !== 'bus' ? null : spec.variant !== undefined ? spec.variant : spec.detail === 'low' && Math.random() < 0.3 ? 'scolaire' : null;
  if (variant) spec = { ...spec, variant };                                                                  // gardée par upgrade()
  const glbId = variant === 'scolaire' ? 'bus_scolaire' : model;
  if (style === 'lowpoly' && spec.source !== 'code' && GLB_ENTRIES[glbId] && !hasGlb(THREE, glbId)) requestGlb(ctx, glbId);   // les prochains véhicules de ce modèle auront le .glb
  const tpl = getTemplate(THREE, model, style, spec.detail || 'normal', spec.source || 'auto', tier, glbId), mats = sharedMaterials(THREE, style), fx = spec.fx || createFx(ctx);
  const hex = spec.color != null ? spec.color : (rs.color ?? 0xcccccc);
  const stats = { ...(rs.stats || { engine: 3, protection: 3, life: 3 }) };
  const R = { ctx, THREE, tpl, fx, mats, style, layerNames: ['paint', 'fixed', 'lamp'], meshes: {}, wheels: [], pieces: [], pieceGeos: [], bits: [], burn: 0, burnT: 0, crashCd: 0, glassState: 'ok', lampCol: {}, lampsForced: false, flame: null, disposed: false, now: 0, turret: 0, interior: null };
  const group = new THREE.Group(); group.name = 'vehicle:' + model; group.rotation.order = 'YXZ';

  // --- trois maillages (carrosserie, éléments fixes, feux) : copies privées des gabarits, déformables ---
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const name of R.layerNames) {
    const L = tpl.layers[name], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(L.pos.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(L.nor.slice(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(name === 'paint' ? new Float32Array(L.count * 3).fill(1) : L.col.slice(), 3));   // la peinture a des couleurs de sommets (blanc) : elles servent aux éraflures
    g.computeBoundingSphere(); g.boundingSphere.radius += 0.6;
    const m = new THREE.Mesh(g, name === 'paint' ? mats.paint(hex, 0) : mats[name]);
    m.castShadow = name === 'paint'; group.add(m); R.meshes[name] = m;
    for (let i = 0; i < L.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], L.pos[i + k]); hi[k] = Math.max(hi[k], L.pos[i + k]); }
  }
  // carrosserie légère tant que rien n'est abîmé (spec.lite:false pour s'en passer). Géométries partagées par tous les véhicules du même gabarit.
  if (tpl.layers.lite && spec.lite !== false) {
    if (!tpl.liteGeos) {
      tpl.liteGeos = {};
      for (const n of ['paint', 'fixed']) {
        const L = tpl.layers.lite[n], g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(L.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(L.nor, 3));
        g.setAttribute('color', new THREE.BufferAttribute(n === 'paint' ? new Float32Array(L.count * 3).fill(1) : L.col, 3));
        g.computeBoundingSphere(); g.userData.shared = true; tpl.liteGeos[n] = g;
      }
    }
    R.lite = {};
    for (const n of ['paint', 'fixed']) { const m = new THREE.Mesh(tpl.liteGeos[n], R.meshes[n].material); m.name = 'lite-' + n; m.raycast = () => {}; group.add(m); R.lite[n] = m; }
  }
  // voitures, camions, bus : des blocs invisibles projettent l'ombre à la place de la carrosserie (spec.shadowProxy:false pour s'en passer)
  if ((rs.kind || 'car') === 'car' && tpl.wheels.length >= 4 && spec.shadowProxy !== false) {
    const g = shadowGeometry(THREE, tpl.layers), m = new THREE.Mesh(g, mats.shadow);
    m.name = 'shadow-proxy'; m.castShadow = true; m.raycast = () => {};       // jamais touché par les tirs ni les clics
    group.add(m); R.shadow = m; R.pieceGeos.push(g); R.meshes.paint.castShadow = false;
  }
  R.maxDepth = clamp(tpl.dims.width * 0.12, 0.1, 0.24);
  R.deformer = createDeformer(R.layerNames.map((n) => R.meshes[n]), { scuff: tpl.glb && !tpl.paintable ? [0, 1] : [0], glass: tpl.layers.fixed.regions.get('glass') || [], maxDepth: R.maxDepth, lo: lo.map((x) => x - 0.03), hi: hi.map((x) => x + 0.03) });

  // --- roues ---
  const ww = rs.wheelW ?? (style === 'voxel' ? 0.34 : 0.3);
  tpl.wheels.forEach(([x, z, front, r], wi) => {
    const pivot = new THREE.Group(); pivot.position.set(x, tpl.wheelY ? tpl.wheelY[wi] : r, z);
    const mesh = new THREE.Mesh(tpl.wheelGeos ? tpl.wheelGeos[wi] : wheelGeometry(THREE, r, ww, style), mats.wheel); pivot.add(mesh); group.add(pivot);
    R.wheels.push({ x, z, r, front: !!front, pivot, mesh, lost: false });
  });
  // --- pièces mobiles (rotor, tourelle…) ---
  for (const p of rs.pieces || []) {
    const g = pieceGeometry(THREE, p), pivot = new THREE.Group(); pivot.position.set(...p.pivot); pivot.add(new THREE.Mesh(g, mats.fixed)); group.add(pivot);
    let disc = null;
    if (p.disc) { const dg = new THREE.CircleGeometry(p.disc, 24); if (p.spin === 'y') dg.rotateX(-Math.PI / 2); else dg.rotateY(Math.PI / 2); disc = new THREE.Mesh(dg, mats.disc); disc.visible = false; disc.renderOrder = 4; pivot.add(disc); R.pieceGeos.push(dg); }
    R.pieces.push({ name: p.name, spin: p.spin, pivot, disc }); R.pieceGeos.push(g);
  }
  // --- ancrage des flammes (sur le capot) ---
  R.hoodAnchor = new THREE.Group(); R.hoodAnchor.position.set(...tpl.hoodAnchor); group.add(R.hoodAnchor); R.hoodExtent = tpl.hoodExtent;

  // --- feux : couleurs de sommets (aucune lumière dynamique) + halos facultatifs (sprites à dégradé radial) ---
  const lampMesh = R.meshes.lamp, lampRegions = tpl.layers.lamp.regions, cc = new THREE.Color();
  function setLamp(tag, h) {
    if (R.lampCol[tag] === h) return; R.lampCol[tag] = h;
    const col = lampMesh.geometry.attributes.color; cc.set(h).convertSRGBToLinear();
    for (const r of lampRegions.get(tag) || []) for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, cc.r, cc.g, cc.b);
    col.needsUpdate = true;
  }
  const halo = (h, size, x, y, z) => {
    let m = mats.halo.get(h); if (!m) mats.halo.set(h, (m = new THREE.SpriteMaterial({ map: fx.halo, color: color(h), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })));
    const sp = new THREE.Sprite(m); sp.scale.set(size, size, 1); sp.position.set(x, y, z); sp.visible = false; group.add(sp); return sp;
  };
  const Lp = tpl.lamps, wantHalos = !!spec.halos, top = tpl.dims.height;
  R.halos = { head: [], tail: [], rev: [], sirenA: null, sirenB: null };
  if (wantHalos) for (const s of (rs.bike ? [0] : [-1, 1])) {
    R.halos.head.push(halo(0xfff2c0, 1.5, s * Lp.lx, Lp.ly, Lp.hz - 0.12)); R.halos.tail.push(halo(0xff2a1a, 0.9, s * Lp.lx, Lp.ly + 0.02, Lp.tz + 0.1)); R.halos.rev.push(halo(0xffffff, 0.7, s * Lp.lx * 0.7, Lp.ly - 0.2, Lp.tz + 0.1));
  }
  if (rs.siren || spec.siren) {
    const zc = tpl.interior.roofZ0 !== undefined ? (tpl.interior.roofZ0 + tpl.interior.roofZ1) / 2 : (tpl.dims.zFront + tpl.dims.zBack) / 2;
    R.halos.sirenA = halo(0xff3030, 1.8, -0.3, top + 0.12, zc); R.halos.sirenB = halo(0x3a5aff, 1.8, 0.3, top + 0.12, zc);
  }

  // --- l'objet véhicule ---
  const P = resolvePreset(spec.physics || 'arcade', rs.handling, stats);
  const v = {
    group, ctx, model, tier: rs.tier ?? 0, name: rs.tierName ? rs.name + ' · ' + rs.tierName : rs.name, rarity: rs.rarity || 'common', kind: rs.kind || 'car', style, spec: rs, stats, color: hex, P, dims: tpl.dims, wheelsInfo: R.wheels,
    state: initState({}), world: spec.world || null, maxHp: spec.hp ?? Math.round((20 + 40 * stats.life) * (P.hpMul || 1) * (spec.durability ?? 1)), hp: 0, destroyed: false, broken: false, options: { breakdown: !!spec.breakdown }, invulnerable: false, damageScale: 1,
    _sx: 1e9, _sz: 1e9, _sn: 99, headlights: false, siren: false, wheelsLost: 0, wheelsFlat: 0, pull: 0, perfK: 1, dent: 0, gx: 0, gz: 0, view: 'exterior', parts: { hood: true, door_l: true, door_r: true, bumper_f: true, bumper_r: true, mirror_l: true, mirror_r: true },
    triangles: tpl.triangles, mass: P.mass, contactDamage: 1, source: tpl.glb ? 'glb' : 'code', paintable: tpl.glb ? tpl.paintable : true,
  };
  v.hp = v.maxHp;
  R.v = v; installDamage(R);
  R.refreshHealth();

  /** Éperonnage entre deux véhicules : chacun encaisse un choc proportionnel à la masse de l'autre (la police, plus lourde et blindée, « fait mal »).
   *  point : lieu du contact (monde) ; normal : de `other` vers ce véhicule ; relSpeed : vitesse relative d'approche (m/s). */
  v.ram = (other, point, normal, relSpeed) => {
    const mul = (me, nx, nz) => { const cm = me.contactMul; if (!cm) return 1; const yaw = me.state.yaw, front = nx * -Math.sin(yaw) + nz * -Math.cos(yaw), lat = Math.abs(nx * Math.cos(yaw) + nz * -Math.sin(yaw)); return front > 0.5 ? cm.front : lat > 0.6 ? cm.side : 1; };   // pointes devant, lames sur les flancs
    const tot = v.mass + other.mass, a = relSpeed * 2 * other.mass / tot * (other.contactDamage || 1) * mul(other, normal.x, normal.z), b = relSpeed * 2 * v.mass / tot * (v.contactDamage || 1) * mul(v, -normal.x, -normal.z);
    v.damage({ point, normal, impulse: a }); other.damage({ point, normal: { x: -normal.x, y: -normal.y, z: -normal.z }, impulse: b });
  };
  /** Évolution : renvoie un NOUVEAU véhicule au look `tier` (même état, même monde, même proportion de PV, même vue) ; l'ancien est supprimé. */
  v.evolve = (t) => {
    const nv = createVehicle(ctx, { ...spec, tier: t, color: undefined, world: v.world, parent: spec.parent });
    Object.assign(nv.state, v.state, { surface: v.state.surface }); nv.place(v.state.x, v.state.z, v.state.yaw, v.state.y);
    nv.hp = Math.max(1, nv.maxHp * (v.hp / v.maxHp)); nv.invulnerable = v.invulnerable; nv.damageScale = v.damageScale; nv.setHeadlights(v.headlights); nv.siren = v.siren;
    const view = v.view; v.dispose(); if (view === 'interior') nv.setView('interior');
    return nv;
  };
  // ---- armes montées (weapons.js) ----
  R.nW = 0; v.weapons = {}; v.contactMul = { front: 1, side: 1, rear: 1 };
  /** Monte une arme : type 'mitrailleuse' | 'roquettes' | 'canon' | 'lames' | 'pointes', { level 1..5, slot }. Remplace celle du même type. */
  v.mountWeapon = (type, o) => { if (v.weapons[type]) v.unmountWeapon(type); const w = createWeapon(ctx, v, type, o); v.weapons[type] = w; R.nW = Object.keys(v.weapons).length; w.applyContact(); return w; };
  v.unmountWeapon = (type) => { const w = v.weapons[type]; if (!w) return false; w.dispose(); delete v.weapons[type]; R.nW = Object.keys(v.weapons).length; v.contactMul.front = 1; v.contactMul.side = 1; for (const o of Object.values(v.weapons)) o.applyContact(); return true; };
  v.weapon = (type) => v.weapons[type] || null;
  v.upgradeWeapon = (type) => (v.weapons[type] ? v.weapons[type].upgrade() : 0);
  v.fire = (type) => (v.weapons[type] ? v.weapons[type].fire() : false);
  v.rearm = () => { for (const w of Object.values(v.weapons)) { w.ammo = w.mag; w.reloading = 0; w.salvo = 0; } };
  // bascule entre la carrosserie légère (intacte) et la fine (dès le premier choc, vitre fêlée, pièce arrachée ou brûlure)
  function syncLite() {
    if (!R.lite) return;
    let intact = !v.destroyed && !v.broken && R.burn === 0 && R.glassState === 'ok' && v.dent === 0 && R.deformer.total === 0;
    for (const tag in v.parts) if (v.parts[tag] === false) intact = false;
    for (const n of ['paint', 'fixed']) {
      const fine = R.meshes[n], light = R.lite[n];
      fine.visible = !intact; light.visible = intact;
      light.material = fine.material; light.castShadow = fine.castShadow; light.receiveShadow = fine.receiveShadow;
    }
  }
  v.setColor = (h) => { v.color = h; R.meshes.paint.material = mats.paint(h, R.burn); syncLite(); };
  v.setHeadlights = (on) => { v.headlights = !!on; };
  v.place = (x, z, yaw = 0, y) => { const s = v.state; s.x = x; s.z = z; s.yaw = yaw; if (y !== undefined) s.y = y; group.position.set(s.x, s.y, s.z); group.rotation.set(0, s.yaw, 0); };
  /** Origine flottante : à appeler quand le jeu décale le monde (ctx.events 'world:rebase'). */
  v.rebase = (dx, dz) => { v.state.x -= dx; v.state.z -= dz; group.position.x -= dx; group.position.z -= dz; for (const b of R.bits) { b.obj.position.x -= dx; b.obj.position.z -= dz; } };

  // --- vue intérieure ---
  Object.defineProperty(v, 'interior', { get() { if (!R.interior) { R.interior = buildInterior(THREE, tpl, style, R.meshes); group.add(R.interior.group); } return R.interior; } });
  /** 'interior' : habitacle propre, pare-brise dégagé, rétroviseur ; 'exterior' : vue normale. Renvoie la vue active. */
  v.setView = (view) => {
    const inside = view === 'interior'; v.view = inside ? 'interior' : 'exterior';
    v.interior.group.visible = inside; fx.setInteriorView(inside);
    for (const k of ['head', 'tail', 'rev']) for (const sp of R.halos[k]) if (inside) sp.visible = false;
    return v.view;
  };
  /** Position et orientation (monde) de la caméra du conducteur. */
  v.getInteriorPose = (outPos, outQuat) => {
    group.updateMatrixWorld(true); const a = v.interior.eyeAnchor; a.getWorldPosition(outPos); group.getWorldQuaternion(outQuat); return outPos;
  };

  // ---- rotation en l'air (cascades) : quaternion libre pendant le saut, réalignement à l'atterrissage ----
  // Commandes en l'air (après 0,22 s de vol) : pitch (+1 = cabré, par défaut −throttle : Z pique du nez, S se cabre), roll (+1 = roulis à droite,
  // par défaut steer), yaw (+1 = vrille à droite). Événement 'vehicle:stunt' { vehicle, flips, rolls, spins, airTime, success } à l'atterrissage.
  const aq = new THREE.Quaternion(), dq = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), de = new THREE.Euler(0, 0, 0, 'XYZ');
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  R.air = null; R.sag = { p: 0, r: 0, y: 0, tp: 0, tr: 0, ty: 0 };
  function airAttitude(dt, c) {
    const s = v.state, P = v.P;
    if (!R.air) { R.air = { w: { x: 0, y: 0, z: 0 }, ap: 0, ar: 0, ay: 0 }; aq.setFromEuler(eul.set(s.pitch, s.yaw, s.roll, 'YXZ')); }
    const stunt = s.airTime > 0.22 && !v.destroyed, a = R.air;
    const pin = stunt ? (c.pitch !== undefined ? c.pitch : -(c.throttle || 0)) : 0, rin = stunt ? (c.roll !== undefined ? c.roll : (c.steer || 0)) : 0, yin = stunt ? (c.yaw || 0) : 0;
    const k = Math.min(1, dt * (pin || rin || yin ? 6 : 2.2));
    a.w.x += (pin * P.airPitch - a.w.x) * k; a.w.z += (-rin * P.airRoll - a.w.z) * k; a.w.y += (-yin * P.airYaw - a.w.y) * k;
    dq.setFromEuler(de.set(a.w.x * dt, a.w.y * dt, a.w.z * dt, 'XYZ')); aq.multiply(dq).normalize();
    a.ap += a.w.x * dt; a.ar += a.w.z * dt; a.ay += a.w.y * dt;
    eul.setFromQuaternion(aq, 'YXZ'); s.pitch = eul.x; s.yaw = eul.y; s.roll = eul.z;
    group.quaternion.copy(aq);
  }
  function landAttitude() {
    const s = v.state, a = R.air; R.air = null;
    eul.setFromQuaternion(aq, 'YXZ');
    const pitch = wrap(eul.x), roll = wrap(eul.z), upright = Math.cos(pitch) * Math.cos(roll);
    const flips = Math.floor(Math.abs(a.ap) / 6.283 + 0.35), rolls = Math.floor(Math.abs(a.ar) / 6.283 + 0.35), spins = Math.floor(Math.abs(a.ay) / 6.283 + 0.35);
    s.yaw = eul.y;
    const ok = upright > 0.3;
    if (ok) { s.pitch = clamp(pitch, -1.2, 1.2); s.roll = clamp(roll, -1.2, 1.2); }
    else { s.pitch = 0; s.roll = 0; v.damage({ point: { x: s.x, y: s.y + 0.4, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 14, force: true }); }     // retombé sur le toit : la voiture se remet sur ses roues, avec des dégâts
    const info = { vehicle: v, flips, rolls, spins, airTime: s.airTime, success: ok };
    s.stunt = info;
    if ((flips || rolls || spins || !ok) && s.airTime > 0.5 && ctx.events) ctx.events.emit('vehicle:stunt', info);
  }

  let pvx = 0, pvz = 0;
  const tp = new THREE.Vector3();
  let markDist = 0;
  /** Un pas de simulation. controls : { throttle −1..1 (S = recule), steer −1..1 (+ = droite), brake 0..1, handbrake, nitro, jump, fly, dash, lift, aim }. */
  v.step = function step(dt, controls) {
    if (R.disposed) return v.state;
    let c = controls || {}; const s = v.state; R.now += dt;
    // en panne : plus de moteur ni de nitro, la voiture freine seule jusqu'à l'arrêt ; la direction répond encore
    if (v.broken) c = { ...c, nitro: false, dash: false, jump: false, fly: false, throttle: s.speed > 1.5 ? (c.throttle < 0 ? c.throttle : -0.35) : 0 };
    pvx = s.vx; pvz = s.vz;
    const hit = v.kind === 'heli' ? stepHeli(v, dt, c) : stepGround(v, dt, c);
    const hitCopy = hit ? { ...hit } : null;
    const inAir = !s.onGround && !s.flying && v.kind !== 'heli' && P.airSpin && !v.destroyed && !s.dashing;
    group.position.set(s.x, s.y, s.z);
    if (inAir) airAttitude(dt, c);
    else {
      if (R.air) landAttitude();
      const sg = R.sag, k = Math.min(1, dt * 5);                       // roue perdue : la caisse s'affaisse du côté de la roue (dégât bien visible)
      sg.p += (sg.tp - sg.p) * k; sg.r += (sg.tr - sg.r) * k; sg.y += (sg.ty - sg.y) * k;
      group.rotation.set(s.pitch + sg.p, s.yaw, s.roll + sg.r); group.position.y = s.y + sg.y;
    }
    group.updateMatrixWorld(true);
    if (hitCopy) v.damage({ point: { x: hitCopy.px, y: hitCopy.py, z: hitCopy.pz }, normal: { x: hitCopy.nx, y: 0, z: hitCopy.nz }, impulse: hitCopy.sev });
    if (s.landed > 10 && v.kind !== 'heli') v.damage({ point: { x: s.x, y: s.y + 0.2, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 2 + (s.landed - 10) * 0.7 });
    if (v.kind === 'heli' && v.destroyed && s.landed > 4) { /* l'épave de l'hélico se pose */ }

    // roues et pièces mobiles
    const cam = ctx.camera, far = cam ? tp.copy(cam.position).sub(group.position).lengthSq() > 4900 : false;
    for (const w of R.wheels) {
      if (w.lost) continue;
      w.pivot.visible = !far;
      if (!far) { w.mesh.rotation.x = s.wheelAng * ((rs.wheelR || 0.34) / w.r); if (w.front && v.kind !== 'tank') w.pivot.rotation.y = -s.steer * 0.5; }
    }
    const near = cam ? tp.copy(cam.position).sub(group.position).lengthSq() < 15600 : true;
    if (R.shadow) {
      R.shadow.castShadow = near && v.view !== 'interior';                      // en vue intérieure, pas d'ombre sur l'habitacle
      for (const n of R.layerNames) R.meshes[n].castShadow = false;             // même si le jeu l'a activée en parcourant le groupe
    } else R.meshes.paint.castShadow = near;
    syncLite();
    R.swingDoors(dt);
    for (const p of R.pieces) {
      if (p.disc) p.disc.visible = s.rotorSpeed > 16;                                    // disque flou quand le rotor tourne vite
      if (p.spin === 'y') p.pivot.rotation.y = s.rotor; else if (p.spin === 'x') p.pivot.rotation.x = s.rotor * 1.2;
      else if (p.spin === 'aim') {
        const want = c.aim !== undefined ? c.aim - s.yaw : 0; let d = want - R.turret; d = Math.atan2(Math.sin(d), Math.cos(d));
        R.turret += clamp(d, -2.2 * dt, 2.2 * dt); p.pivot.rotation.y = R.turret;
      }
    }
    if (R.nW) { for (const k in v.weapons) v.weapons[k].update(dt, c); weaponSystem(ctx).update(dt); }       // armes : tourelles, cadence, rechargement ; projectiles (une avance par image)
    updateLamps();
    // marques de pneus quand ça glisse ou freine fort
    if (s.onGround && !s.flying && !v.destroyed && v.kind !== 'heli' && (s.slip > 4.5 || s.drifting || (s.braking && Math.abs(s.speed) > 9))) {
      markDist += Math.abs(s.speed) * dt;
      if (markDist > 0.55) {
        markDist = 0; const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
        for (const w of R.wheels) if (!w.front && !w.lost) fx.tireMark(s.x + cs * w.x + sn * w.z, s.y, s.z - sn * w.x + cs * w.z, s.yaw, 0.24, 0.75);
        if (!R.wheels.length && tpl.rearMarks) for (const [mx, mz] of tpl.rearMarks) fx.tireMark(s.x + cs * mx + sn * mz, s.y, s.z - sn * mx + cs * mz, s.yaw, 0.24, 0.75);   // modèles sans roues séparées
      }
    }
    if (R.deformer.process(2)) v.dent = R.deformer.total;
    R.updateDamage(dt);
    if (R.interior && R.interior.group.visible) {
      const axw = (s.vx - pvx) / dt, azw = (s.vz - pvz) / dt, fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);
      R.interior.update(dt, axw * Math.cos(s.yaw) + azw * -Math.sin(s.yaw), axw * fx_ + azw * fz_, s.steer, Math.abs(s.speed) / v.P.maxRoad, v.invulnerable ? null : v.hp / v.maxHp);
    }
    fx.autoUpdate(dt);
    return s;
  };

  function updateLamps() {
    if (R.lampsForced || v.destroyed) { for (const t of ['head', 'tail', 'rev', 'siren_a', 'siren_b']) setLamp(t, LAMP.dead); setHalos(false, false, false, 0); return; }
    const s = v.state, night = v.headlights;
    setLamp('head', night ? LAMP.headOn : LAMP.headOff);
    setLamp('tail', s.braking ? LAMP.tailBrake : LAMP.tailOn);                     // feux arrière TOUJOURS allumés (rouges), plus vifs au freinage
    setLamp('rev', s.reversing ? LAMP.revOn : LAMP.revOff);
    let ph = -1;
    if (v.siren) { ph = ((R.now * 3) % 1) < 0.5 ? 0 : 1; setLamp('siren_a', ph === 0 ? LAMP.sirenA[0] : LAMP.sirenA[1]); setLamp('siren_b', ph === 1 ? LAMP.sirenB[0] : LAMP.sirenB[1]); }
    else { setLamp('siren_a', LAMP.sirenA[1]); setLamp('siren_b', LAMP.sirenB[1]); }
    setHalos(night, true, s.reversing, ph);
  }
  function setHalos(head, tail, rev, ph) {
    const inside = v.view === 'interior';
    for (const sp of R.halos.head) sp.visible = head && !inside; for (const sp of R.halos.tail) { sp.visible = tail && !inside; const k = v.state.braking ? 1.5 : 0.7; sp.scale.set(k, k, 1); } for (const sp of R.halos.rev) sp.visible = rev && !inside;
    if (R.halos.sirenA) { R.halos.sirenA.visible = ph === 0; R.halos.sirenB.visible = ph === 1; }
  }
  updateLamps();
  v.place(0, 0, 0, 0);
  if (spec.parent !== false && ctx.scene) ctx.scene.add(group);
  if (spec.parent !== false && spec.collide !== false) vehicleCollisions(ctx).add(v);          // registre des collisions : voir collisions.js
  v._R = R;
  syncLite();
  return v;
}
