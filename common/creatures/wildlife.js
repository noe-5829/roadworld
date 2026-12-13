// Comportement des animaux sauvages : troupeaux qui broutent et se déplacent ensemble, têtes qui regardent le joueur,
// alerte (immobile, tête haute, face à la menace), fuite (course loin de la menace, tout le troupeau d'un coup), retour au calme.
// Le jeu fournit le terrain en petites fonctions et la position du joueur ; les animaux sont des membres de foules instanciées.
//   const wild = createWildlife({ THREE, style, parent: scene, crowds?, groundAt(x,z), accept(x,z), radius: 160 });
//   wild.addPlan(planSpawn('plains', { monsters: false, anchor, heading }));        // ou wild.spawn('plains', ctx)
//   wild.update(dt, { x, y, z, speed }, [{ x, z }])      // focus = joueur/caméra ; speed (m/s) élargit la distance de fuite ; menaces en plus
// Les bêtes se tuent (combat.js : wild.targets()) : une touchée fait fuir son troupeau, `evasion` (0–1, défaut 0,5) règle leur esquive (plus bas = plus faciles à toucher),
// les cadavres restent `corpse` secondes puis disparaissent ; onKill(créature, troupeau) prévient le jeu.
// Si tu passes `crowds`, c'est TOI qui appelles crowds.update(dt, camera.position, forward) (un seul appel par image pour tout le monde).
import { createCrowdSet } from './crowd.js';
import { createCreature } from './creature.js';
import { META } from './registry.js';
import { planSpawn } from './spawn.js';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
const headingTo = (dx, dz) => Math.atan2(-dx, -dz);               // avant du modèle = −Z

/**
 * Tempérament par espèce : flight = distance (m) à laquelle ça s'enfuit d'un joueur immobile (augmentée avec sa vitesse) ;
 * graze = part du temps passée à brouter/picorer ; curious = envie de regarder le joueur ; herd = taille de groupe respectée.
 */
export const BEHAVIOUR = {
  deer: { flight: 28, graze: 0.55, curious: 0.5 }, wolf: { flight: 14, graze: 0.15, curious: 0.9 }, hare: { flight: 14, graze: 0.5, curious: 0.3 },
  fox: { flight: 16, graze: 0.2, curious: 0.7 }, lizard: { flight: 6, graze: 0.1, curious: 0.2 }, scorpion: { flight: 3.5, graze: 0.1, curious: 0.1 },
  cow: { flight: 9, graze: 0.7, curious: 0.6 }, sheep: { flight: 14, graze: 0.7, curious: 0.4 }, ibex: { flight: 24, graze: 0.5, curious: 0.5 },
  dahu: { flight: 14, graze: 0.6, curious: 0.8 }, dog: { flight: 0, graze: 0.1, curious: 1 }, pigeon: { flight: 7, graze: 0.7, curious: 0.2 },
};
const DEFAULT = { flight: 12, graze: 0.4, curious: 0.4 };

export function createWildlife(opts) {
  const o = opts || {}, THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined), rng = o.rng || Math.random;
  const R = o.radius || 160, ground = o.groundAt || (() => 0), accept = o.accept || null, ev = o.evasion === undefined ? 0.5 : o.evasion;   // evasion 0–1 : 1 = esquive vive ; 0,5 : on peut les toucher
  const ownsCrowds = !o.crowds, crowds = o.crowds || createCrowdSet({ THREE, style: o.style, parent: o.parent });
  const herds = [];

  function makeMember(e) {
    let m = crowds.acquire(e.type, e.variant), ind = false;
    if (!m) {
      if (o.individual === false) return null;
      try { m = createCreature(e.type, { THREE, style: o.style, variant: e.variant, shadows: false }); } catch (err) { return null; }   // modèle de la bibliothèque pas encore chargé : on saute (loadLibrary d'abord)
      if (o.parent) o.parent.add(m.group); ind = true;
    }
    const sc = 0.92 + rng() * 0.16; m.group.scale.set(sc, sc, sc);
    return { m, ind, x: e.x, z: e.z, h: e.yaw, sp: 0, turn: 0, st: 'graze', t: rng() * 4, ox: 0, oz: 0, lt: rng() * 3, lookF: false };
  }
  /** Prend un plan de planSpawn (entrées animal avec `herd`) et fait vivre les troupeaux. Retourne le nombre de troupeaux ajoutés. */
  function addPlan(plan) {
    const groups = new Map();
    for (const e of plan.animals) { const k = e.herd === undefined ? 'solo' + groups.size : e.herd; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    let n = 0;
    for (const list of groups.values()) {
      const B = BEHAVIOUR[list[0].type] || BEHAVIOUR[META[list[0].type] && META[list[0].type].behaves] || DEFAULT, members = [];
      for (const e of list) { const mm = makeMember(e); if (mm) members.push(mm); }
      if (!members.length) continue;
      const L = members[0], hd = { type: list[0].type, B, members, mode: 'graze', modeT: 2 + rng() * 6, wx: L.x, wz: L.z, hx: L.x, hz: L.z, state: 'calm', stateT: 0, tx: 0, tz: 0 };
      members.forEach((mm, i) => { mm.ox = i ? (rng() - 0.5) * 6 : 0; mm.oz = i ? 1 + rng() * 4 : 0; mm.y = ground(mm.x, mm.z); mm.m.group.position.set(mm.x, mm.y, mm.z); mm.m.group.rotation.y = mm.h; });
      members.forEach((mm) => {
        mm.m.onDamage = (a, info) => { const s = info && (info.from || info.point); panic(hd, s ? s.x : mm.x, s ? s.z : mm.z + 5); };
        mm.m.onDeath = () => { if (o.onKill) o.onKill(mm.m, hd); };
      });
      herds.push(hd); n++;
    }
    return n;
  }
  function panic(hd, x, z) {                                   // une bête touchée : tout le troupeau déguerpit, à l'opposé du tireur
    if (hd.state !== 'flee') { hd.state = 'flee'; hd.stateT = 0; }
    hd.tx = x; hd.tz = z; hd.members.forEach((mm) => { mm.st = 'flee'; mm.t = 0.1 + rng() * 0.25; });
  }
  function pickWaypoint(hd, L) {
    for (let i = 0; i < 8; i++) {
      const a = rng() * TAU, d = 6 + rng() * 22, x = hd.hx + Math.cos(a) * d, z = hd.hz + Math.sin(a) * d;
      if (!accept || accept(x, z)) { hd.wx = x; hd.wz = z; return; }
    }
    hd.wx = L.x; hd.wz = L.z;
  }
  function removeHerd(i) { for (const mm of herds[i].members) { mm.m.lookOff(); mm.m.dispose(); } herds.splice(i, 1); }

  function stepMember(hd, mm, dt, desiredH, desiredSp, fast, focus, threat) {
    const m = mm.m, run = fast;
    let dh = wrap(desiredH - mm.h);
    const maxTurn = (run ? 3.6 * (0.55 + 0.45 * ev) : 1.7) * (1 - clamp(mm.sp / (m.info.runSpeed * 1.6), 0, 0.6)), tr = clamp(dh * 4, -maxTurn, maxTurn);
    mm.turn += (tr - mm.turn) * Math.min(1, dt * 8); mm.h += mm.turn * dt;
    const acc = run ? 7 * (0.7 + 0.3 * ev) : 2.2, dec = run ? 9 : 3.5;
    mm.sp += clamp(desiredSp - mm.sp, -dec * dt, acc * dt);
    let nx = mm.x - Math.sin(mm.h) * mm.sp * dt, nz = mm.z - Math.cos(mm.h) * mm.sp * dt;
    if (accept && mm.sp > 0.05 && !accept(mm.x - Math.sin(mm.h) * 1.6, mm.z - Math.cos(mm.h) * 1.6)) { mm.h += 1.6 * dt; mm.sp *= 0.9; nx = mm.x; nz = mm.z; }   // eau, route… : on tourne
    mm.x = nx; mm.z = nz;
    const gy = ground(mm.x, mm.z); mm.y += (gy - mm.y) * Math.min(1, dt * 10);
    m.group.position.set(mm.x, mm.y, mm.z); m.group.rotation.y = mm.h;
    m.setSpeed(mm.sp < 0.06 ? 0 : mm.sp); m.bank = clamp(mm.turn * 0.3, -0.45, 0.45);
    // regard : la menace en alerte, parfois le joueur quand tout est calme
    if (threat) { m.lookAt(threat.x, threat.z, 1); }
    else if (focus) {
      mm.lt -= dt;
      if (mm.lt <= 0) { mm.lt = 2 + rng() * 5; mm.lookF = Math.hypot(focus.x - mm.x, focus.z - mm.z) < 70 && rng() < hd.B.curious; }
      if (mm.lookF) m.lookAt(focus.x, focus.z, 0.85); else m.lookOff();
    }
  }

  function update(dt, focus, threats) {
    const f = focus, extra = threats || [];
    const fx = f.x, fz = f.z, fs = clamp(f.speed || 0, 0, 40);
    for (let i = herds.length - 1; i >= 0; i--) {
      const hd = herds[i], B = hd.B;
      for (let k = hd.members.length - 1; k >= 0; k--) { const mm = hd.members[k]; if (mm.m.dead && mm.m.removable) { mm.m.lookOff(); mm.m.dispose(); hd.members.splice(k, 1); } }   // cadavre disparu
      if (!hd.members.length) { herds.splice(i, 1); continue; }
      if (hd.members[0].m.dead) { const k = hd.members.findIndex((q) => !q.m.dead); if (k > 0) { const t0 = hd.members[0]; hd.members[0] = hd.members[k]; hd.members[k] = t0; } }
      const L = hd.members[0];
      if (L.m.dead) { for (const mm of hd.members) if (mm.ind) mm.m.update(dt); continue; }   // troupeau entièrement abattu : les corps restent un moment
      if (Math.hypot(L.x - fx, L.z - fz) > R * 1.3) { removeHerd(i); continue; }
      // --- menace la plus pressante (rapport distance / distance de fuite) ---
      let best = Infinity, bx = 0, bz = 0;
      if (B.flight > 0) {
        const eff = B.flight * (1 + fs / 25);
        for (const mm of hd.members) {
          let r = Math.hypot(mm.x - fx, mm.z - fz) / eff; if (r < best) { best = r; bx = fx; bz = fz; }
          for (const t of extra) { r = Math.hypot(mm.x - t.x, mm.z - t.z) / (B.flight * 1.2); if (r < best) { best = r; bx = t.x; bz = t.z; } }
        }
      }
      hd.stateT += dt;
      if (best < 1 && hd.state !== 'flee') { hd.state = 'flee'; hd.stateT = 0; hd.members.forEach((mm) => { mm.st = 'flee'; mm.t = (0.25 + rng() * 0.5) * (1.5 - ev); }); }   // réaction plus lente si evasion basse   // tout le troupeau déguerpit, avec un léger décalage
      else if (best < 1.9 && hd.state === 'calm') { hd.state = 'alert'; hd.stateT = 0; }
      else if (hd.state === 'alert' && (best > 2.4 && hd.stateT > 2.2)) { hd.state = 'calm'; hd.stateT = 0; }
      else if (hd.state === 'flee' && best > 2.6 && hd.stateT > 3.5) { hd.state = 'calm'; hd.mode = 'move'; hd.modeT = 6; hd.stateT = 0; hd.hx = L.x; hd.hz = L.z; pickWaypoint(hd, L); }
      if (best < Infinity && hd.state !== 'flee') { hd.tx = bx; hd.tz = bz; }
      if (hd.state === 'flee' && best < Infinity) { hd.tx = bx; hd.tz = bz; }

      // --- au calme : alternance brouter / se déplacer vers un point de passage ---
      if (hd.state === 'calm') {
        hd.modeT -= dt;
        if (hd.modeT <= 0) {
          if (hd.mode === 'graze') { hd.mode = 'move'; hd.modeT = 4 + rng() * 7; pickWaypoint(hd, L); }
          else { hd.mode = 'graze'; hd.modeT = (6 + rng() * 12) * (0.4 + B.graze); }
          if (B.graze < 0.2 && hd.mode === 'graze') hd.modeT *= 0.4;
        }
      }
      const walk = L.m.info.walkSpeed, runS = L.m.info.runSpeed;
      for (let k = 0; k < hd.members.length; k++) {
        const mm = hd.members[k], lead = hd.members[0];
        if (mm.m.dead) { if (mm.ind) mm.m.update(dt); continue; }                     // une bête morte ne bouge plus (sa chute est animée par sa foule)
        mm.m.alert += ((hd.state === 'alert' ? 1 : hd.state === 'flee' ? 0.35 : 0) - mm.m.alert) * Math.min(1, dt * 4);
        if (hd.state === 'flee') {
          mm.t -= dt;
          if (mm.t > 0) { stepMember(hd, mm, dt, mm.h, 0, true, null, { x: hd.tx, z: hd.tz }); continue; }          // réaction
          const away = headingTo(mm.x - hd.tx, mm.z - hd.tz), lh = k ? lead.h : away;
          let dH = away; if (k) { const dx = lead.x + mm.ox * 0.3 - mm.x, dz = lead.z - mm.z; dH = away + wrap(lh - away) * 0.35 + wrap(headingTo(dx, dz) - away) * 0.1; }
          mm.m.lookOff(); stepMember(hd, mm, dt, dH, runS * (0.85 + (k % 3) * 0.08), true, null, null);
        } else if (hd.state === 'alert') {
          const toT = headingTo(hd.tx - mm.x, hd.tz - mm.z), off = wrap(toT - mm.h);
          stepMember(hd, mm, dt, Math.abs(off) > 0.9 ? toT : mm.h, 0, false, null, { x: hd.tx, z: hd.tz });        // figé, face à la menace
        } else if (hd.mode === 'move') {
          let dH, sp;
          if (k === 0) { dH = headingTo(hd.wx - mm.x, hd.wz - mm.z); sp = Math.hypot(hd.wx - mm.x, hd.wz - mm.z) > 2 ? walk : 0; if (sp === 0) hd.modeT = Math.min(hd.modeT, 0.1); }
          else {
            const ch = Math.cos(lead.h), sh = Math.sin(lead.h), tx = lead.x + (mm.ox * ch + mm.oz * sh), tz = lead.z + (-mm.ox * sh + mm.oz * ch), dist = Math.hypot(tx - mm.x, tz - mm.z);
            dH = dist > 1.5 ? headingTo(tx - mm.x, tz - mm.z) : lead.h; sp = lead.sp * (1 + clamp((dist - 1.5) * 0.3, -0.6, 0.8));
          }
          stepMember(hd, mm, dt, dH, Math.min(sp, runS * 0.5), false, f, null);
        } else {
          stepMember(hd, mm, dt, mm.h, 0, false, f, null);
        }
        if (mm.ind) { if (mm.m.detailByDistance) mm.m.detailByDistance(Math.hypot(mm.x - fx, mm.z - fz)); mm.m.update(dt); }   // individuelle (pas en foule) : niveau de détail puis animation
      }
      // séparation douce : deux bêtes ne se traversent pas
      const ms = hd.members;
      for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
        const dx = ms[b].x - ms[a].x, dz = ms[b].z - ms[a].z, d = Math.hypot(dx, dz), min = 1.1 * ms[a].m.scale + 0.3;
        if (d > 0.001 && d < min) { const push = (min - d) * 0.5; ms[a].x -= dx / d * push; ms[a].z -= dz / d * push; ms[b].x += dx / d * push; ms[b].z += dz / d * push; }
      }
    }
    if (ownsCrowds) crowds.update(dt, f, f.forward);
  }

  return {
    crowds, herds, addPlan, update,
    /** Apparition directe : planSpawn (animaux seulement) + addPlan. context : comme planSpawn (anchor, heading, density, accept…). */
    spawn(biome, context) { return addPlan(planSpawn(biome, Object.assign({}, context, { monsters: false }))); },
    /** Les bêtes vivantes (créatures) : à donner à combat.shoot / explode / slash / ram. Une bête touchée fait fuir tout son troupeau. */
    targets() { const t = []; for (const hd of herds) for (const mm of hd.members) if (!mm.m.dead) t.push(mm.m); return t; },
    /** Effraie les troupeaux à moins de `radius` m de (x, z) : coup de feu, collision, monstre qui surgit. */
    scare(x, z, radius) {
      for (const hd of herds) for (const mm of hd.members) if (Math.hypot(mm.x - x, mm.z - z) < radius) {
        hd.state = 'flee'; hd.stateT = 0; hd.tx = x; hd.tz = z; hd.members.forEach((q) => { q.st = 'flee'; q.t = rng() * 0.3; }); break;
      }
    },
    stats() {
      const s = { herds: herds.length, animals: 0, dead: 0, calm: 0, alert: 0, flee: 0 };
      for (const hd of herds) { for (const mm of hd.members) { if (mm.m.dead) s.dead++; else { s.animals++; s[hd.state]++; } } }
      return s;
    },
    rebase(dx, dz) { for (const hd of herds) { hd.wx -= dx; hd.wz -= dz; hd.hx -= dx; hd.hz -= dz; hd.tx -= dx; hd.tz -= dz; for (const mm of hd.members) { mm.x -= dx; mm.z -= dz; } } },
    dispose() { for (let i = herds.length - 1; i >= 0; i--) removeHerd(i); if (ownsCrowds) crowds.dispose(); },
  };
}
