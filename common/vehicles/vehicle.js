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

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const LAMP = { headOn: 0xfff6d5, headOff: 0xb9b39a, tailOn: 0xd61a1a, tailBrake: 0xff5a44, revOff: 0x35302c, revOn: 0xffffff, sirenA: [0xff3030, 0x5a1414], sirenB: [0x3a5aff, 0x141c5a], dead: 0x181818 };

/**
 * @param {object} ctx
 * @param {{model?:string, style?:'lowpoly'|'voxel', color?:number, physics?:'arcade'|'realistic'|'goofy', hp?:number, detail?:'high'|'normal'|'low', halos?:boolean, world?:object, fx?:object}} spec
 *  model : identifiant du catalogue (voir listVehicles) ; detail : 'high' pour le véhicule du joueur (creux plus nets), 'low' pour le trafic.
 */
export function createVehicle(ctx, spec = {}) {
  const THREE = ctx.THREE, model = spec.model || 'sedan', rs = resolveSpec(model);
  const style = spec.style || (ORIGINALS[model] ? 'voxel' : 'lowpoly');
  const tpl = getTemplate(THREE, model, style, spec.detail || 'normal'), mats = sharedMaterials(THREE, style), fx = spec.fx || createFx(ctx);
  const hex = spec.color !== undefined ? spec.color : (rs.color ?? 0xcccccc);
  const stats = { ...(rs.stats || { engine: 3, protection: 3, life: 3 }) };
  const R = { ctx, THREE, tpl, fx, mats, style, layerNames: ['paint', 'fixed', 'lamp'], meshes: {}, wheels: [], pieces: [], pieceGeos: [], bits: [], burn: 0, burnT: 0, crashCd: 0, glassState: 'ok', lampCol: {}, lampsForced: false, flame: null, disposed: false, now: 0, turret: 0, interior: null };
  const group = new THREE.Group(); group.name = 'vehicle:' + model; group.rotation.order = 'YXZ';

  // --- trois maillages (carrosserie, éléments fixes, feux) : copies privées des gabarits, déformables ---
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const name of R.layerNames) {
    const L = tpl.layers[name], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(L.pos.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(L.nor.slice(), 3));
    if (name !== 'paint') g.setAttribute('color', new THREE.BufferAttribute(L.col.slice(), 3));
    g.computeBoundingSphere(); g.boundingSphere.radius += 0.6;
    const m = new THREE.Mesh(g, name === 'paint' ? mats.paint(hex, 0) : mats[name]);
    m.castShadow = name === 'paint'; group.add(m); R.meshes[name] = m;
    for (let i = 0; i < L.pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], L.pos[i + k]); hi[k] = Math.max(hi[k], L.pos[i + k]); }
  }
  R.maxDepth = clamp(tpl.dims.width * 0.12, 0.1, 0.24);
  R.deformer = createDeformer(R.layerNames.map((n) => R.meshes[n]), { maxDepth: R.maxDepth, lo: lo.map((x) => x - 0.03), hi: hi.map((x) => x + 0.03) });

  // --- roues ---
  const ww = rs.wheelW ?? (style === 'voxel' ? 0.34 : 0.3);
  for (const [x, z, front, r] of tpl.wheels) {
    const pivot = new THREE.Group(); pivot.position.set(x, r, z);
    const mesh = new THREE.Mesh(wheelGeometry(THREE, r, ww, style), mats.wheel); pivot.add(mesh); group.add(pivot);
    R.wheels.push({ x, z, r, front: !!front, pivot, mesh, lost: false });
  }
  // --- pièces mobiles (rotor, tourelle…) ---
  for (const p of rs.pieces || []) {
    const g = pieceGeometry(THREE, p), pivot = new THREE.Group(); pivot.position.set(...p.pivot); pivot.add(new THREE.Mesh(g, mats.fixed)); group.add(pivot);
    R.pieces.push({ name: p.name, spin: p.spin, pivot }); R.pieceGeos.push(g);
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
    group, ctx, model, name: rs.name, rarity: rs.rarity || 'common', kind: rs.kind || 'car', style, spec: rs, stats, color: hex, P, dims: tpl.dims, wheelsInfo: R.wheels,
    state: initState({}), world: spec.world || null, maxHp: spec.hp ?? (20 + 40 * stats.life), hp: 0, destroyed: false, invulnerable: false, damageScale: 1,
    headlights: false, siren: false, wheelsLost: 0, pull: 0, perfK: 1, dent: 0, gx: 0, gz: 0, view: 'exterior', parts: { hood: true, door_l: true, door_r: true, bumper_f: true, bumper_r: true, mirror_l: true, mirror_r: true },
    triangles: tpl.triangles, mass: P.mass,
  };
  v.hp = v.maxHp;
  R.v = v; installDamage(R);
  R.refreshHealth();

  /** Éperonnage entre deux véhicules : chacun encaisse un choc proportionnel à la masse de l'autre (la police, plus lourde et blindée, « fait mal »).
   *  point : lieu du contact (monde) ; normal : de `other` vers ce véhicule ; relSpeed : vitesse relative d'approche (m/s). */
  v.ram = (other, point, normal, relSpeed) => {
    const tot = v.mass + other.mass, a = relSpeed * 2 * other.mass / tot, b = relSpeed * 2 * v.mass / tot;
    v.damage({ point, normal, impulse: a }); other.damage({ point, normal: { x: -normal.x, y: -normal.y, z: -normal.z }, impulse: b });
  };
  v.setColor = (h) => { v.color = h; R.meshes.paint.material = mats.paint(h, R.burn); };
  v.setHeadlights = (on) => { v.headlights = !!on; };
  v.place = (x, z, yaw = 0, y) => { const s = v.state; s.x = x; s.z = z; s.yaw = yaw; if (y !== undefined) s.y = y; group.position.set(s.x, s.y, s.z); group.rotation.set(0, s.yaw, 0); };
  /** Origine flottante : à appeler quand le jeu décale le monde (ctx.events 'world:rebase'). */
  v.rebase = (dx, dz) => { v.state.x -= dx; v.state.z -= dz; group.position.x -= dx; group.position.z -= dz; for (const b of R.bits) { b.obj.position.x -= dx; b.obj.position.z -= dz; } };

  // --- vue intérieure ---
  Object.defineProperty(v, 'interior', { get() { if (!R.interior) { R.interior = buildInterior(THREE, tpl, style); group.add(R.interior.group); } return R.interior; } });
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

  let pvx = 0, pvz = 0;
  const tp = new THREE.Vector3();
  let markDist = 0;
  /** Un pas de simulation. controls : { throttle −1..1 (S = recule), steer −1..1 (+ = droite), brake 0..1, handbrake, nitro, jump, fly, dash, lift, aim }. */
  v.step = function step(dt, controls) {
    if (R.disposed) return v.state;
    const c = controls || {}, s = v.state; R.now += dt;
    pvx = s.vx; pvz = s.vz;
    const hit = v.kind === 'heli' ? stepHeli(v, dt, c) : stepGround(v, dt, c);
    const hitCopy = hit ? { ...hit } : null;
    group.position.set(s.x, s.y, s.z); group.rotation.set(s.pitch, s.yaw, s.roll);
    group.updateMatrixWorld(true);
    if (hitCopy) v.damage({ point: { x: hitCopy.px, y: hitCopy.py, z: hitCopy.pz }, normal: { x: hitCopy.nx, y: 0, z: hitCopy.nz }, impulse: hitCopy.sev });
    if (s.landed > 8 && v.kind !== 'heli') v.damage({ point: { x: s.x, y: s.y + 0.2, z: s.z }, normal: { x: 0, y: 1, z: 0 }, impulse: 2 + (s.landed - 8) * 0.8 });
    if (v.kind === 'heli' && v.destroyed && s.landed > 4) { /* l'épave de l'hélico se pose */ }

    // roues et pièces mobiles
    const cam = ctx.camera, far = cam ? tp.copy(cam.position).sub(group.position).lengthSq() > 4900 : false;
    for (const w of R.wheels) {
      if (w.lost) continue;
      w.pivot.visible = !far;
      if (!far) { w.mesh.rotation.x = s.wheelAng * ((rs.wheelR || 0.34) / w.r); if (w.front && v.kind !== 'tank') w.pivot.rotation.y = -s.steer * 0.5; }
    }
    R.meshes.paint.castShadow = cam ? tp.copy(cam.position).sub(group.position).lengthSq() < 15600 : true;
    for (const p of R.pieces) {
      if (p.spin === 'y') p.pivot.rotation.y = s.rotor; else if (p.spin === 'x') p.pivot.rotation.x = s.rotor * 1.2;
      else if (p.spin === 'aim') {
        const want = c.aim !== undefined ? c.aim - s.yaw : 0; let d = want - R.turret; d = Math.atan2(Math.sin(d), Math.cos(d));
        R.turret += clamp(d, -2.2 * dt, 2.2 * dt); p.pivot.rotation.y = R.turret;
      }
    }
    updateLamps();
    // marques de pneus quand ça glisse ou freine fort
    if (s.onGround && !s.flying && !v.destroyed && v.kind !== 'heli' && (s.slip > 4.5 || s.drifting || (s.braking && Math.abs(s.speed) > 9))) {
      markDist += Math.abs(s.speed) * dt;
      if (markDist > 0.55) {
        markDist = 0; const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
        for (const w of R.wheels) if (!w.front && !w.lost) fx.tireMark(s.x + cs * w.x + sn * w.z, s.y, s.z - sn * w.x + cs * w.z, s.yaw, 0.24, 0.75);
      }
    }
    if (R.deformer.process(2)) v.dent = R.deformer.total;
    R.updateDamage(dt);
    if (R.interior && R.interior.group.visible) {
      const axw = (s.vx - pvx) / dt, azw = (s.vz - pvz) / dt, fx_ = -Math.sin(s.yaw), fz_ = -Math.cos(s.yaw);
      R.interior.update(dt, axw * Math.cos(s.yaw) + azw * -Math.sin(s.yaw), axw * fx_ + azw * fz_, s.steer);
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
  v._R = R;
  return v;
}
