// Suivi des cascades d'un véhicule : sauts (décollage, temps en l'air, atterrissage, distance), tricks, distance de route, argent.
// Indépendant des jeux : il ne lit que `vehicle.state` (x, z, y, onGround, alt, vy, speed…) et, pour les rotations, `vehicle.group.quaternion`.
// Utilisation : appeler tracker.update(dt) à chaque pas, APRÈS vehicle.step (et après l'aide de pilotage en l'air si on s'en sert).
import { resolveConfig } from './config.js';
import * as Q from './quat.js';
import { jumpRewardRaw, trickReward, roadReward, comboMultiplier } from './money.js';

const TAU = Math.PI * 2, DEG = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LABELS = { barrelRoll: 'Tonneau', backflip: 'Saut en arrière', frontflip: 'Saut en avant', spin: 'Vrille', twoWheels: 'Deux roues', perfectLanding: 'Atterrissage parfait' };
const ROTATION_TRICKS = ['barrelRoll', 'backflip', 'frontflip', 'spin'];   // comptent pour l'enchaînement

/**
 * @param {object} vehicle  objet de common/vehicles (ou tout objet { state, group?, world? })
 * @param {object} [opts]
 * @param {(x:number,z:number)=>number} [opts.groundAt]  hauteur du sol (défaut : vehicle.world.groundAt) ; sert si state.onGround / state.alt manquent
 * @param {string|object} [opts.config]  'libre' | 'goofy' | 'arcade' | { preset, …réglages } (voir config.js)
 * @param {{on:Function, emit:Function}} [opts.events]  ctx.events : le tracker y relaie ses événements (« stunts:jump »…) et suit « world:rebase »
 * @param {(x:number,z:number)=>string} [opts.surfaceAt]  surface du sol ('road'…) ; défaut vehicle.world.surface
 */
export function createStuntTracker(vehicle, opts = {}) {
  if (!vehicle || !vehicle.state) throw new Error('createStuntTracker : il faut un véhicule avec .state');
  const cfg = resolveConfig(opts.config);
  const bus = opts.events && typeof opts.events.emit === 'function' ? opts.events : null;
  const groundFn = () => opts.groundAt || (vehicle.world && vehicle.world.groundAt) || null;
  const surfaceFn = () => opts.surfaceAt || (vehicle.world && vehicle.world.surface ? (x, z) => vehicle.world.surface(x, z) : null);

  // ---- événements ----
  const listeners = {}, observers = new Set();
  const on = (name, fn) => { (listeners[name] = listeners[name] || new Set()).add(fn); return () => off(name, fn); };
  const off = (name, fn) => { listeners[name] && listeners[name].delete(fn); };
  function emit(name, payload) {
    const set = listeners[name];
    if (set) for (const fn of [...set]) { try { fn(payload); } catch (e) { reportError(e); } }
    if (bus) bus.emit('stunts:' + name, payload);
  }
  function reportError(e) { if (typeof globalThis.reportError === 'function') globalThis.reportError(e); else setTimeout(() => { throw e; }); }

  // ---- état ----
  let paidStep = 0, lastJump = null;                                  // argent versé pendant le dernier update ; dernier atterrissage
  let enabled = true, clock = 0, mult = 1, prev = null, wasGrounded = null, air = null, lastLand = -1e9, chain = 0;
  let pendRoad = 0, roadFrac = 0, surfT = 0, surfOk = true, capT0 = 0, capSpent = 0;
  const tw = { armed: true, t: 0 };
  const stats = {
    jumps: 0, bails: 0, bestJump: 0, bestAirTime: 0, bestHeight: 0, bestTrickScore: 0, tricks: 0, trickPoints: 0,
    distanceRoad: 0, distanceAll: 0, money: { jump: 0, trick: 0, distance: 0, total: 0 },
  };
  const q = Q.identity(), qPrev = Q.identity(), dq = Q.identity(), rv = { x: 0, y: 0, z: 0 }, ax = { upY: 1, rightY: 0, fwdY: 0 };
  // Instantané lu par l'affichage (même objet à chaque fois : aucune allocation par image).
  const snap = { airborne: false, confirmed: false, airTime: 0, distance: 0, height: 0, maxHeight: 0, tilt: 0, estimate: 0, trickPoints: 0, combo: 0, comboMult: 1, farm: 1, rotation: { pitch: 0, roll: 0, yaw: 0 }, dt: 0, clock: 0 };

  function readAttitude(out) {
    const g = vehicle.group, gq = g && g.quaternion;
    if (gq && typeof gq.x === 'number') return Q.copy(gq, out);
    const s = vehicle.state;                                          // repli : angles d'Euler de la physique (ordre XYZ, comme vehicle.js)
    return Q.fromEulerXYZ(s.pitch || 0, s.yaw || 0, s.roll || 0, out);
  }
  function isGrounded(s) {
    if (typeof s.onGround === 'boolean') return s.onGround;
    const G = groundFn();
    return G ? s.y - G(s.x, s.z) < 0.15 : true;
  }
  function heightAbove(s) {
    if (typeof s.alt === 'number') return Math.max(0, s.alt);
    const G = groundFn();
    return G ? Math.max(0, s.y - G(s.x, s.z)) : 0;
  }

  // ---- argent ----
  const scale = () => cfg.money.multiplier * mult;
  function pay(amount, source, extra) {
    amount = Math.round(amount);
    if (amount <= 0) return 0;
    stats.money[source] = (stats.money[source] || 0) + amount; stats.money.total += amount; paidStep += amount;
    emit('money', Object.assign({ amount, source, total: stats.money.total }, extra));
    return amount;
  }

  // ---- distance de route ----
  function onRoadNow(dt, s) {
    const fn = surfaceFn(), mode = cfg.distance.mode === 'auto' ? (fn ? 'road' : 'all') : cfg.distance.mode;
    if (mode === 'all' || !fn) return true;
    surfT -= dt;
    if (surfT <= 0) { surfT = cfg.distance.sampleEvery; surfOk = cfg.distance.surfaces.includes(fn(s.x, s.z)); }
    return surfOk;
  }
  function flushDistance() {
    if (pendRoad <= 0) return;
    const delta = pendRoad; pendRoad = 0;
    roadFrac += roadReward(cfg, delta) * scale();                    // on garde les fractions : 0,4 $ par palier ne doit pas valoir 0 pour toujours
    let money = Math.floor(roadFrac); roadFrac -= money;
    const cap = cfg.distance.capPerMinute;
    if (cap > 0) {                                                    // plafond par minute (anti-bourrinage : Arcade)
      if (clock - capT0 >= 60) { capT0 = clock; capSpent = 0; }
      money = Math.max(0, Math.min(money, cap - capSpent)); capSpent += money;
    }
    emit('distance', { delta, road: stats.distanceRoad, all: stats.distanceAll, money });
    pay(money, 'distance', { delta });
  }

  // ---- tricks ----
  function addTrick(type, count, dir, points, pending) {
    const prevT = air.tricks[type];
    const t = air.tricks[type] = { type, count, dir, points: (prevT ? prevT.points : 0) + points };
    t.degrees = type === 'spin' ? count * 180 : count * 360;
    t.name = LABELS[type];
    t.label = type === 'spin' ? `${LABELS[type]} ${t.degrees}°` : (count > 1 ? `${LABELS[type]} ×${count}` : LABELS[type]);
    stats.tricks++; air.raw += points;
    const distinct = air.combo = ROTATION_TRICKS.filter((k) => air.tricks[k]).length;
    emit('trick', { type, name: t.name, label: t.label, count, degrees: t.degrees, dir, points, total: t.points, combo: distinct, pending });
  }
  function bump(type, value, unit, tol, dir) {
    const n = Math.floor((value + tol) / unit);
    while (air.counts[type] < n) {
      const k = ++air.counts[type];
      addTrick(type, k, dir, Math.round(cfg.tricks.points[type] * (1 + cfg.tricks.repeatStep * (k - 1))), true);
    }
  }
  function checkTricks() {
    const a = air.acc, tol = cfg.tricks.tolerance;
    bump('barrelRoll', Math.abs(a.z), TAU, tol.roll, a.z > 0 ? 'left' : 'right');
    if (a.x >= 0) bump('backflip', a.x, TAU, tol.flip, 'back'); else bump('frontflip', -a.x, TAU, tol.flip, 'front');
    bump('spin', Math.abs(a.y), Math.PI, tol.spin, a.y > 0 ? 'left' : 'right');
  }
  // Deux roues : inclinaison latérale tenue assez longtemps, au sol, à vitesse suffisante (une fois, puis il faut se redresser).
  function twoWheelsStep(dt, s) {
    const L = cfg.landing, lean = Math.abs(Math.asin(clamp(ax.rightY, -1, 1))) * DEG;
    const sp = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
    const ok = lean >= L.twoWheelsMin && lean <= L.twoWheelsMax && ax.upY > 0.1 && sp >= L.twoWheelsMinSpeed;
    if (ok && tw.armed) {
      tw.t += dt;
      if (tw.t >= L.twoWheelsHold) {
        tw.armed = false;
        const points = cfg.tricks.points.twoWheels, money = Math.round(trickReward(cfg, points, 1) * scale());
        stats.tricks++; stats.trickPoints += points;
        emit('trick', { type: 'twoWheels', name: LABELS.twoWheels, label: LABELS.twoWheels, count: 1, degrees: Math.round(lean), dir: ax.rightY > 0 ? 'right' : 'left', points, total: points, combo: 1, pending: false, landing: clock - lastLand < 1.5, money });
        pay(money, 'trick', { type: 'twoWheels' });
      }
    } else if (!ok) { tw.t = 0; if (lean < L.twoWheelsRearm) tw.armed = true; }
  }

  // ---- saut ----
  function takeoff(s) {
    Q.copy(q, qPrev);                                                   // la rotation sur la rampe ne compte pas
    const J = cfg.jump, chainNow = clock - lastLand < J.farmWindow ? chain + 1 : 0;   // anti-bourrinage : connu dès le décollage
    air = { chain: chainNow, farm: Math.max(J.farmFloor, Math.pow(J.farmDecay, chainNow)), raw: 0, combo: 0, t: 0, clock0: clock, x0: s.x, z0: s.z, y0: s.y, maxAlt: 0, lastVy: s.vy || 0, confirmed: false, acc: { x: 0, y: 0, z: 0 }, counts: { barrelRoll: 0, backflip: 0, frontflip: 0, spin: 0 }, tricks: {} };
  }
  function airStep(dt, s) {
    air.t += dt;
    const alt = heightAbove(s); if (alt > air.maxAlt) air.maxAlt = alt;
    Q.delta(qPrev, q, dq); Q.toRotVec(dq, rv);                         // rotation de cette image, dans le repère du véhicule
    air.acc.x += rv.x; air.acc.y += rv.y; air.acc.z += rv.z;
    if (cfg.tricks.enabled) checkTricks();
    air.lastVy = s.vy || 0;
    if (!air.confirmed && air.t >= cfg.jump.confirmTime) {
      air.confirmed = true;
      emit('jump', { x: air.x0, z: air.z0, y: air.y0, speed: Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0), vy: s.vy || 0 });
    }
  }
  function land(s) {
    const a = air; air = null;
    if (!a.confirmed) return;                                           // simple bosse
    const J = cfg.jump, L = cfg.landing;
    const distance = Math.hypot(s.x - a.x0, s.z - a.z0), impact = Math.max(0, -a.lastVy);
    const tilt = Math.acos(clamp(ax.upY, -1, 1)) * DEG, bail = tilt > L.bailTilt;
    const counted = distance >= J.minDistance && a.t >= J.minAirTime;
    // atterrissage parfait : bien à plat, sans choc, sur un vrai saut
    if (cfg.tricks.enabled && !bail && counted && tilt <= L.perfectTilt && impact <= L.perfectImpact) { air = a; addTrick('perfectLanding', 1, null, cfg.tricks.points.perfectLanding, false); air = null; }
    const list = Object.keys(a.tricks).map((k) => ({ type: k, name: a.tricks[k].name, label: a.tricks[k].label, count: a.tricks[k].count, degrees: a.tricks[k].degrees, dir: a.tricks[k].dir, points: a.tricks[k].points }));
    const rawPoints = list.reduce((n, t) => n + t.points, 0);
    const combo = ROTATION_TRICKS.filter((k) => a.tricks[k]).length, comboMult = comboMultiplier(cfg, combo);
    const trickPoints = Math.round(rawPoints * (bail ? L.bailKeep : 1));
    // anti-bourrinage : enchaîner des sauts à la suite rapporte de moins en moins
    chain = a.chain; const farm = a.farm;
    const jumpMoney = counted ? Math.round(jumpRewardRaw(cfg, distance, a.t, a.maxAlt) * farm * scale()) : 0;
    const trickMoney = Math.round(trickReward(cfg, trickPoints, comboMult) * scale());
    const money = jumpMoney + trickMoney;
    const record = { distance: counted && distance > stats.bestJump, airTime: counted && a.t > stats.bestAirTime, height: counted && a.maxAlt > stats.bestHeight, trickScore: trickPoints > stats.bestTrickScore };
    stats.jumps++; if (bail) stats.bails++; stats.trickPoints += trickPoints;
    if (counted) { stats.bestJump = Math.max(stats.bestJump, distance); stats.bestAirTime = Math.max(stats.bestAirTime, a.t); stats.bestHeight = Math.max(stats.bestHeight, a.maxAlt); }
    stats.bestTrickScore = Math.max(stats.bestTrickScore, trickPoints);
    lastLand = clock; tw.t = 0;
    lastJump = { x: s.x, z: s.z, from: { x: a.x0, z: a.z0 }, distance, airTime: a.t, height: a.maxAlt, impact, tilt, clean: !bail, bail, perfect: !!a.tricks.perfectLanding, counted, tricks: list, trickPoints, combo, comboMult, farm, jumpMoney, trickMoney, money, record };
    emit('land', lastJump);
    pay(jumpMoney, 'jump', { distance }); pay(trickMoney, 'trick', { tricks: list.length });
  }

  function cancelAir() { air = null; }
  function notify() {
    snap.airborne = !!air; snap.confirmed = !!(air && air.confirmed);
    if (air) {
      const s = vehicle.state;
      snap.airTime = air.t; snap.distance = Math.hypot(s.x - air.x0, s.z - air.z0); snap.height = heightAbove(s); snap.maxHeight = air.maxAlt;
      snap.rotation.pitch = air.acc.x * DEG; snap.rotation.roll = air.acc.z * DEG; snap.rotation.yaw = air.acc.y * DEG;
      // gain si l'on se posait maintenant, proprement (sert à l'affichage en direct)
      const J = cfg.jump, counted = snap.distance >= J.minDistance && air.t >= J.minAirTime;
      snap.combo = air.combo; snap.comboMult = comboMultiplier(cfg, air.combo); snap.trickPoints = air.raw; snap.farm = air.farm;
      snap.estimate = Math.round((counted ? jumpRewardRaw(cfg, snap.distance, air.t, air.maxAlt) * air.farm : 0) * scale() + trickReward(cfg, air.raw, snap.comboMult) * scale());
    } else { snap.estimate = 0; snap.trickPoints = 0; snap.combo = 0; snap.comboMult = 1; snap.farm = 1; snap.airTime = 0; snap.height = 0; snap.rotation.pitch = snap.rotation.roll = snap.rotation.yaw = 0; }
    snap.tilt = Math.acos(clamp(ax.upY, -1, 1)) * DEG;
    for (const fn of observers) fn(snap);
  }

  // ---- boucle ----
  /** À appeler une fois par pas. Renvoie l'argent versé pendant ce pas (0 le plus souvent) : pratique pour un jeu qui préfère sonder aux événements. */
  function update(dt) {
    paidStep = 0; clock += dt; snap.dt = dt; snap.clock = clock;
    const s = vehicle.state;
    if (!enabled || !s) { prev = null; wasGrounded = null; cancelAir(); notify(); return 0; }
    const suspended = (cfg.ignoreFlying && (s.flying || vehicle.kind === 'heli')) || vehicle.destroyed;
    readAttitude(q); Q.axes(q, ax);
    if (suspended) { cancelAir(); wasGrounded = true; prev = { x: s.x, z: s.z }; Q.copy(q, qPrev); notify(); return 0; }
    // téléportation (place, reset, recentrage non signalé) : on abandonne le saut en cours et on ne compte pas de distance
    let moved = 0;
    if (prev) {
      moved = Math.hypot(s.x - prev.x, s.z - prev.z);
      const vh = Math.hypot(s.vx || 0, s.vz || 0) || Math.abs(s.speed || 0);
      if (moved > 8 + vh * Math.max(dt, 1 / 60) * 4) { cancelAir(); moved = 0; wasGrounded = null; }
    }
    prev = prev || { x: s.x, z: s.z }; prev.x = s.x; prev.z = s.z;
    const grounded = isGrounded(s);
    if (wasGrounded === null) { wasGrounded = grounded; Q.copy(q, qPrev); }
    if (grounded) {
      if (wasGrounded && moved > 0 && (cfg.distance.countReverse || s.speed === undefined || s.speed > -0.3)) {
        stats.distanceAll += moved;
        if (onRoadNow(dt, s)) { stats.distanceRoad += moved; pendRoad += moved; if (pendRoad >= cfg.distance.step) flushDistance(); }
      }
      if (cfg.tricks.enabled) twoWheelsStep(dt, s);
    }
    if (wasGrounded && !grounded) takeoff(s);
    if (air) { airStep(dt, s); if (grounded) land(s); }
    wasGrounded = grounded; Q.copy(q, qPrev);
    notify();
    return paidStep;
  }

  // Recentrage de l'origine flottante : mêmes valeurs que vehicle.rebase(dx, dz) (« world:rebase » est suivi tout seul si `events` est donné).
  function rebase(dx, dz) {
    if (prev) { prev.x -= dx; prev.z -= dz; }
    if (air) { air.x0 -= dx; air.z0 -= dz; }
  }
  const offRebase = bus && bus.on ? bus.on('world:rebase', (p) => p && rebase(p.dx, p.dz)) : null;

  return {
    on, off, update, rebase, config: cfg, stats,
    /** Instantané de l'état en cours (même objet à chaque appel). */
    get state() { return snap; },
    get airborne() { return !!air; },
    /** Charge utile du dernier événement `land` (null avant le premier saut) : { distance, airTime, tricks, money… }. */
    get lastJump() { return lastJump; },
    /** Appelle fn(instantané) à la fin de chaque update (c'est ce qu'utilise le HUD). Renvoie la fonction qui arrête l'abonnement. */
    observe(fn) { observers.add(fn); return () => observers.delete(fn); },
    /** Active/désactive le suivi (désactivé : rien n'est compté, un saut en cours est abandonné). */
    setEnabled(on) { enabled = !!on; if (!enabled) { cancelAir(); prev = null; wasGrounded = null; } },
    /** Multiplicateur d'argent à l'exécution (boutique, niveau, bonus…), en plus de config.money.multiplier. */
    setMultiplier(m) { mult = Math.max(0, Number(m) || 0); },
    /** Paie tout de suite la distance de route déjà parcourue mais pas encore versée (sinon elle l'est tous les `step` mètres). */
    flushDistance,
    /** Après une téléportation voulue (respawn) : abandonne le saut en cours et la distance en attente, sans payer. */
    reset() { cancelAir(); prev = null; wasGrounded = null; pendRoad = 0; roadFrac = 0; tw.t = 0; tw.armed = true; lastLand = -1e9; chain = 0; },
    dispose() { if (offRebase) offRebase(); observers.clear(); for (const k in listeners) listeners[k].clear(); air = null; },
  };
}
