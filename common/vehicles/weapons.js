// Armes montées sur les véhicules : mitrailleuse, lance-roquettes, canon, lames, pointes. Modèles en code, points de fixation, tir, rechargement, 5 niveaux.
//   v.mountWeapon('mitrailleuse' | 'roquettes' | 'canon' | 'lames' | 'pointes', { level, slot })  → arme ; v.weapon(type) ; v.unmountWeapon(type) ; v.upgradeWeapon(type)
//   commandes de v.step : fire (mitrailleuse), fire2 (roquettes), fire3 (canon), reload, aim (angle monde des tourelles, comme le char), aimRange (portée visée par le canon, m ; sinon
//   la cible la plus proche devant) et aimPitch
//   emplacements : 'toit' (mitrailleuse) · 'capot' (roquettes, fixe vers l'avant) · 'arriere' (canon) · 'flancs' (lames) · 'avant' (pointes)
// Les projectiles vivent dans un système par ctx (un seul InstancedMesh) ; il avance dans vehicleCollisions(ctx).update(dt) : AUCUN appel de plus pour le jeu.
// Les dégâts sont en POINTS DE VIE du module (un véhicule en a 180 à 400) ; les cibles autres que les véhicules (piétons, créatures…) se déclarent avec
// weaponSystem(ctx).addTargets(() => [{ x, y, z, r, h, hurt(hp, info), ref }]). Événements : weapon:fire, weapon:hit, weapon:reload, weapon:empty, weapon:kill.
import { createFx } from '../fx/index.js';
import { boxPart, cylPart, assemble } from './geo.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const WEAPON_TYPES = ['mitrailleuse', 'roquettes', 'canon', 'lames', 'pointes'];
export const DEFAULT_SLOT = { mitrailleuse: 'toit', roquettes: 'capot', canon: 'arriere', lames: 'flancs', pointes: 'avant' };
const GUN = { color: 0x3a3d44, steel: 0x8d9499, dark: 0x23262b, olive: 0x4a5a2e, red: 0xd6231b };
/** Fiche par niveau (index 0 = niveau 1). cost = prix de la MONTÉE au niveau suivant (à titre indicatif, le jeu décide). */
export const WEAPON_STATS = {
  mitrailleuse: { dmg: [3, 4.5, 6.5, 9, 13], rate: [9, 11, 13, 15, 18], mag: [100, 140, 200, 280, 400], reload: [2.4, 2.1, 1.8, 1.5, 1.2], spread: [3.2, 2.8, 2.2, 1.6, 1.1], range: 95, speed: 170, cost: [300, 600, 1100, 1900] },
  roquettes: { dmg: [38, 50, 66, 86, 112], splash: [4, 4.4, 4.8, 5.2, 5.8], salvo: [2, 4, 6, 8, 8], mag: [4, 8, 12, 16, 20], reload: [5, 4.5, 4, 3.5, 3], speed: 62, range: 190, homing: [0, 0, 0.9, 1.3, 1.8], cost: [450, 900, 1600, 2800] },
  canon: { dmg: [90, 120, 155, 200, 260], splash: [5, 5.5, 6, 6.5, 7.5], mag: [6, 8, 10, 12, 16], reload: [3.2, 2.8, 2.4, 2, 1.6], cooldown: [0.9, 0.8, 0.7, 0.6, 0.5], speed: 85, range: 170, cost: [500, 1000, 1800, 3000] },
  lames: { mul: [1.5, 1.8, 2.2, 2.6, 3.2], cost: [250, 500, 900, 1500] },
  pointes: { mul: [1.6, 2.0, 2.5, 3.0, 3.8], cost: [250, 500, 900, 1500] },
};

// ---------- système de projectiles (un par ctx) ----------
const systems = new WeakMap();
export function weaponSystem(ctx) {
  let sys = systems.get(ctx); if (sys) return sys;
  const THREE = ctx.THREE, N = 256, fx = createFx(ctx), extra = [];
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), N);
  mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); mesh.renderOrder = 3;
  ctx.scene.add(mesh);
  const P = Array.from({ length: N }, () => ({ on: false })), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), zf = new THREE.Vector3(0, 0, 1), dv = new THREE.Vector3(), cc = new THREE.Color();
  let ptr = 0;
  const circ = [];
  function circlesOf(v) { const s = v.state, d = v.dims, rad = Math.max(0.45, d.width * 0.44), n = clamp(Math.ceil(d.length / (1.6 * rad)), 2, 5), z0 = d.zFront + rad, z1 = d.zBack - rad, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw); circ.length = 0; for (let i = 0; i < n; i++) { const zl = z0 + (z1 - z0) * (i / (n - 1)); circ.push(s.x + sn * zl, s.z + cs * zl, rad); } return circ; }
  function hurtAt(t, hp, info) { return t.isVehicle ? t.v.hurt(hp, info) : (t.hurt ? t.hurt(hp, info) : 0); }
  function targetsNear(x, y, z, reach, owner, out) {                   // véhicules (sauf le tireur) et cibles déclarées par le jeu
    out.length = 0;
    if (sys.vehicles) for (const v of sys.vehicles) { if (v === owner || v.destroyed && false) continue; const s = v.state; if ((s.x - x) ** 2 + (s.z - z) ** 2 < (reach + v.dims.length) ** 2) out.push({ isVehicle: true, v, x: s.x, y: s.y, z: s.z, h: v.dims.height }); }
    for (const fn of extra) for (const t of fn()) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (reach + 4) ** 2) out.push(t);
    return out;
  }
  const near = [];
  function explode(p, x, y, z, nx, nz) {
    const owner = p.owner, R = p.splash;
    if (ctx.events) ctx.events.emit('weapon:hit', { vehicle: owner, weapon: p.weapon, kind: p.kind, point: { x, y, z }, splash: R });
    fx.explosion({ x, y: y - 0.4, z }, p.kind === 'shell' ? 0.9 : 0.6, { style: owner && owner.style === 'voxel' ? 'cubes' : 'normal' });
    for (const t of targetsNear(x, y, z, R + 4, owner, near)) {
      const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz) - (t.isVehicle ? t.v.dims.width * 0.5 : (t.r || 0.5));
      if (d > R) continue;
      const k = 1 - clamp(d, 0, R) / R, hp = p.dmg * (0.35 + 0.65 * k), info = { point: { x: t.x, y: t.y + 0.7, z: t.z }, normal: { x: dx / (Math.hypot(dx, dz) || 1), y: 0.2, z: dz / (Math.hypot(dx, dz) || 1) }, source: owner, weapon: p.weapon, kind: p.kind };
      const was = t.isVehicle ? t.v.destroyed : false;
      hurtAt(t, hp, info);
      if (t.isVehicle) { const s = t.v.state, nn = Math.hypot(dx, dz) || 1, imp = 14 * k / Math.sqrt(t.v.mass); s.vx += dx / nn * imp; s.vz += dz / nn * imp; if (s.onGround) s.vy = Math.max(s.vy, imp * 0.25); }
      if (ctx.events && t.isVehicle && !was && t.v.destroyed) ctx.events.emit('weapon:kill', { vehicle: owner, target: t.v, weapon: p.weapon });
    }
  }
  function impact(p, x, y, z, hit) {
    if (p.splash > 0) explode(p, x, y, z, 0, 0);
    else fx.sparks({ x, y, z }, hit.normal || null, 4);
    if (!hit.target) return;
    const t = hit.target, info = { point: { x, y, z }, normal: hit.normal || { x: 0, y: 0, z: 0 }, source: p.owner, weapon: p.weapon, kind: p.kind }, was = t.isVehicle ? t.v.destroyed : false;
    if (p.splash <= 0 || true) hurtAt(t, p.splash > 0 ? p.dmg : p.dmg, info);
    if (ctx.events) ctx.events.emit('weapon:hit', { vehicle: p.owner, weapon: p.weapon, kind: p.kind, target: t.isVehicle ? t.v : t.ref || t, point: { x, y, z }, damage: p.dmg });
    if (ctx.events && t.isVehicle && !was && t.v.destroyed) ctx.events.emit('weapon:kill', { vehicle: p.owner, target: t.v, weapon: p.weapon });
  }
  function testSegment(p, x1, y1, z1) {
    const owner = p.owner, W = owner && owner.world, dx = x1 - p.x, dy = y1 - p.y, dz = z1 - p.z, len = Math.hypot(dx, dy, dz), steps = Math.max(1, Math.ceil(len / 1.2));
    let have = false;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, x = p.x + dx * t, y = p.y + dy * t, z = p.z + dz * t, gh = W && W.groundAt ? W.groundAt(x, z) : 0;
      if (y < gh + 0.05) return { x, y: gh + 0.05, z, hit: { normal: { x: 0, y: 1, z: 0 } } };
      if (W && W.blocked && !p.noWall) { const b = W.blocked(x, z, 0.15, y - gh); if (b) return { x, y, z, hit: { normal: b.nx !== undefined ? { x: b.nx, y: 0, z: b.nz } : { x: -dx / len, y: 0, z: -dz / len } } }; }
      if (!have) { targetsNear(p.x, p.y, p.z, len + 6, owner, near); have = true; }
      for (const tg of near) {
        if (tg.isVehicle) { const v = tg.v, s = v.state; if (y < s.y - 0.3 || y > s.y + v.dims.height + 0.4) continue; const cs = circlesOf(v); for (let k = 0; k < cs.length; k += 3) if ((x - cs[k]) ** 2 + (z - cs[k + 1]) ** 2 < (cs[k + 2] + 0.15) ** 2) return { x, y, z, hit: { target: tg, normal: { x: -dx / len, y: 0, z: -dz / len } } }; }
        else { const r = (tg.r || 0.5) + 0.1; if (y > tg.y - 0.3 && y < tg.y + (tg.h || 1.8) && (x - tg.x) ** 2 + (z - tg.z) ** 2 < r * r) return { x, y, z, hit: { target: tg, normal: { x: -dx / len, y: 0, z: -dz / len } } }; }
      }
    }
    return null;
  }
  sys = {
    mesh, vehicles: null, stamp: undefined,
    /** Cible la plus proche devant (x, z, direction unitaire dx/dz, portée, demi-cône en radians) : renvoie { t, d } ou null. */
    nearestAhead(x, z, dx, dz, range, cone, owner) {
      let best = null; const cs = Math.cos(cone);
      for (const t of targetsNear(x, 0, z, range, owner, near)) { if (t.isVehicle && t.v.destroyed) continue; const ex = t.x - x, ez = t.z - z, d = Math.hypot(ex, ez); if (d < 6 || d > range) continue; if ((ex * dx + ez * dz) / d < cs) continue; if (!best || d < best.d) best = { t, d }; }
      return best;
    },
    /** Déclare des cibles supplémentaires (piétons, créatures…) : fn() → [{ x, y, z, r, h, hurt(hp, info), ref }]. Renvoie un retrait. */
    addTargets(fn) { extra.push(fn); return () => { const i = extra.indexOf(fn); if (i >= 0) extra.splice(i, 1); }; },
    /** Lance un projectile : { kind: 'bullet' | 'rocket' | 'shell', x, y, z, dir:{x,y,z}, speed, dmg, splash, range, owner, weapon, homing, grav }. */
    spawn(o) {
      for (let k = 0; k < N; k++) {
        const p = P[ptr]; ptr = (ptr + 1) % N; if (p.on && k < N - 1) continue;
        const n = Math.hypot(o.dir.x, o.dir.y, o.dir.z) || 1;
        Object.assign(p, { on: true, kind: o.kind, x: o.x, y: o.y, z: o.z, vx: o.dir.x / n * o.speed, vy: o.dir.y / n * o.speed, vz: o.dir.z / n * o.speed, dmg: o.dmg, splash: o.splash || 0, owner: o.owner, weapon: o.weapon, homing: o.homing || 0, grav: o.grav || 0, life: o.range / o.speed, age: 0, accel: o.accel || 0, vmax: o.speed, noWall: false });
        if (o.kind === 'rocket') { const k2 = 0.4; p.vx *= k2; p.vy *= k2; p.vz *= k2; }
        return p;
      }
    },
    update(dt) {
      const st = ctx.time ? ctx.time.now : undefined; if (st !== undefined && st === sys.stamp) return; sys.stamp = st;          // une seule avance par image, que ce soit le véhicule ou le registre qui la demande
      let n = 0;
      for (const p of P) {
        if (!p.on) continue;
        p.age += dt; if (p.age >= p.life) { if (p.kind !== 'bullet') impact(p, p.x, p.y, p.z, {}); p.on = false; continue; }
        if (p.kind === 'rocket') {
          let sp = Math.hypot(p.vx, p.vy, p.vz); const want = Math.min(p.vmax, sp + 120 * dt), k = want / (sp || 1); p.vx *= k; p.vy *= k; p.vz *= k;
          if (p.homing > 0) {                                                                    // guidage doux vers la cible la plus proche dans le cône
            if (!p.target || p.target.gone) { let best = 1e9; targetsNear(p.x, p.y, p.z, 140, p.owner, near); for (const t of near) { const tx = t.x - p.x, tz = t.z - p.z, d = Math.hypot(tx, tz), dot = (tx * p.vx + tz * p.vz) / (d * (sp || 1) + 1e-6); if (dot > 0.9 && d < best && !(t.isVehicle && t.v.destroyed)) { best = d; p.target = t; } } }
            if (p.target) { const t = p.target, tx = t.x - p.x, ty = (t.y + 0.8) - p.y, tz = t.z - p.z, tl = Math.hypot(tx, ty, tz) || 1; sp = Math.hypot(p.vx, p.vy, p.vz); const a = Math.min(1, p.homing * dt); p.vx += (tx / tl * sp - p.vx) * a; p.vy += (ty / tl * sp - p.vy) * a; p.vz += (tz / tl * sp - p.vz) * a; }
          }
          dv.set(-p.vx, -p.vy, -p.vz).normalize(); pos.set(p.x, p.y, p.z); fx.flameBit(pos, 0.45, dv.x * 4, dv.y * 4, dv.z * 4);
        }
        if (p.grav) p.vy -= p.grav * dt;
        const x1 = p.x + p.vx * dt, y1 = p.y + p.vy * dt, z1 = p.z + p.vz * dt, h = testSegment(p, x1, y1, z1);
        if (h) { impact(p, h.x, h.y, h.z, h.hit); p.on = false; continue; }
        p.x = x1; p.y = y1; p.z = z1;
        if (n >= N) continue;
        // matrice : pavé allongé dans le sens de la vitesse
        const sp = Math.hypot(p.vx, p.vy, p.vz) || 1; dv.set(p.vx / sp, p.vy / sp, p.vz / sp); q.setFromUnitVectors(zf, dv);
        const len = p.kind === 'bullet' ? 1.6 : p.kind === 'rocket' ? 0.9 : 0.7, wid = p.kind === 'bullet' ? 0.05 : p.kind === 'rocket' ? 0.14 : 0.24;
        pos.set(p.x, p.y, p.z); sc.set(wid, wid, len); m4.compose(pos, q, sc); mesh.setMatrixAt(n, m4);
        if (p.kind === 'bullet') cc.setRGB(1, 0.9, 0.45); else if (p.kind === 'rocket') cc.setRGB(0.9, 0.9, 0.9); else cc.setRGB(0.2, 0.2, 0.2);
        mesh.setColorAt(n, cc); n++;
      }
      mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    clear() { for (const p of P) p.on = false; mesh.count = 0; },
    dispose() { ctx.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); systems.delete(ctx); },
  };
  systems.set(ctx, sys);
  return sys;
}

// ---------- points de fixation ----------
/** Position locale d'un emplacement d'arme sur le véhicule. */
export function mountPoint(v, slot) {
  const tpl = v._R.tpl, d = tpl.dims, I = tpl.interior || {};
  switch (slot) {
    case 'capot': { const a = tpl.hoodAnchor; return [a[0], a[1] + 0.02, a[2]]; }
    case 'flancs': { const w = tpl.wheels.find((q) => q[2]) || tpl.wheels[0]; return [0, 0, w ? w[1] : d.zFront + d.length * 0.25]; }
    case 'avant': return [0, 0, d.zFront];
    case 'arriere': return [0, d.height * 0.78, d.zBack - 0.55];
    default: return [0, d.height + 0.02, I.roofZ0 !== undefined ? (I.roofZ0 + I.roofZ1) / 2 : (d.zFront + d.zBack) / 2];     // 'toit'
  }
}

// ---------- modèles ----------
function buildModel(THREE, type, L, v) {
  const d = v._R.tpl.dims, B = (c, s, hex, tag) => boxPart(THREE, c, s, hex, tag || '', 'fixed'), root = new THREE.Group(), muzzles = [], spin = [];
  const mk = (parts) => { const a = assemble(parts, THREE), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(a.col, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, v._R.mats.fixed); m.castShadow = true; return m; };
  let turret = null;
  if (type === 'mitrailleuse') {
    root.add(mk([B([0, 0.07, 0], [0.46, 0.14, 0.46], GUN.dark)]));
    turret = new THREE.Group(); turret.position.y = 0.14; root.add(turret);
    const nb = L < 3 ? 1 : L < 5 ? 2 : 3, bl = 0.95 + 0.06 * L, parts = [B([0, 0.13, 0.05], [0.3, 0.24, 0.55], GUN.color), B([0.2, 0.1, 0.12], [0.14, 0.16, 0.3], GUN.olive)];
    if (L >= 2) parts.push(B([0, 0.17, -0.22], [0.52, 0.28, 0.05], GUN.dark));
    for (let i = 0; i < nb; i++) { const x = (i - (nb - 1) / 2) * 0.1; parts.push(B([x, 0.14, -0.3 - bl / 2], [0.05, 0.05, bl], GUN.steel), B([x, 0.14, -0.3 - bl], [0.08, 0.08, 0.1], GUN.dark)); muzzles.push(new THREE.Vector3(x, 0.14, -0.35 - bl)); }
    turret.add(mk(parts));
  } else if (type === 'roquettes') {
    const t = [1, 2, 3, 4, 4][L - 1], parts = [];
    for (const sx of [-1, 1]) {
      parts.push(B([sx * 0.5, 0.2, -0.1], [0.34 + (t > 2 ? 0.1 : 0), 0.3 + (t > 1 ? 0.12 : 0), 1.0], GUN.olive));
      for (let i = 0; i < t; i++) { const cx = sx * 0.5 + (t > 2 ? ((i % 2) - 0.5) * 0.18 : 0), cy = 0.2 + (t > 1 ? (i < 2 || t === 2 ? (i % 2 ? 0.1 : -0.1) : -0.04) : 0) + (t > 2 && i >= 2 ? 0.14 : 0); parts.push(B([cx, cy, -0.62], [0.1, 0.1, 0.16], GUN.red)); muzzles.push(new THREE.Vector3(cx, cy, -0.72)); }
    }
    root.add(mk(parts));
  } else if (type === 'canon') {
    root.add(mk([B([0, 0.06, 0], [0.8, 0.12, 0.8], GUN.dark)]));
    turret = new THREE.Group(); turret.position.y = 0.12; root.add(turret);
    const bl = 1.5 + 0.22 * L, parts = [B([0, 0.26, 0.05], [0.56, 0.34, 0.66], GUN.color), B([0, 0.3, -0.34], [0.64, 0.4, 0.06], GUN.dark)];
    const barrel = new THREE.Group(); barrel.position.set(0, 0.3, -0.3); barrel.rotation.x = 0.12; turret.add(barrel);
    barrel.add(mk([B([0, 0, -bl / 2], [0.2, 0.2, bl], GUN.steel), B([0, 0, -bl], [0.3, 0.3, 0.26], GUN.dark), B([0, 0, -bl * 0.3], [0.28, 0.28, 0.2], GUN.color)]));
    muzzles.push(new THREE.Vector3(0, 0, -bl - 0.2)); turret.add(mk(parts)); turret.userData.barrel = barrel;
  } else if (type === 'lames') {
    const r = 0.4 + 0.05 * L;
    for (const sx of [-1, 1]) {
      const arm = mk([B([sx * (d.width / 2 + 0.04), 0.5, 0], [0.12, 0.1, 0.5], GUN.dark)]); root.add(arm);
      const disc = mk([cylPart(THREE, [0, 0, 0], r, 0.06, 12, GUN.steel), cylPart(THREE, [0, 0, 0], r * 0.55, 0.1, 6, GUN.dark), cylPart(THREE, [0, 0, 0], r * 0.2, 0.14, 6, 0xd5d9de), ...[0, 1, 2, 3, 4, 5].map((i) => B([0, Math.sin(i * 1.047) * r * 1.02, Math.cos(i * 1.047) * r * 1.02], [0.05, 0.12, 0.12], 0xc6ccd2))]);
      const g = new THREE.Group(); g.position.set(sx * (d.width / 2 + 0.22), 0.5, 0); g.add(disc); root.add(g); spin.push(g);
    }
  } else if (type === 'pointes') {
    const n = 5 + L, parts = [B([0, 0.36, -0.1], [d.width * 0.92, 0.14, 0.18], GUN.dark)], sl = 0.35 + 0.06 * L;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (d.width * 0.84 / (n - 1)); parts.push(B([x, 0.36, -0.2 - sl / 2], [0.09, 0.09, sl], 0xc6ccd2), B([x, 0.36, -0.2 - sl - 0.04], [0.04, 0.04, 0.1], 0xe8ebee)); }
    root.add(mk(parts));
  }
  return { root, turret, muzzles, spin };
}

// ---------- une arme ----------
export function createWeapon(ctx, v, type, opts = {}) {
  const THREE = ctx.THREE, sys = weaponSystem(ctx), fx = createFx(ctx), S = WEAPON_STATS[type];
  if (!S) throw new Error('Arme inconnue : « ' + type + ' ». Disponibles : ' + WEAPON_TYPES.join(', '));
  const w = {
    type, slot: opts.slot || DEFAULT_SLOT[type], level: clamp(opts.level | 0 || 1, 1, 5), ammo: 0, mag: 0, reloading: 0, cd: 0, salvo: 0, salvoT: 0, mesh: null, aim: 0,
    get stats() { const o = {}; for (const k of Object.keys(S)) o[k] = Array.isArray(S[k]) && k !== 'cost' ? S[k][w.level - 1] : S[k]; return o; },
    upgradeCost() { return w.level >= 5 ? null : S.cost[w.level - 1]; },
    get passive() { return type === 'lames' || type === 'pointes'; },
  };
  let lastAimRange = 0, model = null; const wp = new THREE.Vector3(), wd = new THREE.Vector3(), tq = new THREE.Quaternion(), muz = new THREE.Vector3();
  function build() {
    if (model) { v.group.remove(model.root); model.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
    model = buildModel(THREE, type, w.level, v);
    const mp = mountPoint(v, w.slot); model.root.position.set(mp[0], mp[1], mp[2]); v.group.add(model.root); w.mesh = model.root;
    const st = w.stats; w.mag = st.mag || 0; w.ammo = Math.min(w.ammo || w.mag, w.mag) || w.mag;
    applyContact();
  }
  function applyContact() { const m = v.contactMul || (v.contactMul = { front: 1, side: 1, rear: 1 }); m.front = 1; m.side = 1; for (const o of Object.values(v.weapons || {})) { if (o.type === 'pointes') m.front = Math.max(m.front, o.stats.mul); if (o.type === 'lames') m.side = Math.max(m.side, o.stats.mul); } }
  w.applyContact = applyContact;
  w.reload = function reload() { if (w.passive || w.reloading > 0 || w.ammo >= w.mag) return false; w.reloading = w.stats.reload; w.salvo = 0; if (ctx.events) ctx.events.emit('weapon:reload', { vehicle: v, weapon: w }); return true; };
  w.upgrade = function upgrade() { if (w.level >= 5) return w.level; w.level++; build(); return w.level; };
  /** Tir (appelé par v.step avec les commandes, ou à la main). Renvoie vrai si un tir part. */
  w.fire = function fire() {
    if (w.passive || w.reloading > 0 || w.cd > 0) return false;
    if (w.ammo <= 0) { if (ctx.events) ctx.events.emit('weapon:empty', { vehicle: v, weapon: w }); w.reload(); return false; }
    const st = w.stats;
    if (type === 'roquettes') { if (w.salvo > 0) return false; w.salvo = Math.min(st.salvo, w.ammo); w.salvoT = 0; return true; }
    shoot(0);
    w.cd += type === 'mitrailleuse' ? 1 / st.rate : st.cooldown;                              // on garde le reste : cadence exacte même à 18 coups/s
    return true;
  };
  function shoot(mi) {
    const st = w.stats; (model.turret || model.root).updateWorldMatrix(true, false);
    const m = model.muzzles[mi % model.muzzles.length], node = type === 'canon' ? model.turret.userData.barrel : (model.turret || model.root);
    node.updateWorldMatrix(true, false); muz.copy(m).applyMatrix4(node.matrixWorld); wd.set(0, 0, -1).transformDirection(node.matrixWorld);
    if (type === 'canon') {                                              // tir à l'arc : l'élévation est calculée pour la portée (cible la plus proche devant, ou c.aimRange)
      const g = 14, vv = st.speed, h = Math.hypot(wd.x, wd.z) || 1, lock = lastAimRange > 0 ? { d: lastAimRange } : sys.nearestAhead(muz.x, muz.z, wd.x / h, wd.z / h, st.range, 0.25, v);
      if (lock) { const th = 0.5 * Math.asin(clamp(g * lock.d / (vv * vv), 0, 1)); const hdir = Math.atan2(-wd.x, -wd.z); wd.set(-Math.sin(hdir) * Math.cos(th), Math.sin(th), -Math.cos(hdir) * Math.cos(th)); }
    }
    if (type === 'mitrailleuse') { const sp = st.spread * Math.PI / 180; wd.x += (Math.random() - 0.5) * sp; wd.y += (Math.random() - 0.5) * sp; wd.z += (Math.random() - 0.5) * sp; wd.normalize(); }
    w.ammo--; const o = { x: muz.x, y: muz.y, z: muz.z, dir: wd, owner: v, weapon: w };
    if (type === 'mitrailleuse') Object.assign(o, { kind: 'bullet', speed: st.speed, dmg: st.dmg, range: st.range });
    else if (type === 'roquettes') Object.assign(o, { kind: 'rocket', speed: st.speed, dmg: st.dmg, splash: st.splash, range: st.range, homing: st.homing });
    else Object.assign(o, { kind: 'shell', speed: st.speed, dmg: st.dmg, splash: st.splash, range: st.range, grav: 14 });
    sys.spawn(o);
    fx.muzzleFlash(muz, wd, type === 'canon' ? 1.8 : type === 'roquettes' ? 1.1 : 0.8);
    if (ctx.events) ctx.events.emit('weapon:fire', { vehicle: v, weapon: w, type, point: { x: muz.x, y: muz.y, z: muz.z } });
    if (w.ammo <= 0) w.reload();
  }
  /** Avance l'arme d'un pas : tourelle vers `aim` (angle monde), cadence, salve, rechargement, lames qui tournent. */
  w.update = function update(dt, c) {
    w.cd -= dt; if (w.cd < -dt) w.cd = -dt;
    if (w.reloading > 0) { w.reloading -= dt; if (w.reloading <= 0) { w.reloading = 0; w.ammo = w.mag; } }
    if (model.turret) {
      const want = c.aim !== undefined ? c.aim - v.state.yaw : 0; let dd = want - w.aim; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); w.aim += clamp(dd, -6 * dt, 6 * dt); model.turret.rotation.y = w.aim;
      if (type === 'canon') { lastAimRange = c.aimRange || 0; if (c.aimPitch !== undefined) model.turret.userData.barrel.rotation.x = clamp(c.aimPitch, 0, 0.7); }
    }
    for (const g of model.spin) g.rotation.x += (v.destroyed ? 0 : 14 + Math.abs(v.state.speed) * 0.6) * dt;
    if (w.salvo > 0 && w.reloading <= 0) { w.salvoT -= dt; while (w.salvoT <= 0 && w.salvo > 0 && w.ammo > 0) { shoot(w.ammo + w.salvo); w.salvo--; w.salvoT += 0.12; } if (w.salvo <= 0) w.cd = 0.4; }
    if (w.passive) return;
    const want = type === 'mitrailleuse' ? c.fire : type === 'roquettes' ? c.fire2 : c.fire3;
    if (want && !v.destroyed) { if (type === 'mitrailleuse') { let guard = 4; while (w.cd <= 0 && guard-- > 0 && w.fire()); } else w.fire(); }
    if (c.reload) w.reload();
  };
  w.dispose = function dispose() { if (model) { v.group.remove(model.root); model.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); model = null; } };
  build(); w.ammo = w.mag;
  return w;
}
