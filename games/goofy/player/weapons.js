// Armes à tir manuel de Chaos Road (demande de Noé du 8 déc. : mitrailleuse, lance-roquettes, lames/pointes, canon amélioré).
// Ce fichier tient l'inventaire, la sélection, les munitions, le HUD et le tir ; le canon automatique reste dans cannon/ (agent 8).
// G : tirer (maintenir) · T : arme suivante. Munitions : elles se rechargent seules (pas d'achat de balles).
// Pour ajouter une arme : une entrée dans WEAPONS avec shoot(o) ; `o` = bouche du canon et direction de la voiture.
import { GS, host } from '../engine/shared.js';
import { crunch } from '../audio/audio.js';
import { EQUIP_PRICE } from '../economy/prices.js';
import { EXTRA } from '../cannon/extra.js';
import { hurtTarget, targets } from '../bosses/bosses.js';
import { smoke } from '../fx/fx.js';
import { cops, hurtCop, hurtOfficer, officers } from '../police/police.js';
import { surfaceAt } from '../world/world-1.js';
import { save, showHint } from './player-1.js';

const RANGE = 110, CONE = 0.11;                              // portée (m) et demi-angle d'aide à la visée (rad, ≈ 6°)
let entHits = 0;

// cible la plus proche devant la voiture (dans le cône) : police, agents à pied, bêtes et boss
function aimTarget(o) {
  let best = null, bd = RANGE;
  const test = (kind, ref, x, y, z, r) => {
    const dx = x - o.x, dz = z - o.z, along = dx * o.fx + dz * o.fz;
    if (along < 2 || along > bd) return;
    if (Math.abs(dx * o.fz - dz * o.fx) > r + along * CONE || Math.abs(y - o.y) > 6 + r) return;
    bd = along; best = { kind, ref, x, y, z };
  };
  for (const f of officers) if (f.state !== 'dead' && f.state !== 'in' && !(f.c && f.c.leave)) test('officer', f, f.x, f.y + 1.2, f.z, 0.8);
  for (const c of cops) if (!c.dead && !c.leave) test('cop', c, c.x, c.y + 0.9, c.z, 1.4);
  for (const E of targets()) test('ent', E, E.x, E.y + Math.min(3, E.r * 0.9), E.z, E.r || 1);
  return best;
}
const spark = (x, y, z, s, life, r, g, b) => GS.pt(GS.fire, x, y, z, 0, 0, 0, s, life, r, g, b);

function shootMG(o) {
  const t = aimTarget(o), j = () => (Math.random() - 0.5) * 0.8;
  const ex = t ? t.x + j() : o.x + o.fx * 60 + j() * 3, ey = t ? t.y + j() : o.y + j(), ez = t ? t.z + j() : o.z + o.fz * 60 + j() * 3;
  spark(o.x, o.y, o.z, 0.45, 0.08, 1, 0.75, 0.3);
  for (let i = 1; i <= 5; i++) { const u = i / 6 + Math.random() * 0.08; spark(o.x + (ex - o.x) * u, o.y + (ey - o.y) * u, o.z + (ez - o.z) * u, 0.28, 0.1, 1, 0.85, 0.3); }
  if (!t) return;
  if (t.kind === 'cop') hurtCop(t.ref, 5);
  else if (t.kind === 'officer') hurtOfficer(t.ref, 5, 'cannon');
  else if (++entHits % 3 === 0) hurtTarget(t.ref, 1);        // les bêtes ont des points de vie entiers : 1 pour 3 balles
  for (let i = 0; i < 2; i++) GS.pt(GS.fire, t.x, t.y, t.z, j() * 6, 1 + Math.random() * 3, j() * 6, 0.07, 0.2, 1, 0.8, 0.35);
}

const rockets = [];
function shootRocket(o) {
  const t = aimTarget(o);
  let dx = o.fx, dy = 0, dz = o.fz;
  if (t) { dx = t.x - o.x; dy = t.y - o.y; dz = t.z - o.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; }
  rockets.push({ x: o.x, y: o.y, z: o.z, dx, dy, dz, v: 45, age: 0 });
}
function explode(q) {
  GS.createExplosion(q.x, Math.max(surfaceAt(q.x, q.z), q.y - 1), q.z, 1.1, true);
  crunch(16); GS.copsBlast(q.x, q.z, 9);
  for (const E of targets()) if (Math.hypot(E.x - q.x, E.z - q.z) < 8 + E.r * 0.5) hurtTarget(E, 4);
}
function stepRockets(dt) {
  for (let k = rockets.length - 1; k >= 0; k--) {
    const q = rockets[k]; q.age += dt; q.v = Math.min(95, q.v + 80 * dt);
    q.x += q.dx * q.v * dt; q.y += q.dy * q.v * dt; q.z += q.dz * q.v * dt;
    spark(q.x, q.y, q.z, 0.35, 0.09, 1, 0.7, 0.25);
    const p = GS.pt(smoke, q.x - q.dx, q.y - q.dy, q.z - q.dz, 0, 0.3, 0, 0.2, 0.7, 0.8, 0.8, 0.8); if (p) p.gr = 1.2;
    const hit = [...cops.filter(c => !c.dead), ...officers.filter(f => f.state !== 'dead' && f.state !== 'in'), ...targets()].some(e => Math.hypot(e.x - q.x, e.z - q.z) < 2 + (e.r || 0) * 0.6 && Math.abs(e.y + 1 - q.y) < 3 + (e.r || 0));
    if (hit || q.y < surfaceAt(q.x, q.z) + 0.2 || q.age > 2.5) { rockets.splice(k, 1); explode(q); }
  }
}

// `rate` : tirs par seconde · `max` : réserve · `regen` : unités rendues par seconde après 0,6 s sans tirer
export const WEAPONS = [
  { id: 'mg', name: 'Mitrailleuse', icon: 'fire', price: EQUIP_PRICE.mg, level: 3, rate: 11, max: 100, regen: 18, shoot: shootMG, power: 1 },
  { id: 'rocket', name: 'Lance-roquettes', icon: 'fire', price: EQUIP_PRICE.rocket, level: 5, rate: 0.8, max: 6, regen: 0.3, shoot: shootRocket, power: 3 },
  ...EXTRA,                                                  // pointes (toujours actives) et canon lourd : cannon/extra.js
];
export const byId = id => WEAPONS.find(w => w.id === id);
const inv = () => save.weapons || (save.weapons = { owned: [], cur: '' });
export const ownsWeapon = id => inv().owned.includes(id);
const ammo = {};                                              // réserve courante (pas sauvegardée : pleine au chargement)
let cool = 0, idle = 1, el = null, shown = '';

export function selectWeapon(id) {
  if (!ownsWeapon(id) || byId(id).passive) return false;
  inv().cur = id; GS.saveSoon(); showHint(byId(id).name + ' · G pour tirer, T pour changer', 1800); return true;
}
export function toggleWeapon(id) {                             // bouton du garage : « Équiper » / « Retirer »
  if (!ownsWeapon(id)) return false;
  if (byId(id).passive) { const off = inv().off || (inv().off = []), i = off.indexOf(id); if (i < 0) off.push(id); else off.splice(i, 1); GS.saveSoon(); return true; }
  if (inv().cur !== id) return selectWeapon(id);
  inv().cur = ''; GS.saveSoon(); return true;
}
export function giveWeapon(id) {                              // sans paiement (triche)
  if (!byId(id) || ownsWeapon(id)) return false;
  inv().owned.push(id); if (!byId(id).passive) inv().cur = id; GS.saveSoon(); return true;
}
export function buyWeapon(id) {
  const w = byId(id); if (!w || ownsWeapon(id)) return false;
  if (GS.level < w.level) { host.ctx.ui.toast('Niveau ' + w.level + ' requis', { kind: 'bad', duration: 1400 }); return false; }
  if (GS.money < w.price) { host.ctx.ui.toast('Il faut ' + w.price.toLocaleString('fr-FR') + ' $', { kind: 'bad', duration: 1400 }); return false; }
  GS.money -= w.price; GS.setMoney(); giveWeapon(id); host.ctx.ui.toast(w.name + (w.passive ? ' installées · percute pour blesser' : ' en place · G pour tirer'), { kind: 'good', duration: 2400 }); return true;
}

// l'arme équipée est montée sur le toit (sans elle, on ne voit pas d'où partent les tirs)
let mount = null, mountId = '', mountCar = '';
function paintMount(w) {
  const g = GS.veh && GS.veh.group, id = w ? w.id : '', car = save.car;
  if (!g || (id === mountId && car === mountCar && (!mount || mount.parent === g))) return;
  if (mount && mount.parent) mount.parent.remove(mount);
  if (mount) mount.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });     // sinon chaque changement de voiture en laisse une en mémoire
  mount = null; mountId = id; mountCar = car;
  if (!w) return;
  // hauteur du toit : rayon tiré d'en haut (la boîte englobante compte aussi des éléments cachés, l'arme flottait)
  g.updateMatrixWorld(true);
  const from = g.localToWorld(new THREE.Vector3(0, 12, 0.2)), down = g.localToWorld(new THREE.Vector3(0, 0, 0.2)).sub(from).normalize();
  const shown = o => { for (; o && o !== g; o = o.parent) if (!o.visible) return false; return true; };
  const meshes = [];
  g.traverse(o => { if (o.isMesh && shown(o) && !(o.material && o.material.transparent)) meshes.push(o); });   // pas les halos (sprites)
  const hit = new THREE.Raycaster(from, down, 0, 14).intersectObjects(meshes, false)[0];
  const roof = hit ? g.worldToLocal(hit.point.clone()).y : 1.5;
  const dark = new THREE.MeshLambertMaterial({ color: 0x2b2f36 }), metal = new THREE.MeshLambertMaterial({ color: 0x8d949e }), red = new THREE.MeshLambertMaterial({ color: 0xac1f1d });
  // toutes les boîtes dans une seule géométrie colorée : un appel de dessin et une ombre au lieu d'un par boîte
  const pos = [], nor = [], col = [];
  const part = (sx, sy, sz, x, y, z, m) => {
    const g0 = new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), b = g0.toNonIndexed(), c = m.color;
    pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array);
    for (let i = 0; i < b.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    g0.dispose(); b.dispose();
  };
  mount = new THREE.Group();
  part(0.5, 0.16, 0.5, 0, 0.08, 0, dark);                                   // socle
  if (w.build) w.build(part, { dark, metal, red });
  else if (id === 'mg') { part(0.42, 0.28, 0.55, 0, 0.3, 0.05, dark); for (const x of [-0.1, 0.1]) part(0.09, 0.09, 1.0, x, 0.34, -0.65, metal); }
  else for (const x of [-0.24, 0.24]) { part(0.36, 0.36, 1.25, x, 0.34, -0.1, dark); part(0.22, 0.22, 0.2, x, 0.34, -0.78, red); }
  const geo = new THREE.BufferGeometry();
  for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  const body = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); body.castShadow = true; mount.add(body);
  dark.dispose(); metal.dispose(); red.dispose();
  if (car === 'moto' || car === 'kart') { mount.scale.setScalar(0.55); mount.position.set(0, car === 'moto' ? 0.75 : 0.3, -0.85); }   // pas de toit : à l'avant, pas au-dessus du pilote
  else if (car === 'heli_police') { mount.scale.setScalar(0.55); mount.position.set(0, 0.15, -1.6); }    // sous le nez, pas dans le rotor
  else mount.position.set(0, roof - 0.04, 0.2);
  g.add(mount);
}

function paintHud(w) {
  const txt = w ? w.name + '  ' + Math.floor(ammo[w.id]) + ' / ' + w.max + '  ·  G' : '';
  if (txt === shown) return; shown = txt;
  if (!el) {
    el = document.createElement('div'); el.id = 'weapon-hud';
    el.style.cssText = 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:6;pointer-events:none;padding:8px 12px;background:var(--rw-night,#171d26);color:var(--rw-paper,#f4f2e9);border:3px solid var(--rw-ink,#12120e);font-family:var(--rw-font-text,inherit);font-size:15px;white-space:pre';
    document.body.appendChild(el);
  }
  el.textContent = txt; el.style.display = txt ? 'block' : 'none';
}

// Voiture détruite : le jeu n'appelle plus updateWeapons, donc on cache le compteur (et on retire les roquettes en vol) d'ici.
setInterval(() => { if (GS.gameOver && (shown || rockets.length)) { rockets.length = 0; paintHud(null); } }, 200);

export function updateWeapons(dt) {
  if (rockets.length) stepRockets(dt);
  const active = GS.started && !GS.gameOver && !GS.onFoot && !GS.modalOpen, I = inv(), ia = host.ctx.input;
  const guns = I.owned.filter((id) => byId(id) && !byId(id).passive);
  if (active && ia.pressed('weapon') && guns.length) selectWeapon(guns[(guns.indexOf(I.cur) + 1) % guns.length]);
  const w = active && ownsWeapon(I.cur) ? byId(I.cur) : null;
  for (const W of WEAPONS) if (W.max && ammo[W.id] === undefined) ammo[W.id] = W.max;
  cool -= dt; idle += dt;
  if (w && ia.down('fire') && ammo[w.id] >= 1) {
    idle = 0;
    if (cool <= 0) {
      cool = 1 / w.rate; ammo[w.id] -= 1;
      const P = GS.P, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
      w.shoot({ x: P.x + fx * 2.2, y: (P.y || 0) + 1.9, z: P.z + fz * 2.2, fx, fz });
    }
  }
  if (idle > 0.6) for (const W of WEAPONS) if (W.max) ammo[W.id] = Math.min(W.max, ammo[W.id] + W.regen * dt);
  paintHud(w);
  paintMount(ownsWeapon(I.cur) ? byId(I.cur) : null);                       // reste sur le toit même à pied
}
