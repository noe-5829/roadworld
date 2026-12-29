// Groupe de modules (68-cannon.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS } from '../engine/shared.js';
import { syncExtras, tickExtras } from './extra.js';
import { GOOFY } from '../config.js';
import { crunch, gunshot } from '../audio/audio.js';
import { ents, hurtEnt } from '../bosses/bosses.js';
import { glow, smoke } from '../fx/fx.js';
import { save, showHint } from '../player/player-1.js';
import { paintCar } from '../player/player-3.js';
import { addTracer, cops, hurtCop, hurtOfficer, officers } from '../police/police.js';
import { scene, useEnv } from '../render/render-1.js';
import { xform } from '../tools/tools.js';
import { clamp, normAngle, surfaceAt } from '../world/world-1.js';

// ======== cannon/68-cannon.js ========
// ================= canon automatique et Bolide X =================
// Le canon (100 000 $) est une tourelle de toit qui tire toute seule sur la police et sur les ennemis (boss, Gabriel, brainrots) à portée,
// même quand on est descendu de la voiture. Le Bolide X (1 000 000 $) y ajoute : quatre canons, cadence ×3, missiles à tête chercheuse,
// carrosserie dorée, invulnérabilité, nitro infini, gains doublés. Rien de tout ça ne vise les bêtes, les passants ni le trafic.
// Esprit Goofy : Bolide X dès le départ (config.js : ALWAYS_LEVIATHAN). La sauvegarde ne garde que l'achat réel.
GS.levOn = !!save.lev;                                // le Bolide X s'achète 1 000 000 $ (boutique, touche 9) : il n'est jamais donné
GS.cannonOn = !!save.cannon || GS.levOn;
export const CN = { shots: 0, target: null, yaw: 0, pitch: 0, cd: 0, scan: 0, bar: 0, msl: 2, rec: [0, 0, 0, 0], idle: 0 };
export const missiles = [];

// ---------- le dessin : une tourelle de toit à deux canons (quatre pour le Bolide X) ----------
const tMetal = useEnv(new THREE.MeshStandardMaterial({ color: 0x4a525d, roughness: 0.38, metalness: 0.78 }), 1);
const tGold = useEnv(new THREE.MeshStandardMaterial({ color: 0xffb340, roughness: 0.22, metalness: 1, emissive: 0x3a2400 }), 1.2);
const tDark = new THREE.MeshLambertMaterial({ color: 0x24282e });
const tLed = new THREE.MeshBasicMaterial({ color: 0x35e070 });
const turret = new THREE.Group();
const tYaw = new THREE.Group();
const tPitch = new THREE.Group();
const tParts = [];
const tBars = [];
{
  const G = (geo, x, y, z, rx, ry, rz) => xform(GS.plain(geo), x, y, z, rx, ry, rz);
  // socle fixe : plaque et couronne
  const base = new THREE.Mesh(GS.mergeGeos([G(new THREE.BoxGeometry(0.52, 0.035, 0.52), 0, 0.018, 0), G(new THREE.CylinderGeometry(0.2, 0.23, 0.09, 20), 0, 0.08, 0)]), tDark);
  base.castShadow = true; turret.add(base);
  tYaw.position.y = 0.13; turret.add(tYaw);
  // tête : caisson, plaque de blindage, deux caissons de munitions
  const head = new THREE.Mesh(GS.mergeGeos([
    G(new THREE.BoxGeometry(0.46, 0.2, 0.5), 0, 0.1, 0),
    G(new THREE.BoxGeometry(0.36, 0.05, 0.4), 0, 0.225, 0.04),
    G(new THREE.BoxGeometry(0.09, 0.15, 0.3), -0.275, 0.09, 0.06), G(new THREE.BoxGeometry(0.09, 0.15, 0.3), 0.275, 0.09, 0.06),
    G(new THREE.BoxGeometry(0.34, 0.1, 0.1), 0, 0.12, -0.28)
  ]), tMetal);
  head.castShadow = true; tYaw.add(head); tParts.push(head);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tLed); led.position.set(0.13, 0.28, 0.14); tYaw.add(led);
  tPitch.position.set(0, 0.12, -0.3); tYaw.add(tPitch);
  const shroud = new THREE.Mesh(GS.mergeGeos([G(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0, 0, 0.0), G(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0, 0.12, 0.0)]), tMetal);
  shroud.castShadow = true; tPitch.add(shroud); tParts.push(shroud);
  // quatre canons : les deux du haut n'existent que pour le Bolide X
  for (let i = 0; i < 4; i++) {
    const x = i & 1 ? 0.12 : -0.12, y = i & 2 ? 0.12 : 0;
    const g = new THREE.Group(); g.position.set(x, y, 0); tPitch.add(g);
    const barrel = new THREE.Mesh(GS.mergeGeos([
      G(new THREE.CylinderGeometry(0.032, 0.036, 0.92, 10), 0, 0, -0.5, Math.PI / 2, 0, 0),
      G(new THREE.BoxGeometry(0.085, 0.085, 0.1), 0, 0, -0.96)
    ]), tMetal);
    barrel.castShadow = true; g.add(barrel); tParts.push(barrel);
    tBars.push(g);
  }
  turret.visible = false;
  // le canon suit la voiture quand on change de modèle (concession, touche K)
  const mount = v => { v.group.add(turret); turret.position.set(0, v.dims.height + 0.08, v.dims.zFront * 0.15 + 0.4); };
  GS.carAttachments.push(mount); mount(GS.veh);
}
function refreshTurret() {
  for (const m of tParts) m.material = GS.levOn ? tGold : tMetal;
  tBars[2].visible = tBars[3].visible = GS.levOn;
}
refreshTurret();

// ---------- missiles du Bolide X ----------
const missileGeo = GS.mergeGeos([
  xform(GS.plain(new THREE.CylinderGeometry(0.065, 0.065, 0.55, 8)), 0, 0, 0, Math.PI / 2, 0, 0),
  xform(GS.plain(new THREE.ConeGeometry(0.065, 0.22, 8)), 0, 0, 0.385, Math.PI / 2, 0, 0),
  xform(GS.plain(new THREE.BoxGeometry(0.26, 0.016, 0.15)), 0, 0, -0.2), xform(GS.plain(new THREE.BoxGeometry(0.016, 0.26, 0.15)), 0, 0, -0.2)
]);
for (let i = 0; i < 6; i++) {
  const m = new THREE.Mesh(missileGeo, tGold); m.visible = false; m.frustumCulled = false; scene.add(m);
  missiles.push({ m, on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1, v: 0, age: 0, t: null, tx: 0, ty: 0, tz: 0, sm: 0 });
}

// ---------- visée ----------
function losClear(x1, y1, z1, x2, y2, z2) {           // le relief et les immeubles arrêtent les tirs
  const dx = x2 - x1, dz = z2 - z1, d = Math.hypot(dx, dz), n = Math.min(14, Math.ceil(d / 7));
  for (let i = 1; i < n; i++) {
    const u = i / n, x = x1 + dx * u, z = z1 + dz * u, y = y1 + (y2 - y1) * u;
    if (surfaceAt(x, z) > y + 0.4) return false;
    if (y < 9 && GS.CITY.blocked(x, z, 0.2)) return false;
  }
  return true;
}
function cnPick(bx, by, bz, range) {
  let best = null, bs = 1e9;
  const test = (kind, ref, x, y, z, w) => {
    const d = Math.hypot(x - bx, z - bz);
    if (d > range || d < 3 || d * w >= bs) return;
    if (!losClear(bx, by, bz, x, y, z)) return;
    bs = d * w; best = { kind, ref, x, y, z, d };
  };
  for (const o of officers) if (o.state !== 'dead' && o.state !== 'in' && !(o.c && o.c.leave)) test('officer', o, o.x, o.y + 1.2, o.z, 0.85);
  for (const c of cops) if (!c.dead && !c.leave && c.state !== 'abandon') test('cop', c, c.x, c.y + 0.9, c.z, 1);
  for (const E of ents) test('ent', E, E.x, E.y + Math.min(3, E.r * 0.9), E.z, E.kind === 'boss' ? 0.9 : 1);
  return best;
}
function cnValid(t) {
  if (!t) return false;
  if (t.kind === 'cop') return !t.ref.dead && cops.includes(t.ref);
  if (t.kind === 'officer') return t.ref.state !== 'dead' && officers.includes(t.ref);
  return ents.includes(t.ref);
}
function cnAim(t) {                                    // position actuelle de la cible (elle bouge)
  const r = t.ref;
  if (t.kind === 'cop') { t.x = r.x; t.y = r.y + 0.9; t.z = r.z; }
  else if (t.kind === 'officer') { t.x = r.x; t.y = r.y + 1.2; t.z = r.z; }
  else { t.x = r.x; t.y = r.y + Math.min(3, r.r * 0.9); t.z = r.z; }
}

function cnShoot(B, bs, t) {
  const L = GS.levOn, slot = CN.bar++ % (L ? 4 : 2);                                   // canons 0 (gauche) et 1 (droite) ; 2 et 3 : étage du haut (Bolide X)
  const bx = slot & 1 ? 0.12 : -0.12, by = slot & 2 ? 0.12 : 0;
  const wy = B.yaw + CN.yaw, el = CN.pitch, sw = Math.sin(wy), cw = Math.cos(wy);
  const zf = -0.3 - 0.96 * Math.cos(el), yf = 0.12 + by + 0.96 * Math.sin(el);   // pointe du canon dans le repère de la tête
  const mx = bs.x + bx * cw + zf * sw, mz = bs.z - bx * sw + zf * cw, my = bs.y + yf;
  const sp = 0.3;
  addTracer(mx, my, mz, t.x + (Math.random() - 0.5) * sp, t.y + (Math.random() - 0.5) * sp, t.z + (Math.random() - 0.5) * sp);
  GS.pt(glow, mx, my, mz, 0, 0, 0, 0.2, 0.06, 1, 0.72, 0.3).k = 2;
  gunshot(0.9, true);
  CN.rec[slot] = 1; CN.shots++;
  const k = L ? 2.4 : 1;
  if (t.kind === 'cop') hurtCop(t.ref, 14 * k);
  else if (t.kind === 'officer') hurtOfficer(t.ref, 14 * k, 'cannon');
  else { const i = ents.indexOf(t.ref); if (i >= 0) hurtEnt(t.ref, i, L ? 3 : 1); }
  for (let i = 0; i < 3; i++) GS.pt(GS.fire, t.x, t.y, t.z, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, (Math.random() - 0.5) * 6, 0.06, 0.22, 1, 0.82, 0.35);
}
function cnLaunch(bs, t) {                             // deux missiles qui partent vers le haut puis cherchent leur cible
  let n = 0;
  for (const q of missiles) {
    if (q.on) continue;
    q.on = true; q.age = 0; q.sm = 0; q.t = t.ref; q.kind = t.kind; q.tx = t.x; q.ty = t.y; q.tz = t.z;
    const s = n++ ? 1 : -1, dx = t.x - bs.x, dz = t.z - bs.z, d = Math.hypot(dx, dz) || 1;
    q.x = bs.x + s * 0.3; q.y = bs.y + 0.3; q.z = bs.z;
    const vx = dx / d * 14 + s * 6, vy = 22, vz = dz / d * 14, l = Math.hypot(vx, vy, vz);
    q.dx = vx / l; q.dy = vy / l; q.dz = vz / l; q.v = 38;
    if (n >= 2) break;
  }
  if (n) gunshot(1, true);
}
function cnMissiles(dt) {
  for (const q of missiles) {
    if (!q.on) continue;
    q.age += dt;
    if (q.t && cnValid({ kind: q.kind, ref: q.t })) { const r = q.t; q.tx = r.x; q.ty = (r.y || 0) + (q.kind === 'ent' ? 1.5 : 1); q.tz = r.z; } else q.t = null;
    let wx = q.tx - q.x, wy = q.ty - q.y, wz = q.tz - q.z; const d = Math.hypot(wx, wy, wz) || 1;
    wx /= d; wy /= d; wz /= d;
    const k = Math.min(1, dt * (q.age < 0.25 ? 2 : 5.5));        // d'abord ça monte, puis ça vise
    q.dx += (wx - q.dx) * k; q.dy += (wy - q.dy) * k; q.dz += (wz - q.dz) * k;
    const l = Math.hypot(q.dx, q.dy, q.dz) || 1; q.dx /= l; q.dy /= l; q.dz /= l;
    q.v = Math.min(80, q.v + 90 * dt);
    q.x += q.dx * q.v * dt; q.y += q.dy * q.v * dt; q.z += q.dz * q.v * dt;
    if ((q.sm -= dt) <= 0) { q.sm = 0.028; const p = GS.pt(smoke, q.x - q.dx * 0.5, q.y - q.dy * 0.5, q.z - q.dz * 0.5, 0, 0.3, 0, 0.17, 0.75, 0.82, 0.82, 0.8); p.gr = 1.2; GS.pt(GS.fire, q.x - q.dx * 0.35, q.y - q.dy * 0.35, q.z - q.dz * 0.35, 0, 0, 0, 0.1, 0.12, 1, 0.7, 0.25); }
    const close = Math.hypot(q.tx - q.x, q.ty - q.y, q.tz - q.z) < 2.6, ground = q.y < surfaceAt(q.x, q.z) + 0.3;
    if (close || ground || q.age > 3.6) {
      q.on = false; q.m.visible = false;
      const gy = Math.max(surfaceAt(q.x, q.z), q.y - 1.1);
      GS.createExplosion(q.x, gy, q.z, 1.0, true);
      crunch(16);
      GS.copsBlast(q.x, q.z, 8);
      for (let i = ents.length - 1; i >= 0; i--) { const E = ents[i]; if (Math.hypot(E.x - q.x, E.z - q.z) < 9 + E.r * 0.5) hurtEnt(E, i, 3); }
    }
  }
}

// ---------- une image ----------
export function updateCannon(dt) {
  tickExtras(dt);                                          // pointes et canon lourd (cannon/extra.js)
  const has = GS.cannonOn || GS.levOn;
  turret.visible = has && !GS.carBurnt && !(GS.camMode === 0 && !GS.onFoot);
  if (!has || !GS.started) return;
  cnMissiles(dt);
  for (let i = 0; i < 4; i++) { CN.rec[i] = Math.max(0, CN.rec[i] - dt * 7); tBars[i].position.z = CN.rec[i] * 0.1; }
  if (GS.gameOver || GS.carBurnt) { CN.target = null; tLed.color.setHex(0x3a1410); return; }
  const B = GS.onFoot ? GS.PK : GS.P, sn = Math.sin(B.yaw), cs = Math.cos(B.yaw);
  const bs = { x: B.x + 0.62 * sn, y: B.y + 1.58, z: B.z + 0.62 * cs };
  CN.scan -= dt; CN.cd -= dt; CN.msl -= dt;
  if (!cnValid(CN.target)) CN.target = null;
  if (CN.scan <= 0 || !CN.target) { CN.scan = 0.15; CN.target = cnPick(bs.x, bs.y, bs.z, GS.levOn ? 150 : 80); }
  const t = CN.target, spd = GS.levOn ? 13 : 8;
  let wantYaw, wantPitch;
  if (t) {
    cnAim(t);
    const dx = t.x - bs.x, dz = t.z - bs.z, d = Math.hypot(dx, dz) || 1;
    wantYaw = normAngle(Math.atan2(-dx, -dz) - B.yaw);
    wantPitch = clamp(Math.atan2(t.y - bs.y, d), -0.25, 0.7); t.d = d;
  } else { CN.idle += dt; wantYaw = 0.5 * Math.sin(CN.idle * 0.8); wantPitch = 0; }
  const turn = t ? spd : 1.6, dyaw = normAngle(wantYaw - CN.yaw);
  CN.yaw = normAngle(CN.yaw + clamp(dyaw, -turn * dt, turn * dt));
  CN.pitch += clamp(wantPitch - CN.pitch, -turn * dt, turn * dt);
  tYaw.rotation.y = CN.yaw; tPitch.rotation.x = CN.pitch;
  tLed.color.setHex(t ? 0xff3b2e : 0x35e070);
  if (t && Math.abs(dyaw) < 0.14 && CN.cd <= 0) {
    CN.cd = GS.levOn ? 0.085 : 0.26;
    cnShoot(B, bs, t);
    if (GS.levOn && CN.msl <= 0 && t.d > 10) { CN.msl = 2.2; cnLaunch(bs, t); }
  }
}
export function syncCannon(ox, oz) {
  syncExtras(ox, oz);
  for (const q of missiles) {
    q.m.visible = q.on;
    if (q.on) { q.m.position.set(q.x - ox, q.y, q.z - oz); q.m.lookAt(q.x + q.dx - ox, q.y + q.dy, q.z + q.dz - oz); }
  }
}

// ---------- achats ----------
function buyCannon() { GS.cannonOn = true; refreshTurret(); showHint('Canon installé · il tire seul sur la police et les ennemis', 3600); }
GS.buyCannon = buyCannon;
export const BOLIDE_HOURS = 5;                                     // heures de jeu avant que le Bolide X soit en vente
GS.bolideGate = () => ((save.playT || 0) / 3600 >= BOLIDE_HOURS ? '' : 'en vente après ' + BOLIDE_HOURS + ' h de jeu (' + ((save.playT || 0) / 3600).toFixed(1).replace('.', ',') + ' h)');
function buyBolide() { GS.levOn = true; GS.cannonOn = true; paintCar(); refreshTurret(); showHint('Bolide X · rien ne peut plus te détruire', 3600); }
GS.buyBolide = buyBolide;
