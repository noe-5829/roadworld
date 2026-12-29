// Menaces : les monstres de biome et l'araignée géante. Intelligence, séparation, dégâts sur la voiture, mort.
//   const threats = createThreats({ THREE, style, parent, groundAt, accept, combat, onHitPlayer, onKill, onEffect });
//   threats.addFromPlan(plan)                     // plan.threat(s) de planSpawn / tracker : le SEUL chemin normal (règle : chance au passage d'un biome)
//   threats.addBoss('spider', { x, z })           // boss déclenché par le joueur (reason 'joueur')
//   threats.update(dt, { x, y, z, vx, vz, speed, radius }, { difficulty })   // la voiture ; à chaque image
//   combat.shoot(threats.targets(), …)            // les armes (agent 8 / jeu) tuent via combat.js
// RÈGLE : aucun monstre sans raison claire. add() exige reason ∈ 'tirage' | 'tracker' | 'joueur' (| 'forcé' si allowForced, debug) ; sinon null.
// Chaque monstre se comporte à sa façon (pas « foncer tout droit ») : le wendigo rôde puis bondit, le bouleau guette immobile, le colosse
// frappe le sol après un préavis, la vache mutante charge en ligne droite après avoir raclé le sol, le troll lance des rochers, le roi
// des rats zigzague, l'araignée saute sur la voiture. Entre eux ils se contournent (flanquement, séparation, vitesses et tailles
// légèrement différentes) : plus de monstres confondus. Les attaques sont précédées d'un préavis lisible (alerte, regard) : esquivable.
import { createCreature } from './creature.js';
import { TUNING } from './biomes.js';
import { findPath, lineClear } from './path.js';
import { woundSpeed } from './wounds.js';
import { resolveType } from './registry.js';

const TAU = Math.PI * 2, PI = Math.PI, G = 14;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
const headingTo = (dx, dz) => Math.atan2(-dx, -dz);                 // avant du modèle = −Z

/** Réglages par monstre : style d'IA, portée de détection (m), dégâts de base (sur 100 PV de voiture), portée d'attaque (m), préavis et repos (s). */
export const AI = {
  wendigo: { style: 'stalk', sense: 90, dmg: 14, kind: 'claw', range: 3.4, windup: 0.5, cd: 1.3, flank: 12 },
  cursed_birch: { style: 'ambush', sense: 26, dmg: 20, kind: 'swing', range: 4.4, windup: 0.6, cd: 1.6, flank: 6 },
  sand_colossus: { style: 'slam', sense: 80, dmg: 32, kind: 'slam', range: 7.5, windup: 1.0, cd: 2.4, flank: 4 },
  mutant_cow: { style: 'charge', sense: 90, dmg: 24, kind: 'charge', range: 3.8, windup: 0.9, cd: 1.5, flank: 8 },
  rock_troll: { style: 'lob', sense: 100, dmg: 26, kind: 'smash', range: 4.8, windup: 0.7, cd: 1.4, flank: 10, rock: 18 },
  rat_king: { style: 'skitter', sense: 80, dmg: 9, kind: 'bite', range: 2.6, windup: 0.15, cd: 0.6, flank: 14 },
  // dinosaures de la bibliothèque (modèles sans squelette, marche par code) : monstres de biome de Goofy, voir BIOMES[x].dino
  lib_trex: { style: 'charge', sense: 110, dmg: 34, kind: 'bite', range: 7.5, windup: 0.8, cd: 2.0, flank: 6 },
  lib_raptor: { style: 'stalk', sense: 100, dmg: 12, kind: 'claw', range: 3.6, windup: 0.3, cd: 0.8, flank: 18 },
  lib_triceratops: { style: 'charge', sense: 90, dmg: 30, kind: 'charge', range: 6, windup: 1.0, cd: 1.8, flank: 8 },
  lib_stegosaurus: { style: 'slam', sense: 80, dmg: 28, kind: 'swing', range: 7, windup: 0.9, cd: 2.2, flank: 4 },
  lib_apatosaurus: { style: 'slam', sense: 90, dmg: 40, kind: 'slam', range: 14, windup: 1.4, cd: 3.0, flank: 2 },
  spider: { style: 'leap', sense: 100, dmg: 12, kind: 'bite', range: 4.2, windup: 0.7, cd: 1.0, flank: 16, leap: 16 },
};
const REASONS = { tirage: 1, tracker: 1, joueur: 1 };                 // 'forcé' en plus si allowForced

export function createThreats(opts) {
  const o = opts || {}, ramK = opts && opts.ramDamage !== undefined ? opts.ramDamage : 0.28, THREE = o.THREE || (typeof globalThis !== 'undefined' ? globalThis.THREE : undefined), rng = o.rng || Math.random;
  const ground = o.groundAt || (() => 0), accept = o.accept || null, maxActive = o.maxActive || 9, activeR = o.activeRadius || 240, dScale = o.damageScale === undefined ? 1 : o.damageScale;
  const list = [], alive = [], byReason = { tirage: 0, tracker: 0, joueur: 0, 'forcé': 0 };
  let uid = 0, hitsOnPlayer = 0, kills = 0, lastDiff = 0;

  // ---------- rochers lancés par le troll (pool de 4) ----------
  const rocks = [];
  if (THREE) {
    const rg = new THREE.BoxGeometry(0.7, 0.55, 0.65), rm = new THREE.MeshLambertMaterial({ color: 0x6a7078 });
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(rg, rm); m.visible = false; m.castShadow = true; if (o.parent) o.parent.add(m); rocks.push({ m, on: false, vx: 0, vy: 0, vz: 0, dmg: 0, from: null }); }
  }
  function lob(m, ai, tx, ty, tz, vx, vz) {
    const r = rocks.find((q) => !q.on); if (!r) return;
    const sx = m.x, sy = ground(m.x, m.z) + m.cr.info.height * 0.8, sz = m.z, dist = Math.hypot(tx - sx, tz - sz), T = clamp(dist / 20, 0.7, 1.8);
    const ex = tx + vx * T, ez = tz + vz * T;
    r.m.position.set(sx, sy, sz); r.vx = (ex - sx) / T; r.vz = (ez - sz) / T; r.vy = ((ty + 0.8 - sy) + 0.5 * G * T * T) / T; r.on = true; r.m.visible = true; r.dmg = ai.rock; r.from = m;
  }

  function hurtPlayer(m, dmg, kind, tg, px, pz, knock) {
    const d = dmg * dScale * (1 + 0.4 * lastDiff) * (m && m.boss ? 1.25 : 1); hitsOnPlayer++;
    if (o.onHitPlayer) o.onHitPlayer({ damage: d, kind, monster: m, type: m.type, point: { x: px, y: (tg.y || 0) + 0.8, z: pz }, dir: { x: tg.x - m.x, z: tg.z - m.z }, knock: knock || 0 });
  }

  function add(type, opt) {
    const op = opt || {}, id = resolveType(type);
    if (!id || !AI[id]) return null;
    const why = op.reason;
    if (!(REASONS[why] || (why === 'forcé' && o.allowForced)) || alive.length >= maxActive) return null;   // règle : pas de monstre sans raison claire
    const cr = createCreature(id, { THREE, style: o.style, variant: op.variant || 0, scale: (op.scaleMul || 1) * (op.rare ? TUNING.rareScale : 1) * (0.94 + rng() * 0.14), shadows: o.shadows !== false, lod: true });
    const hpMul = (op.hpMul || 1) * (op.rare ? TUNING.rareHp : 1);
    if (hpMul !== 1) { cr.hp *= hpMul; cr.maxHp *= hpMul; }                       // difficulté, boss : plus de points de vie
    if (o.parent) o.parent.add(cr.group);
    const ai = AI[id], x = op.x || 0, z = op.z || 0, h = op.yaw !== undefined ? op.yaw : rng() * TAU;
    const m = { id: ++uid, type: id, cr, ai, reason: why, x, z, h, sp: 0, turn: 0, st: ai.style === 'ambush' ? 'dormant' : 'idle', t: 0, cd: 1 + rng(), flank: (list.length * 2.39996) % TAU + rng() * 0.4, speedMul: 0.9 + rng() * 0.22,
      rad: cr.info.radius * 0.55, wk: cr.info.walkSpeed, run: cr.info.runSpeed, lock: 0, did: false, rt: 0, ramCd: 0, kx: 0, kz: 0, airY: 0, leap: null, sign: rng() < 0.5 ? 1 : -1, wob: rng() * 10, dead: false, removed: false, boss: !!op.boss, provoked: false, fled: false, shot: false };
    cr.group.position.set(x, ground(x, z), z); cr.group.rotation.y = h; cr.play('idle');
    m.rare = !!op.rare; cr.rare = m.rare;                                  // alpha : anneau doré et barre visible (creature.js)
    cr.onDamage = () => { m.provoked = true; };
    cr.onDeath = () => { m.dead = true; kills++; if (o.onKill) o.onKill(m); };
    list.push(m); alive.push(m); byReason[why]++;
    return m;
  }

  /** Chemin normal : le plan de planSpawn / du tracker (plan.threats). Chaque menace porte `reason` ('tirage' | 'tracker'). */
  function addFromPlan(plan, extra) {
    const out = [];
    for (const e of (plan.threats && plan.threats.length ? plan.threats : plan.threat ? [plan.threat] : [])) { const m = add(e.type, Object.assign({ x: e.x, z: e.z, yaw: e.yaw, variant: e.variant, reason: e.reason, rare: e.rare }, extra)); if (m) out.push(m); }
    return out;
  }

  // ---------- un monstre, un pas ----------
  const CM = { mode: 'seek', sp: 0, h: 0, look: true, alert: 0 };        // commande de l'IA (réutilisée)

  // Évitement d'obstacles : le jeu dit si un point est praticable (accept(x, z, rayon)). On sonde devant la bête, à une portée qui croît avec sa taille et sa vitesse ;
  // si la direction voulue est barrée, on prend la plus proche qui est libre (en gardant le même côté ~1,2 s pour ne pas hésiter), et si la bête n'avance plus
  // alors qu'elle devrait, on la dégage de côté un instant. Sans accept, rien ne change.
  const FAN = [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.4, -2.4];
  const clear = (m, h, d) => { const n1 = Math.max(1.2, m.rad * 0.8); for (const q of [n1, n1 * 2, d / 3, d * 2 / 3, d]) if (!accept(m.x - Math.sin(h) * q, m.z - Math.cos(h) * q, m.rad)) return false; return true; };   // sondes proches d'abord (bord immédiat), puis lointaines
  function escapeDir(m, look) {                                           // sur tout le cercle : la direction qui reste libre le plus loin (la plus proche de l'avant à égalité)
    let bestH = m.h + Math.PI, bestD = -1;
    for (let k = 0; k < 16; k++) { const h = m.h + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8; let d = 0; while (d < look * 1.5 && accept(m.x - Math.sin(h) * (d + 2), m.z - Math.cos(h) * (d + 2), m.rad)) d += 2; if (d > bestD + 0.1) { bestD = d; bestH = h; } }
    return bestH;
  }
  function steer(m, want, dt, sp) {
    m.avT = Math.max(0, (m.avT || 0) - dt);
    m.pt = (m.pt || 0) + dt;
    if (m.pt >= 0.8) {                                                      // a-t-on avancé ? (vitesse demandée élevée mais déplacement quasi nul)
      const moved = Math.hypot(m.x - (m.px === undefined ? m.x : m.px), m.z - (m.pz === undefined ? m.z : m.pz));
      if (sp > 1 && m.px !== undefined && moved < sp * 0.8 * 0.2 && !m.leap) { m.escH = escapeDir(m, clamp(m.rad * 2.2 + 6, 6, 26)); m.escT = 1.6; m.sign = -m.sign; m.avSide = m.sign; m.avT = 3; }
      m.px = m.x; m.pz = m.z; m.pt = 0;
    }
    m.blocked = false; m.escT = Math.max(0, (m.escT || 0) - dt);
    if (m.escT > 0) { if (clear(m, m.escH, 5)) return m.escH; m.escT = 0; }          // on termine la sortie du cul-de-sac avant de reprendre la poursuite
    if (sp < 0.1) return want;
    const look = clamp(m.rad * 2.2 + Math.abs(m.sp) * 2.5, 14, 40);                  // portée de vue : assez loin pour choisir son côté avant d'entrer dans un creux
    if (clear(m, want, look)) return want;
    const first = m.avT > 0 && m.avSide ? m.avSide : m.sign;
    for (const f of FAN) {
      const a = f * first;                                                  // on essaie d'abord le côté déjà choisi
      if (Math.abs(a) > 1.9) break;                                         // il faudrait tourner presque le dos à la cible : c'est un cul-de-sac
      if (clear(m, want + a, look)) { m.avSide = Math.sign(a); m.avT = 5; return want + a; }
    }
    m.escH = escapeDir(m, look); m.escT = 2; m.avSide = first; m.avT = 5; m.blocked = false; return m.escH;   // tout est barré dans l'éventail (cul-de-sac) : on sort par la direction libre la plus longue
  }

  // Grand détour : si la ligne droite vers la cible est coupée (lac, baie), on suit un chemin calculé sur une grille, refait au plus toutes les 2 s.
  // Ne s'applique que lorsque la bête cherche vraiment à rejoindre la cible (direction voulue à moins de 100° d'elle) : flancs et reculs gardent leur cap.
  let pathBudget = 1, night = 0;                          // night : 0 (jour) … 1 (nuit), donné par le jeu dans ctx
  function route(m, tg, want, dt) {
    m.rt = (m.rt || 0) - dt;
    const toT = Math.atan2(-(tg.x - m.x), -(tg.z - m.z));
    if (Math.abs(Math.atan2(Math.sin(want - toT), Math.cos(want - toT))) > 1.75) return want;
    if (m.rt <= 0) {
      if (lineClear(accept, m.x, m.z, tg.x, tg.z, m.rad)) { m.path = null; m.rt = 1.6 + rng() * 0.8; }
      else if (pathBudget > 0) { pathBudget--; m.path = findPath(accept, m.x, m.z, tg.x, tg.z, m.rad); m.rt = 1.6 + rng() * 0.8; }   // un seul grand calcul par image, les autres au tour suivant
      else m.rt = 0;
    }
    const P = m.path; if (!P || !P.length) return want;
    while (P.length > 1 && (Math.hypot(P[0][0] - m.x, P[0][1] - m.z) < 7 || lineClear(accept, m.x, m.z, P[1][0], P[1][1], m.rad, 3, 60))) P.shift();
    return Math.atan2(-(P[0][0] - m.x), -(P[0][1] - m.z));
  }

  function think(m, dt, tg, dist) {
    const ai = m.ai, wk = m.wk * m.speedMul, run = m.run * m.speedMul, cr = m.cr, style = ai.style, tr = tg.radius || 1.5, reach = ai.range + tr;
    m.t -= dt; m.cd -= dt; m.rt -= dt;
    const lowHp = cr.hp < cr.maxHp * 0.25 && style !== 'slam' && style !== 'ambush';
    CM.mode = 'seek'; CM.sp = 0; CM.look = true; CM.alert = 0;
    if (lowHp && !m.fled) { m.fled = true; m.st = 'retreat'; m.t = 3.5; }      // blessé : recule un moment (les malins), puis revient
    if (cr.hp < cr.maxHp * 0.12 && !m.panic && style !== 'ambush') { m.panic = true; m.st = 'retreat'; m.t = 8; }      // presque mort : s'enfuit pour de bon (8 s), on peut le rattraper
    if (m.st === 'retreat') { CM.mode = 'away'; CM.sp = run; CM.look = false; if (m.t <= 0) m.st = 'approach'; return; }
    if (m.st === 'idle' && dist < ai.sense * (1 + 0.35 * night)) { m.st = 'approach'; }
    if (m.st === 'idle') { CM.mode = 'hold'; CM.look = false; return; }
    const st = m.st;
    switch (style) {
      case 'stalk':                                                           // rôde à distance, observe, bondit, repart
        if (st === 'approach') { CM.sp = wk * 1.5; if (dist < 30) { m.st = 'stalk'; m.t = 2.5 + rng() * 2.5; m.sign = rng() < 0.5 ? 1 : -1; } }
        else if (st === 'stalk') { CM.mode = 'strafe'; CM.sp = wk * 1.1; CM.alert = 0.8; if (m.t <= 0) { m.st = 'charge'; m.t = 3.5; } }
        else if (st === 'charge') { CM.mode = 'seek'; CM.sp = run; if (dist < reach + 0.8) { m.st = 'attack'; m.t = ai.windup; m.did = false; } else if (m.t <= 0) { m.st = 'stalk'; m.t = 2.5; } }
        else if (st === 'attack') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0 && !m.did) { m.did = true; if (dist < reach + 1.2) hurtPlayer(m, ai.dmg, ai.kind, tg, m.x, m.z, 3); m.st = 'recover'; m.t = 1.2 + rng(); } }
        else if (st === 'recover') { CM.mode = 'away'; CM.sp = wk * 1.2; if (m.t <= 0) { m.st = 'stalk'; m.t = 2 + rng() * 2; } }
        break;
      case 'ambush':                                                          // immobile comme un arbre, bondit quand la voiture passe
        if (st === 'dormant') { CM.mode = 'hold'; CM.look = false; if (dist < ai.sense * (1 + 0.35 * night) || m.provoked) { m.st = 'lunge'; m.t = 1.6; } }
        else if (st === 'lunge') { CM.sp = run * 1.3; if (dist < reach + 0.6) { m.st = 'attack'; m.t = ai.windup; m.did = false; } else if (m.t <= 0) { m.st = 'approach'; } }
        else if (st === 'attack') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0 && !m.did) { m.did = true; if (dist < reach + 1) hurtPlayer(m, ai.dmg, ai.kind, tg, m.x, m.z, 4); m.st = 'recover'; m.t = 2; } }
        else if (st === 'recover') { CM.mode = 'hold'; if (m.t <= 0) m.st = 'approach'; }
        else { CM.sp = wk * 0.9; if (dist < 14 && m.cd <= 0) { m.st = 'lunge'; m.t = 1.4; m.cd = 4; } }
        break;
      case 'slam':                                                            // avance lourdement, frappe le sol après préavis (zone)
        if (st === 'approach') { CM.sp = wk * 1.15; if (dist < 12 && m.cd <= 0) { m.st = 'telegraph'; m.t = ai.windup; m.did = false; } }
        else if (st === 'telegraph') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0) { m.st = 'recover'; m.t = ai.cd; if (dist < ai.range + tr) hurtPlayer(m, ai.dmg * (1 - clamp((dist - tr) / (ai.range + 3), 0, 0.5)), ai.kind, tg, m.x, m.z, 6); m.cd = 0.5; } }
        else { CM.mode = 'hold'; if (m.t <= 0) m.st = 'approach'; }
        break;
      case 'charge':                                                          // racle le sol puis charge droit devant : on l'évite en se décalant
        if (st === 'approach') { CM.sp = wk * 1.4; if (dist < 45 && m.cd <= 0) { m.st = 'telegraph'; m.t = ai.windup; } }
        else if (st === 'telegraph') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0) { m.st = 'charge'; m.t = 2.4; m.lock = headingTo(tg.x + (tg.vx || 0) * 0.7 - m.x, tg.z + (tg.vz || 0) * 0.7 - m.z); m.did = false; } }
        else if (st === 'charge') { CM.mode = 'dir'; CM.h = m.lock; CM.sp = run * 1.15; if (!m.did && dist < reach) { m.did = true; hurtPlayer(m, ai.dmg, ai.kind, tg, m.x, m.z, 8); } if (m.t <= 0) { m.st = 'recover'; m.t = 1.7; m.cd = 1.5; } }
        else { CM.mode = 'hold'; CM.sp = 0; if (m.t <= 0) m.st = 'approach'; }
        break;
      case 'lob':                                                             // tient la distance, lance des rochers, frappe de près
        if (dist < 8) { if (st !== 'attack' && st !== 'recover') { m.st = 'attack'; m.t = ai.windup; m.did = false; } }
        if (st === 'approach') { CM.sp = wk * 1.1; if (dist < 32 && m.cd <= 0) { m.st = 'throw'; m.t = 1.2; m.did = false; } }
        else if (st === 'throw') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0 && !m.did) { m.did = true; lob(m, ai, tg.x, tg.y || 0, tg.z, tg.vx || 0, tg.vz || 0); m.st = 'recover'; m.t = 1; m.cd = 2.2; } }
        else if (st === 'attack') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0 && !m.did) { m.did = true; if (dist < reach + 1.2) hurtPlayer(m, ai.dmg, ai.kind, tg, m.x, m.z, 5); m.st = 'recover'; m.t = 1.2; } }
        else if (st === 'recover') { CM.mode = dist < 20 ? 'away' : 'hold'; CM.sp = wk; if (m.t <= 0) m.st = 'approach'; }
        else { m.st = 'approach'; }
        break;
      case 'skitter':                                                         // rapide, imprévisible, mord en continu au contact
        CM.mode = 'seek'; CM.sp = run * 0.95; CM.h = Math.sin(m.wob + (m.t + 100) * 7) * 0.7;
        if (dist < reach) { CM.mode = 'hold'; if (m.cd <= 0) { m.cd = ai.cd; hurtPlayer(m, ai.dmg, ai.kind, tg, m.x, m.z, 0); } }
        break;
      case 'leap': {                                                          // rôde, s'accroupit, saute sur la voiture, mord
        const phase2 = cr.hp < cr.maxHp * 0.5, crouch = phase2 ? 0.45 : ai.windup;
        if (st === 'approach') { CM.mode = 'strafe'; CM.sp = wk * 1.7 * (phase2 ? 1.25 : 1); if (dist > 34) CM.mode = 'seek'; if (dist < 28 && m.cd <= 0) { m.st = 'crouch'; m.t = crouch; } }
        else if (st === 'crouch') { CM.mode = 'hold'; CM.alert = 1; if (m.t <= 0) {
          const T = 0.85, ex = tg.x + (tg.vx || 0) * T, ez = tg.z + (tg.vz || 0) * T;
          m.leap = { t: 0, T, sx: m.x, sz: m.z, ex, ez, peak: 3.4 }; m.st = 'leap'; m.did = false; if (o.onEffect) o.onEffect({ kind: 'web', monster: m, duration: 2, factor: 0.6 }); } }
        else if (st === 'leap') { CM.mode = 'airborne'; }
        else if (st === 'bite') { CM.mode = 'seek'; CM.sp = Math.max(wk, (tg.speed || 0) * 0.9); if (dist < reach + 0.5) { if (m.cd <= 0) { m.cd = 0.5; hurtPlayer(m, 3 + ai.dmg * 0.4, 'bite', tg, m.x, m.z, 0); } } if (m.t <= 0 || dist > reach + 6) { m.st = 'recover'; m.t = 1.3; m.cd = phase2 ? 1.5 : 3; } }
        else { CM.mode = 'hold'; if (m.t <= 0) m.st = 'approach'; }
        break;
      }
      default: CM.sp = wk;
    }
  }

  function move(m, dt, tg, dist) {
    const cr = m.cr, ai = m.ai;
    if (CM.mode === 'airborne') {                                          // saut parabolique de l'araignée
      const L = m.leap; L.t += dt; const u = Math.min(1, L.t / L.T);
      m.x = L.sx + (L.ex - L.sx) * u; m.z = L.sz + (L.ez - L.sz) * u; m.airY = 4 * L.peak * u * (1 - u);
      m.h += wrap(headingTo(L.ex - L.sx, L.ez - L.sz) - m.h) * Math.min(1, dt * 10);
      if (u >= 1) { m.airY = 0; m.leap = null; const dd = Math.hypot(tg.x - m.x, tg.z - m.z); if (dd < ai.range + (tg.radius || 1.5) + 1.5) hurtPlayer(m, ai.leap, 'leap', tg, m.x, m.z, 7); m.st = 'bite'; m.t = 3; m.cd = 0.3; }
      cr.group.position.set(m.x, ground(m.x, m.z) + m.airY, m.z); cr.group.rotation.y = m.h; cr.setSpeed(m.run); return;
    }
    // direction voulue : intercepter la voiture (pas sa position actuelle), contourner côté (flanquement), s'écarter des autres
    const lead = clamp(dist / Math.max(3, m.run), 0, 1.2);
    let px = tg.x + (tg.vx || 0) * lead, pz = tg.z + (tg.vz || 0) * lead;
    const fl = ai.flank * clamp((dist - 10) / 40, 0, 1); px += Math.cos(m.flank) * fl; pz += Math.sin(m.flank) * fl;
    let dx = px - m.x, dz = pz - m.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    if (CM.mode === 'away') { dx = -dx; dz = -dz; }
    else if (CM.mode === 'strafe') { const rx = -dz * m.sign, rz = dx * m.sign, rad = clamp((dist - 22) / 12, -1, 1); dx = rx * 0.8 + dx * rad; dz = rz * 0.8 + dz * rad; }
    else if (CM.mode === 'dir') { dx = -Math.sin(CM.h); dz = -Math.cos(CM.h); }
    for (const q of alive) {                                              // séparation : on ne se rentre pas dedans
      if (q === m || q.dead) continue;
      const ex = m.x - q.x, ez = m.z - q.z, d = Math.hypot(ex, ez), md = (m.rad + q.rad + 1.2) * 2;
      if (d < md && d > 0.001) { const w = (1 - d / md); dx += ex / d * w * w * 3.2; dz += ez / d * w * w * 3.2; }
    }
    let want = CM.mode === 'hold' ? m.h : headingTo(dx, dz);
    if (CM.mode === 'seek' && CM.h && ai.style === 'skitter') want += CM.h;
    if (accept && CM.mode !== 'hold') want = steer(m, route(m, tg, want, dt), dt, CM.sp);                                   // contourne l'eau et les obstacles du jeu (accept)
    const charging = ai.style === 'charge' && m.st === 'charge', maxTurn = charging ? 0.55 : ai.style === 'skitter' ? 5 : m.st === 'recover' ? 0.8 : 2.4;
    if (CM.alert > 0 && CM.mode === 'hold' && tg) want = headingTo(tg.x - m.x, tg.z - m.z);              // préavis : face à la voiture
    const tr = clamp(wrap(want - m.h) * 4, -maxTurn, maxTurn); m.turn += (tr - m.turn) * Math.min(1, dt * 8); m.h += m.turn * dt;
    if ((m.st === 'attack' || m.st === 'telegraph') && m.pst !== m.st && m.cr && m.cr.strike) m.cr.strike((AI[m.type] || {}).windup);   // les dinosaures arment la tête puis mordent
    m.pst = m.st;
    CM.sp *= woundSpeed(m.cr.hp, m.cr.maxHp) * (1 + 0.12 * night);                                                // blessé : ralentit
    m.sp += clamp((m.blocked ? Math.min(CM.sp, 1.2) : CM.sp) - m.sp, -8 * dt, 5 * dt);
    const ox = m.x, oz = m.z, okBefore = !accept || accept(ox, oz, m.rad);
    m.x += -Math.sin(m.h) * m.sp * dt + m.kx * dt; m.z += -Math.cos(m.h) * m.sp * dt + m.kz * dt;
    if (accept && okBefore && !accept(m.x, m.z, m.rad)) { m.x = ox; m.z = oz; m.sp *= 0.5; m.kx = m.kz = 0; m.pt = 0.8; }   // mur dur : jamais en terrain interdit (eau…) ; le prochain contrôle de progression déclenchera la sortie m.kx *= Math.max(0, 1 - 4 * dt); m.kz *= Math.max(0, 1 - 4 * dt);
    cr.group.position.set(m.x, ground(m.x, m.z), m.z); cr.group.rotation.y = m.h;
    cr.setSpeed(m.sp < 0.08 ? 0 : m.sp); cr.bank = clamp(m.turn * 0.25, -0.4, 0.4);
    const a = CM.alert; cr.alert += (a - cr.alert) * Math.min(1, dt * 6);
    if (CM.look && m.st !== 'dormant') cr.lookAt(tg.x, tg.z, 0.9); else cr.lookOff();
  }

  function update(dt, tg, ctx) {
    pathBudget = 1;                                                        // un seul grand calcul de chemin par image
    night = Math.max(0, Math.min(1, (ctx && ctx.night) || 0));       // la nuit : repèrent de 35 % plus loin, 12 % plus rapides
    lastDiff = ctx && ctx.difficulty !== undefined ? ctx.difficulty : 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const m = list[i], cr = m.cr, dist = Math.hypot(tg.x - m.x, tg.z - m.z);
      if (m.dead) { cr.update(dt); cr.detailByDistance(dist); if (cr.removable) remove(i); continue; }
      if (dist > activeR) { remove(i); continue; }
      think(m, dt, tg, dist); move(m, dt, tg, dist);
      m.ramCd -= dt;
      // choc avec la voiture : le monstre encaisse (selon la vitesse), la voiture aussi (selon la masse)
      if (m.ramCd <= 0 && (tg.speed || 0) > 5 && dist < (tg.radius || 1.5) + m.rad + 0.6) {
        m.ramCd = 0.7; const v = tg.speed, dd = Math.max(0.1, dist), dir = { x: (m.x - tg.x) / dd, y: 0.3, z: (m.z - tg.z) / dd }, pt = { x: m.x, y: cr.info.height * 0.4, z: m.z };
        const dmg = v * v * ramK * (cr.resist && cr.resist.ram !== undefined ? cr.resist.ram : 1);
        if (o.combat) o.combat.hit(cr, dmg, { kind: 'ram', zone: { n: 'body', m: 1 }, point: pt, dir }); else cr.damage(dmg, { kind: 'ram', point: pt, dir });
        m.kx += dir.x * Math.min(10, v * 0.5); m.kz += dir.z * Math.min(10, v * 0.5);
        hurtPlayer(m, Math.min(16, cr.mass * v * 0.003), 'collision', tg, m.x, m.z, 0);
      }
      cr.detailByDistance(dist); cr.update(dt);
      if (m.dead) { const j = alive.indexOf(m); if (j >= 0) alive.splice(j, 1); }
    }
    // séparation dure : deux monstres ne se traversent jamais (le plus léger cède le plus)
    for (let a = 0; a < alive.length; a++) for (let b = a + 1; b < alive.length; b++) {
      const A = alive[a], B = alive[b]; if (A.dead || B.dead || A.leap || B.leap) continue;
      const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), min = A.rad + B.rad + 0.2;
      if (d < min && d > 0.001) { const push = (min - d), wa = B.cr.mass / (A.cr.mass + B.cr.mass); A.x -= dx / d * push * wa; A.z -= dz / d * push * wa; B.x += dx / d * push * (1 - wa); B.z += dz / d * push * (1 - wa); }
    }
    // rochers en vol
    for (const r of rocks) {
      if (!r.on) continue;
      r.m.position.x += r.vx * dt; r.m.position.y += r.vy * dt; r.m.position.z += r.vz * dt; r.vy -= G * dt; r.m.rotation.x += 6 * dt; r.m.rotation.z += 4 * dt;
      const dx = r.m.position.x - tg.x, dz = r.m.position.z - tg.z, dy = r.m.position.y - ((tg.y || 0) + 0.8);
      if (Math.hypot(dx, dz) < (tg.radius || 1.5) + 0.6 && Math.abs(dy) < 1.6) { r.on = false; r.m.visible = false; hurtPlayer(r.from, r.dmg, 'rock', tg, r.m.position.x, r.m.position.z, 4); }
      else if (r.m.position.y < ground(r.m.position.x, r.m.position.z) || r.m.position.y < -2) { r.on = false; r.m.visible = false; }
    }
    // le tableau `alive` : sans les morts
    for (let i = alive.length - 1; i >= 0; i--) if (alive[i].dead) alive.splice(i, 1);
  }

  function remove(i) { const m = list[i]; m.removed = true; m.cr.dispose(); const j = alive.indexOf(m); if (j >= 0) alive.splice(j, 1); list.splice(i, 1); }

  return {
    add, addFromPlan, update,
    /** Boss déclenché par le joueur (reason 'joueur'). */
    addBoss(type, opt) { return add(type, Object.assign({}, opt, { reason: 'joueur' })); },
    list() { return list; },
    /** Créatures vivantes, pour combat.shoot/explode/slash/ram. */
    targets() { const t = []; for (const m of alive) t.push(m.cr); return t; },
    /** Résultat de combat (r.knock) → pousse la bête. */
    knock(cr, k) { const m = list.find((q) => q.cr === cr); if (m && k) { m.kx += k.x * k.power; m.kz += k.z * k.power; } },
    stats() { const s = { active: alive.length, corpses: list.length - alive.length, hitsOnPlayer, kills, byReason: Object.assign({}, byReason), states: {} }; for (const m of alive) s.states[m.st] = (s.states[m.st] || 0) + 1; return s; },
    clear() { for (let i = list.length - 1; i >= 0; i--) remove(i); },
    dispose() { this.clear(); for (const r of rocks) { if (r.m.parent) r.m.parent.remove(r.m); } },
  };
}
