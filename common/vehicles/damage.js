// Dégâts : points de vie, déformation, éléments qui se détachent, vitres, roues, flammes, explosion et épave.
// Cosmétique d'abord : la déformation n'altère PAS la conduite ; seuls les points de vie (et une roue perdue) la dégradent un peu.
// RÈGLE ABSOLUE : jamais de fumée vers la caméra. Capot abîmé = flammes sur le capot (fx.flame) ; voir common/fx.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const GLASS_COL = { ok: 0x0f1b28, cracked: 0xa9b8c4, burnt: 0x070707 };
import { boxPart, assemble } from './geo.js';
import { vehicleCollisions } from './collisions.js';
const DETACH = ['hood', 'door_l', 'door_r', 'bumper_f', 'bumper_r', 'mirror_l', 'mirror_r'];

export function installDamage(R) {
  const { THREE, ctx, v, tpl, fx } = R;
  const tmpP = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpC = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const sizeK = clamp(Math.sqrt(tpl.dims.length / 4.2), 0.7, 1.5), W = tpl.dims.width;
  const center = new THREE.Vector3(0, tpl.dims.height * 0.45, (tpl.dims.zFront + tpl.dims.zBack) / 2);

  /** Position locale du centre d'un élément détachable (moyenne de ses sommets au repos ; pour un modèle .glb : points d'ancrage). */
  const partCenters = {};
  if (tpl.glb) for (const tag of DETACH) if (tpl.anchors[tag]) partCenters[tag] = new THREE.Vector3(...tpl.anchors[tag]);
  for (const tag of DETACH) {
    if (tpl.glb) break;
    for (const [li, name] of R.layerNames.entries()) {
      for (const r of tpl.layers[name].regions.get(tag) || []) {
        const it = R.deformer.items[li]; let x = 0, y = 0, z = 0;
        for (let i = r.start; i < r.start + r.count; i++) { x += it.rest[i * 3]; y += it.rest[i * 3 + 1]; z += it.rest[i * 3 + 2]; }
        const pc = partCenters[tag] || (partCenters[tag] = new THREE.Vector3()); pc.set(x / r.count, y / r.count, z / r.count);
      }
    }
  }

  function setGlass(state) {
    R.glassState = state;
    const L = tpl.layers.fixed, it = R.deformer.items[1], c = new THREE.Color().set(state === 'ok' && tpl.glassHex !== undefined ? tpl.glassHex : GLASS_COL[state]).convertSRGBToLinear();
    for (const r of L.regions.get('glass') || []) {
      const col = R.meshes.fixed.geometry.attributes.color;
      for (let i = r.start; i < r.start + r.count; i++) col.setXYZ(i, c.r, c.g, c.b);   // une seule teinte, fêlées comprises (demande de Noé)
      col.needsUpdate = true;
    }
  }

  /** Extrait un élément de la carrosserie (plages de sommets) et le lance en l'air sous forme d'objet libre. */
  /** Modèle .glb : la carrosserie est d'un seul bloc, alors la pièce « part » sous forme de débris construits en code (plaque de capot, porte, pare-chocs, rétroviseur). */
  function debrisParts(tag) {
    const d = tpl.dims, W2 = d.width, paintHex = tpl.paintable ? v.color : 0xcfd3d8, B = (c, sz, hex) => boxPart(THREE, c, sz, hex, '', 'fixed');
    if (tag === 'hood') return [B([0, 0, 0], [W2 * 0.62, 0.05, 0.95], paintHex), B([0, 0.04, 0], [W2 * 0.3, 0.03, 0.4], 0x2a2c31)];
    if (tag.startsWith('door')) return [B([0, 0, 0], [0.06, 0.62, 1.0], paintHex), B([0, 0.26, 0], [0.07, 0.24, 0.8], 0x0f1b28)];
    if (tag.startsWith('bumper')) return [B([0, 0, 0], [W2 * 0.8, 0.2, 0.18], 0x15171a), B([0, 0.02, 0.05], [W2 * 0.7, 0.08, 0.1], 0x8d9499)];
    return [B([0, 0, 0], [0.16, 0.12, 0.08], 0x15171a)];                                   // rétroviseur
  }
  function detachGlb(tag, push, power, hanging) {
    if (v.parts[tag] === false || !tpl.anchors[tag]) return false;
    const a2 = assemble(debrisParts(tag), THREE), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(a2.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(a2.nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(a2.col, 3));
    geo.computeBoundingSphere();
    const g = new THREE.Group(), m = new THREE.Mesh(geo, R.mats.fixed); m.castShadow = true; g.add(m);
    const a = tpl.anchors[tag]; v.group.updateMatrixWorld(true);
    if (hanging) { g.position.set(a[0], a[1], a[2]); hang(tag, g, [geo]); v.parts[tag] = false; return true; }
    g.position.copy(v.group.localToWorld(tmpC.set(a[0], a[1], a[2]))); g.quaternion.copy(v.group.getWorldQuaternion(tmpQ)); if (tag.endsWith('_l')) g.rotateY(Math.PI);
    ctx.scene.add(g);
    tmpB.set(a[0], a[1], a[2]).sub(center).normalize().applyQuaternion(v.group.getWorldQuaternion(tmpQ));
    const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
    R.bits.push({ obj: g, geos: [geo], vel: new THREE.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
    trimBits(); v.parts[tag] = false; return true;
  }
  function detach(tag, push, power, hanging) {
    if (tpl.glb) return detachGlb(tag, push, power, hanging);
    const parts = [];
    for (const [li, name] of R.layerNames.entries()) {
      const meshes = R.meshes[name], it = R.deformer.items[li];
      for (const r of tpl.layers[name].regions.get(tag) || []) {
        if (it.dead[r.start]) continue;
        parts.push({ li, name, r, it });
      }
    }
    if (!parts.length) return false;
    const g = new THREE.Group(); let cx = 0, cy = 0, cz = 0, n = 0;
    for (const { r, it } of parts) for (let i = r.start; i < r.start + r.count; i++) { cx += it.pos[i * 3]; cy += it.pos[i * 3 + 1]; cz += it.pos[i * 3 + 2]; n++; }
    cx /= n; cy /= n; cz /= n;
    const geos = [];
    for (const { name, r, it } of parts) {
      const geo = new THREE.BufferGeometry(), P = new Float32Array(r.count * 3), N = new Float32Array(r.count * 3);
      for (let i = 0; i < r.count; i++) { P[i * 3] = it.pos[(r.start + i) * 3] - cx; P[i * 3 + 1] = it.pos[(r.start + i) * 3 + 1] - cy; P[i * 3 + 2] = it.pos[(r.start + i) * 3 + 2] - cz; }
      N.set(it.nor.subarray(r.start * 3, (r.start + r.count) * 3));
      geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(R.meshes[name].geometry.attributes.color.array.slice(r.start * 3, (r.start + r.count) * 3), 3));
      geo.computeBoundingSphere(); geos.push(geo);
      const m = new THREE.Mesh(geo, R.meshes[name].material); m.castShadow = name === 'paint'; g.add(m);
    }
    for (const { li, r } of parts) R.deformer.kill(li, r.start, r.count, cx, cy, cz);
    if (hanging) { g.position.set(cx, cy, cz); hang(tag, g, geos); v.parts[tag] = false; return true; }
    v.group.updateMatrixWorld(true);
    g.position.copy(v.group.localToWorld(tmpC.set(cx, cy, cz))); g.quaternion.copy(v.group.getWorldQuaternion(tmpQ));
    ctx.scene.add(g);
    // direction d'éjection : du centre du véhicule vers l'élément, plus la vitesse du véhicule
    tmpB.set(cx, cy, cz).sub(center).normalize().applyQuaternion(g.quaternion);
    const s = v.state, k = (push || 4) * (0.7 + Math.random() * 0.6);
    R.bits.push({ obj: g, geos, vel: new THREE.Vector3(s.vx * 0.8 + tmpB.x * k, 3 + Math.random() * 5 * (power || 1), s.vz * 0.8 + tmpB.z * k), spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), age: 0, still: false });
    trimBits(); v.parts[tag] = false;
    return true;
  }
  function trimBits() { while (R.bits.length > 12) freeBit(R.bits.shift()); }
  function freeBit(b) { ctx.scene.remove(b.obj); if (b.geos) for (const g of b.geos) g.dispose(); }

  function loseWheel(i, push) {
    const w = R.wheels[i]; if (!w || w.lost) return false;
    w.lost = true; w.pivot.visible = false; v.wheelsLost++;
    if (w.flat) setFlat(w, false);
    { const sg = R.sag; sg.tr += (w.x < 0 ? 1 : -1) * 0.06; sg.tp += (w.front ? -0.045 : 0.035); sg.ty -= 0.07; }                // la caisse s'affaisse
    v.pull = (v.pull || 0) + (w.x < 0 ? 0.28 : -0.28) * (w.front ? 1 : 0.5);                                                     // et la voiture tire de ce côté
    const g = new THREE.Group(), m = new THREE.Mesh(w.mesh.geometry, w.mesh.material); g.add(m);
    v.group.updateMatrixWorld(true);
    g.position.copy(v.group.localToWorld(tmpC.set(w.x, w.r, w.z))); g.quaternion.copy(v.group.getWorldQuaternion(tmpQ)); ctx.scene.add(g);
    const s = v.state, side = w.x < 0 ? -1 : 1; tmpB.set(side, 0, 0).applyQuaternion(g.quaternion);
    R.bits.push({ obj: g, geos: null, vel: new THREE.Vector3(s.vx * 0.9 + tmpB.x * (push || 3), 4 + Math.random() * 4, s.vz * 0.9 + tmpB.z * (push || 3)), spin: new THREE.Vector3(side * 14, (Math.random() - 0.5) * 4, 0), age: 0, still: false });
    trimBits(); return true;
  }

  // pneu crevé : roue écrasée, posée au sol, la voiture tire de ce côté. `on:false` répare.
  function setFlat(w, on) {
    if (!!w.flat === on || (on && w.lost)) return false;
    w.flat = on; const k = on ? 1 : -1, side = w.x < 0 ? 1 : -1;
    w.pivot.scale.y = on ? 0.72 : 1; w.pivot.position.y -= k * w.r * 0.28;
    v.wheelsFlat += k; v.pull = (v.pull || 0) + k * side * 0.06 * (w.front ? 1 : 0.5);
    R.sag.tr += k * side * 0.022; R.sag.tp += k * (w.front ? -0.016 : 0.012);
    if (v.wheelsFlat <= 0 && !v.wheelsLost) v.pull = 0;
    return true;
  }
  // portière qui pend : la pièce reste accrochée par sa charnière avant au lieu de s'envoler ; elle tombe au choc suivant.
  function hang(tag, obj, geos) {
    const box = new THREE.Box3();
    for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); }
    const pivot = new THREE.Group(), side = obj.position.x < 0 ? -1 : 1;
    pivot.position.set(obj.position.x + side * 0.04, obj.position.y - 0.05, obj.position.z + box.min.z);
    obj.position.set(0, 0, -box.min.z); pivot.add(obj); v.group.add(pivot);
    R.hang[tag] = { pivot, obj, geos, side, a: 0.35, va: 2.5 };
  }
  function dropHanging(tag, push, keep) {
    const h = R.hang[tag]; if (!h) return false;
    delete R.hang[tag]; v.group.remove(h.pivot);
    if (!keep) { for (const g of h.geos) g.dispose(); return true; }
    v.group.updateMatrixWorld(true);
    const g = h.obj; g.position.copy(v.group.localToWorld(tmpC.copy(h.pivot.position))); g.quaternion.copy(v.group.getWorldQuaternion(tmpQ)); ctx.scene.add(g);
    tmpB.set(h.side, 0, 0).applyQuaternion(g.quaternion);
    const s = v.state, k = push || 4;
    R.bits.push({ obj: g, geos: h.geos, vel: new THREE.Vector3(s.vx * 0.8 + tmpB.x * k, 2 + Math.random() * 3, s.vz * 0.8 + tmpB.z * k), spin: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8), age: 0, still: false });
    trimBits(); return true;
  }
  R.hang = {};
  R.swingDoors = function swingDoors(dt) {
    for (const tag in R.hang) {
      const h = R.hang[tag], open = 0.3 + Math.min(0.55, Math.abs(v.state.speed) / 45);        // le vent l'ouvre davantage
      h.va += ((open - h.a) * 30 - h.va * 3 + v.state.steer * h.side * Math.abs(v.state.speed) * 0.25) * dt;
      h.a += h.va * dt;
      if (h.a < 0.06) { h.a = 0.06; h.va = Math.abs(h.va) * 0.5; } else if (h.a > 1.15) { h.a = 1.15; h.va = -Math.abs(h.va) * 0.5; }
      h.pivot.rotation.y = h.side * h.a;
    }
  };

  function startFire(base) {
    const size = base * clamp(tpl.dims.height / 1.2, 1, 1.35);     // véhicules hauts : sinon le toit cache les flammes
    if (R.flame) { R.flame.setSize(size); return; }
    R.flame = fx.flame(R.hoodAnchor, null, size, { extent: R.hoodExtent });
  }
  function setBurn(level) {
    if (R.burn === level) return; R.burn = level;
    R.meshes.paint.material = R.mats.paint(v.color, level);
    if (tpl.glb) {                                                    // livrée d'origine (peinture non repeignable) et reste de la carrosserie : on noircit les couleurs
      const col = R.meshes.fixed.geometry.attributes.color, src = tpl.layers.fixed.col, k = level === 0 ? 1 : level === 1 ? 0.6 : 0.28, glass = tpl.layers.fixed.regions.get('glass') || [];
      const isGlass = (i) => glass.some((r) => i >= r.start && i < r.start + r.count);
      for (let i = 0; i < src.length / 3; i++) if (!isGlass(i)) col.setXYZ(i, src[i * 3] * k, src[i * 3 + 1] * k, src[i * 3 + 2] * k);
      col.needsUpdate = true;
    }
  }
  function lampsOff() { R.lampsForced = true; }

  // Panne (spec.breakdown:true) : à 0 PV la voiture ne saute pas, elle reste là, moteur coupé, jusqu'à v.repair() (remorquage à la charge du jeu).
  const breakable = !!(v.options && v.options.breakdown);
  function breakDown() {
    if (v.broken || v.destroyed) return;
    v.broken = true; v.hp = 0;
    detach('hood', 4); setGlass('cracked');
    R.deformer.push(0, tpl.dims.height * 0.6, tpl.dims.zFront + 0.5, 0, -0.3, 1, 1.0, R.maxDepth * 0.8); v.dent = R.deformer.total;
    refreshHealth();
    ctx.events.emit('vehicle:broken', { vehicle: v });
  }
  function die(power) { if (breakable) breakDown(); else v.explode(power); }

  v.damage = function damage(info) {
    if (!info) return;
    const impulse = info.impulse || 0;
    if (impulse < 1.2 && !info.force) return;
    // point et direction dans le repère du véhicule
    v.group.updateMatrixWorld(true);
    if (info.local) tmpP.copy(info.point); else v.group.worldToLocal(tmpP.set(info.point.x, info.point.y, info.point.z));
    const q = v.group.getWorldQuaternion(tmpQ).invert();
    const nrm = info.normal || { x: 0, y: 0, z: 0 };
    tmpN.set(nrm.x, nrm.y, nrm.z); if (!info.local) tmpN.applyQuaternion(q);
    if (tmpN.lengthSq() < 1e-6) tmpN.copy(center).sub(tmpP);
    tmpN.y *= 0.5; tmpN.normalize();
    if (tmpN.dot(tmpC.copy(center).sub(tmpP)) < 0) tmpN.negate();            // toujours vers l'intérieur : jamais de bosse qui sort
    const depth = clamp((0.03 + impulse * 0.007) * sizeK * (breakable ? 1.5 : 1), 0.04, R.maxDepth), radius = clamp((0.42 + impulse * 0.016) * sizeK, 0.45, 1.1);
    if (impulse < (breakable ? 2.8 : 4.5) && !info.force) { /* petit choc : étincelles seulement, jamais de creux timide */ } else
    if (!v.destroyed || info.force) R.deformer.push(tmpP.x, tmpP.y, tmpP.z, tmpN.x, tmpN.y, tmpN.z, radius, depth);
    v.dent = R.deformer.total;
    const wp = v.group.localToWorld(tmpC.copy(tmpP));
    const crash = { vehicle: v, impulse, point: wp.clone() };
    if (impulse >= 2.5 && R.crashCd <= 0) {
      R.crashCd = 0.12;
      fx.sparks(wp, { x: info.normal ? info.normal.x : 0, y: 0, z: info.normal ? info.normal.z : 0 }, Math.min(26, 4 + Math.floor(impulse * 0.8)));
      if (impulse > 10) fx.debris(wp, [v.color, 0x15171a, 0x9aa5a0], Math.min(14, Math.floor(impulse * 0.5)), { style: v.style === 'voxel' ? 'cubes' : 'shards', speed: 4 + impulse * 0.2, size: 0.8 });
      ctx.events.emit('vehicle:crash', crash);
    }
    // éléments qui se détachent : proches du choc et choc violent
    if (impulse > 8) for (const tag of DETACH) {
      const pc = partCenters[tag]; if (!pc || (v.parts[tag] === false && !R.hang[tag])) continue;
      if (pc.distanceTo(tmpP) >= radius * 1.5 + 0.4) continue;
      if (R.hang[tag]) dropHanging(tag, 2 + impulse * 0.15, true);                         // déjà accrochée : ce choc l'arrache
      else if (Math.random() < clamp((impulse - 7) * 0.05, 0, 0.7)) detach(tag, 2 + impulse * 0.15, 1, tag.startsWith('door') && impulse < 18);
    }
    if (impulse > 9 && R.glassState === 'ok' && Math.random() < 0.7) setGlass('cracked');
    if (impulse > 10 && impulse <= 22) for (const w of R.wheels) if (!w.lost && !w.flat && Math.hypot(w.x - tmpP.x, w.z - tmpP.z) < 1.4 && Math.random() < 0.4) { if (setFlat(w, true)) refreshHealth(); break; }
    if (impulse > 22) for (let i = 0; i < R.wheels.length; i++) { const w = R.wheels[i]; if (Math.hypot(w.x - tmpP.x, w.z - tmpP.z) < 1.4 && Math.random() < 0.45) { loseWheel(i, 2 + impulse * 0.1); break; } }
    // points de vie
    if (info.hp !== false && !v.invulnerable && !v.destroyed) {
      const loss = Math.max(0, impulse - 3.5) * 1.7 * v.damageScale * (v.P.dmgMul ?? 1) * (1.3 - 0.14 * v.stats.protection);
      if (loss > 0) { v.hp = Math.max(0, v.hp - loss); refreshHealth(); if (v.hp <= 0) die(info.power); }
    }
  };

  /** Seuils de santé : flammes sur le capot, puis explosion. */
  function refreshHealth() {
    const ratio = v.hp / v.maxHp;
    v.perfK = (ratio >= 0.35 ? 1 : 0.72 + ratio / 0.35 * 0.28) * Math.pow(0.88, v.wheelsLost) * Math.pow(0.95, v.wheelsFlat);
    if (v.destroyed) return;
    if (v.broken) startFire(0.9);                                    // en panne : un petit feu sous le capot
    else if (ratio < 0.4) startFire(1.15 + (0.4 - ratio) * 3.2);
    else if (R.flame) { R.flame.stop(); R.flame = null; }
  }
  R.refreshHealth = refreshHealth;

  /** Dégâts directs en points de vie (armes, souffle) : creux visible en prime. Renvoie les PV perdus. */
  v.hurt = function hurt(hp, info = {}) {
    if (v.invulnerable || v.destroyed || hp <= 0) return 0;
    const loss = hp * v.damageScale, before = v.hp;
    v.hp = Math.max(0, v.hp - loss);
    if (info.point) v.damage({ point: info.point, normal: info.normal, impulse: clamp(4.5 + hp * 0.12, 4.5, 14), hp: false });
    refreshHealth();
    if (ctx.events) ctx.events.emit('vehicle:hurt', { vehicle: v, amount: before - v.hp, source: info.source, weapon: info.weapon });
    if (v.hp <= 0) die();
    return before - v.hp;
  };

  v.explode = function explode(power = 1) {
    if (v.destroyed) return;
    v.destroyed = true; v.broken = false; v.hp = 0; v.perfK = 0.4;
    v.group.updateMatrixWorld(true);
    const wp = v.group.localToWorld(tmpC.copy(center)).clone();
    fx.explosion(wp, clamp(power * (0.8 + tpl.dims.length / 9), 0.8, 2.2), { style: v.style === 'voxel' ? 'cubes' : 'normal' });
    fx.debris(wp, [v.color, 0x15171a, 0x9aa5a0, 0xfad24c], 18, { style: v.style === 'voxel' ? 'cubes' : 'shards', speed: 9, size: 1.1 });
    for (const tag in R.hang) dropHanging(tag, 6, true);
    for (const tag of ['hood', 'door_l', 'door_r', 'mirror_l', 'mirror_r']) if (Math.random() < 0.85) detach(tag, 6, 1.4);
    if (Math.random() < 0.6) detach('bumper_f', 5); if (Math.random() < 0.5) detach('bumper_r', 5);
    const n = 1 + (Math.random() < 0.5 ? 1 : 0); for (let k = 0; k < n; k++) loseWheel((Math.random() * R.wheels.length) | 0, 5);
    R.deformer.push(0, tpl.dims.height * 0.7, tpl.dims.zFront + 0.6, 0, -0.3, 1, 1.1, R.maxDepth * 0.8);
    setGlass('burnt'); setBurn(2); lampsOff();
    startFire(2.1); R.wreckT = 0;
    v.state.vy = Math.max(v.state.vy, 4.5); v.state.onGround = false; v.state.vx *= 0.6; v.state.vz *= 0.6; v.state.flying = false;
    vehicleCollisions(ctx).splash(wp.x, wp.y, wp.z, 7 * clamp(power, 0.8, 2), 24 * clamp(power, 0.8, 2), v);      // l'explosion blesse et repousse les voisins
    ctx.events.emit('vehicle:destroyed', { vehicle: v });
  };

  v.repair = function repair(amount = v.maxHp) {
    const before = v.hp;
    v.hp = Math.min(v.maxHp, v.hp + amount);
    if (v.hp > 0) v.broken = false;
    if (v.hp >= v.maxHp * 0.999 && (before < v.maxHp || v.dent > 0 || v.destroyed)) fullReset();
    else if (v.hp > before) { R.deformer.relax(clamp((v.hp - before) / Math.max(1, v.maxHp - before), 0, 1) * 0.9); v.dent = R.deformer.total; refreshHealth(); }
  };
  function fullReset() {
    for (const it of R.deformer.items) { it.dead.fill(0); }
    R.deformer.relax(1);
    for (const b of R.bits) freeBit(b); R.bits.length = 0;
    for (const tag in R.hang) dropHanging(tag, 0, false);
    for (const w of R.wheels) { setFlat(w, false); w.lost = false; w.pivot.visible = true; }
    Object.assign(R.sag, { tp: 0, tr: 0, ty: 0 });
    v.wheelsLost = 0; v.pull = 0; v.destroyed = false; v.broken = false; v.perfK = 1; v.dent = 0; R.lampsForced = false; R.exploded = false;
    for (const tag of DETACH) v.parts[tag] = true;
    setGlass('ok'); setBurn(0);
    if (R.flame) { R.flame.stop(); R.flame = null; }
    v.hp = v.maxHp;
  }
  // ---- réparation par pièces (garage du joueur) ----
  /** Remet en état une partie : 'wheels' | 'parts' (capot, portes, pare-chocs, rétros) | 'glass' | 'paint' (éraflures) | 'dents' (creux) | 'fire' | 'all'. Renvoie ce qui a été réparé. */
  v.fix = function fix(what = 'all') {
    if (what === 'all') { const c = v.condition(); v.repair(v.maxHp); return { all: true, before: c }; }
    const done = [];
    if (what === 'wheels') { for (const w of R.wheels) if (setFlat(w, false)) done.push('pneu');
      for (const w of R.wheels) if (w.lost) { w.lost = false; w.pivot.visible = true; v.wheelsLost = Math.max(0, v.wheelsLost - 1); done.push('roue'); } v.pull = 0; Object.assign(R.sag, { tp: 0, tr: 0, ty: 0 }); refreshHealth(); }
    else if (what === 'parts') {
      for (const tag of DETACH) if (v.parts[tag] === false) {
        dropHanging(tag, 0, false);
        if (!tpl.glb) for (const [li, name] of R.layerNames.entries()) for (const r of tpl.layers[name].regions.get(tag) || []) R.deformer.revive(li, r.start, r.count);
        v.parts[tag] = true; done.push(tag);
      }
    }
    else if (what === 'glass') { if (R.glassState !== 'ok') { setGlass('ok'); done.push('vitres'); } }
    else if (what === 'paint') { R.deformer.cleanPaint(); done.push('peinture'); }
    else if (what === 'dents') { R.deformer.relax(1); v.dent = 0; done.push('tôle'); }
    else if (what === 'fire') { if (R.flame) { R.flame.stop(); R.flame = null; } R.burnT = 0; setBurn(0); done.push('feu'); }
    return done;
  };
  /** État de la voiture pour l'écran de réparation. */
  v.condition = function condition() {
    return { hp: v.hp, maxHp: v.maxHp, hp01: v.hp / v.maxHp, dent: v.dent, wheelsLost: v.wheelsLost, wheelsFlat: v.wheelsFlat, partsLost: DETACH.filter((t) => v.parts[t] === false), glass: R.glassState, burning: !!R.flame, burn: R.burn, destroyed: v.destroyed, broken: v.broken };
  };
  /** Prix de la remise à neuf (prix par défaut modifiables). */
  v.repairCost = function repairCost(prices) {
    const p = { hp: 2, wheel: 80, part: 40, glass: 30, dent: 60, ...(prices || {}) }, c = v.condition();
    return Math.round((v.maxHp - v.hp) * p.hp + c.wheelsLost * p.wheel + (c.wheelsFlat || 0) * p.wheel * 0.4 + c.partsLost.length * p.part + (c.glass !== 'ok' ? p.glass : 0) + Math.min(1, c.dent / 0.4) * p.dent);
  };
  v.reset = function reset(p) {
    fullReset();
    const s = v.state;
    Object.assign(s, { vx: 0, vz: 0, vy: 0, speed: 0, yawVel: 0, pitch: 0, roll: 0, onGround: true, flying: false, nitro: 100, nitroLock: false });
    if (p) { if (p.x !== undefined) s.x = p.x; if (p.z !== undefined) s.z = p.z; if (p.y !== undefined) s.y = p.y; if (p.yaw !== undefined) s.yaw = p.yaw; }
  };

  /** Appelé à chaque pas : objets détachés, brûlure, extinction progressive de l'épave. */
  R.sparkT = 0;
  R.updateDamage = function (dt) {
    R.crashCd -= dt;
    if (!v.destroyed && v.hp / v.maxHp < 0.3 && Math.abs(v.state.speed) > 6 && v.state.onGround) {      // voiture à bout : des étincelles jaillissent du dessous
      R.sparkT -= dt;
      if (R.sparkT <= 0) { R.sparkT = 0.25 + Math.random() * 0.35; v.group.updateMatrixWorld(true); const w = v.group.localToWorld(tmpC.set((Math.random() - 0.5) * W * 0.8, 0.15, tpl.dims.zBack - 0.4)); fx.sparks(w, { x: -Math.sin(v.state.yaw) * -0.3, y: 0, z: -Math.cos(v.state.yaw) * -0.3 }, 5); }
    }
    const G = v.world && v.world.groundAt ? v.world.groundAt : fx.ground;
    for (let i = R.bits.length - 1; i >= 0; i--) {
      const b = R.bits[i]; b.age += dt;
      if (b.age > 14) { freeBit(b); R.bits.splice(i, 1); continue; }
      if (b.still) continue;
      b.vel.y -= 24 * dt; b.obj.position.addScaledVector(b.vel, dt);
      b.obj.rotation.x += b.spin.x * dt; b.obj.rotation.y += b.spin.y * dt; b.obj.rotation.z += b.spin.z * dt;
      const g = G(b.obj.position.x, b.obj.position.z) + 0.12;
      if (b.obj.position.y < g) {
        b.obj.position.y = g;
        if (b.vel.y < -2.5) { b.vel.y *= -0.3; b.vel.x *= 0.6; b.vel.z *= 0.6; b.spin.multiplyScalar(0.55); }
        else { b.vel.set(0, 0, 0); b.spin.set(0, 0, 0); b.still = true; }
      }
    }
    if (R.flame) {
      if (v.destroyed) {                                               // l'épave brûle, puis s'éteint
        R.wreckT += dt; if (R.wreckT > 16) { R.flame.stop(); R.flame = null; } else startFire(2.1 * (1 - R.wreckT / 18));      // même échelle qu'à l'explosion, puis le feu baisse
      } else if (v.hp / v.maxHp < 0.4) {                               // brûlure progressive de la peinture
        R.burnT += dt; setBurn(R.burnT > 25 ? 2 : R.burnT > 8 ? 1 : R.burn);
      }
    }
  };
  v.dispose = function dispose() {
    if (R.disposed) return; R.disposed = true;
    for (const t of Object.keys(v.weapons || {})) v.unmountWeapon(t);
    vehicleCollisions(ctx).remove(v);
    if (R.flame) R.flame.stop();
    for (const b of R.bits) freeBit(b); R.bits.length = 0;
    v.group.parent && v.group.parent.remove(v.group);
    for (const name of R.layerNames) R.meshes[name].geometry.dispose();
    for (const p of R.pieceGeos) p.dispose();
  };
  R.setGlass = setGlass; R.setBurn = setBurn;
}
