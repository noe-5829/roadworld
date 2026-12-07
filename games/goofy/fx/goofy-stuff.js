// Les trucs goofy (touche G, page de triche) : des idées absurdes tirées de la culture internet, toutes dessinées ici (rien d'emprunté).
// Pas de son (Goofy est muet), pas de screamer. Le mode disco est coupé si le système demande « moins d'animations ».
import { GS, host } from '../engine/shared.js';
import { scene } from '../render/10-rendering.js';
import { surfaceAt } from '../world/00-core.js';

const props = [];          // objets à physique simple : { m, x, y, z, vx, vy, vz, r, spin, life, hit, slot? }
const followers = [];      // objets qui suivent la voiture : { m, dx, dz, h, life, ph }
const mat = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const originXZ = () => [Math.round(GS.P.x / 1000) * 1000, Math.round(GS.P.z / 1000) * 1000];
const ahead = d => [GS.P.x - Math.sin(GS.P.yaw) * d, GS.P.z - Math.cos(GS.P.yaw) * d];

// ---------- affichage (bannière) ----------
function fxLayer() {
  let l = document.getElementById('goofy-fx');
  if (!l) { l = document.createElement('div'); l.id = 'goofy-fx'; document.body.appendChild(l); }
  return l;
}
function banner(text) {
  const b = document.createElement('div'); b.className = 'gf-banner'; b.textContent = text;
  fxLayer().appendChild(b); setTimeout(() => b.remove(), 1900);
}
// ---------- fabrication ----------
// Règle de rendu (PC modeste, budget de 350 appels) : chaque truc goofy est UN SEUL maillage (formes fusionnées, couleurs dans les sommets),
// et les cônes partagent un seul InstancedMesh.
const lin = c => { const k = new THREE.Color(c); return [Math.pow(k.r, 2.2), Math.pow(k.g, 2.2), Math.pow(k.b, 2.2)]; };
const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });
function merged(parts) {                                   // parts : [{ geo, color, pos, scale, rot }] -> un seul BufferGeometry coloré
  const pos = [], nor = [], col = [];
  for (const q of parts) {
    const g = q.geo.index ? q.geo.toNonIndexed() : q.geo.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(q.pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(q.rot || [0, 0, 0]))), new THREE.Vector3(...(q.scale || [1, 1, 1])));
    g.applyMatrix4(m);
    const c = lin(q.color), pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++) { pos.push(pa.getX(i), pa.getY(i), pa.getZ(i)); nor.push(na.getX(i), na.getY(i), na.getZ(i)); col.push(c[0], c[1], c[2]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const solo = (parts, s) => { const m = new THREE.Mesh(merged(parts), vmat); m.scale.setScalar(s || 1); return m; };
const dummyHolder = new THREE.Object3D();                   // porte la position d'un cône instancié
function addProp(m, x, z, h, o) {
  if (m.isMesh || m.isGroup) scene.add(m);
  const p = Object.assign({ m, x, y: h, z, vx: 0, vy: 0, vz: 0, r: 2, spin: 0, life: 40, hit: false }, o);
  props.push(p); return p;
}
function duck() {
  const m = solo([
    { geo: new THREE.SphereGeometry(1, 10, 8), color: 0xfad24c, scale: [1.2, 0.9, 1.5] },
    { geo: new THREE.SphereGeometry(0.6, 8, 6), color: 0xfad24c, pos: [0, 1.1, -0.9] },
    { geo: new THREE.BoxGeometry(0.5, 0.15, 0.5), color: 0xf08a2a, pos: [0, 1.0, -1.5] },
    { geo: new THREE.BoxGeometry(0.12, 0.12, 0.05), color: 0x12120e, pos: [-0.3, 1.3, -1.35] },
    { geo: new THREE.BoxGeometry(0.12, 0.12, 0.05), color: 0x12120e, pos: [0.3, 1.3, -1.35] },
  ], 2.6);
  const [x, z] = ahead(45);
  addProp(m, x, z, surfaceAt(x, z) + 90, { r: 5, vy: -30, life: 30 });
  banner('CANARD GÉANT');
}
let coneMesh = null, coneFree = [];
function cones() {
  const N = 26;
  if (!coneMesh) {
    const g = merged([{ geo: new THREE.ConeGeometry(0.45, 1.2, 8), color: 0xf08a2a, pos: [0, 0.6, 0] }, { geo: new THREE.CylinderGeometry(0.27, 0.34, 0.2, 8), color: 0xf4f2e9, pos: [0, 0.55, 0] }]);
    coneMesh = new THREE.InstancedMesh(g, vmat, N); coneMesh.frustumCulled = false; coneMesh.count = 0; coneMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    coneFree = Array.from({ length: N }, (_, i) => i);
  }
  if (!coneMesh.parent) scene.add(coneMesh);
  for (let i = 0; i < N && coneFree.length; i++) {
    const slot = coneFree.pop(); coneMesh.count = Math.max(coneMesh.count, slot + 1);
    const o = new THREE.Object3D();
    const [x, z] = ahead(30 + (i % 13) * 3.2); const side = (i < 13 ? -1 : 1) * (2 + (i % 3) * 2.2);
    const px = x + Math.cos(GS.P.yaw) * side, pz = z - Math.sin(GS.P.yaw) * side;
    addProp(o, px, pz, surfaceAt(px, pz), { r: 1.8, life: 60, slot });
  }
  banner('SOIRÉE DES CÔNES');
}
function chonk() {                                                            // un chat énorme, rond, qui flotte à côté de la voiture
  const f = 0xf08a2a, parts = [
    { geo: new THREE.SphereGeometry(1, 12, 10), color: f, scale: [1.5, 1.2, 1.3] },
    { geo: new THREE.SphereGeometry(0.75, 10, 8), color: f, pos: [0, 0.5, -1.3] },
    { geo: new THREE.SphereGeometry(0.8, 8, 6), color: 0xf4f2e9, pos: [0, -0.35, -0.3], scale: [1.2, 0.6, 1] },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: new THREE.ConeGeometry(0.28, 0.5, 4), color: f, pos: [s * 0.45, 1.15, -1.3] });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.2, 0.05), color: 0x12120e, pos: [s * 0.28, 0.6, -2.0] });
  }
  const g = solo(parts, 3.2); scene.add(g);
  followers.push({ m: g, dx: 11, dz: 0, h: 9, life: 16, ph: 0 });
  banner('GROS CHAT');
}
function stonks() {                                                           // une flèche verte géante qui monte, et de l'argent facile
  const g = solo([
    { geo: new THREE.BoxGeometry(1.4, 7, 0.8), color: 0x62c55b, pos: [0, 3.5, 0] },
    { geo: new THREE.ConeGeometry(3, 3.5, 4), color: 0x62c55b, pos: [0, 8.6, 0], rot: [0, Math.PI / 4, 0] },
  ], 1.8);
  const [x, z] = ahead(40);
  addProp(g, x, z, surfaceAt(x, z), { r: 3, life: 12, spin: 0.8, vy: 0 });
  GS.addMoney(10000, 'À LA LUNE');
  banner('ÇA MONTE !');
}
let discoT = 0;                                                               // mode disco : les couleurs du monde tournent 8 s (piloté par updateGoofy)
function disco() {
  if (reduced()) { banner('MODE DISCO (calme)'); return; }
  discoT = 8; banner('MODE DISCO');
}
function fakeError() {
  host.ctx.ui.toast('Erreur 404 : le sérieux est introuvable', { kind: 'bad', duration: 2600 });
  banner('OUPS');
}
function launchAll() {                                                        // chaos : tout le monde est invité
  cones(); duck(); chonk();
}

export const GOOFY_STUFF = [
  { id: 'duck', label: 'Canard géant', fn: duck },
  { id: 'cones', label: 'Soirée des cônes', fn: cones },
  { id: 'cat', label: 'Gros chat', fn: chonk },
  { id: 'stonks', label: 'Stonks (+10 000 $)', fn: stonks },
  { id: 'disco', label: 'Mode disco', fn: disco },
  { id: 'error', label: 'Fausse erreur', fn: fakeError },
  { id: 'all', label: 'Tout en même temps', fn: launchAll },
];
export function spawnGoofy(id) {
  if (!GS.started || GS.gameOver) return;
  const it = id ? GOOFY_STUFF.find(s => s.id === id) : GOOFY_STUFF[Math.floor(Math.random() * (GOOFY_STUFF.length - 1))];   // au hasard : jamais « tout »
  if (it) it.fn();
}
GS.spawnGoofy = spawnGoofy;

let coneDirty = false;
export function updateGoofy(dt) {
  if (discoT > 0) {
    discoT -= dt; const cv = host.ctx.canvas;
    cv.style.filter = discoT > 0 ? 'hue-rotate(' + (((8 - discoT) * 220) % 360).toFixed(0) + 'deg) saturate(1.6)' : '';
  }
  if (!props.length && !followers.length) return;
  const [ox, oz] = originXZ();
  const sp = Math.hypot(GS.P.vx, GS.P.vz);
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i]; p.life -= dt;
    p.vy -= 28 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
    const gy = surfaceAt(p.x, p.z);
    if (p.y < gy) { p.y = gy; if (p.vy < -4) p.vy = -p.vy * 0.45; else p.vy = 0; p.vx *= 0.97; p.vz *= 0.97; }
    const dx = p.x - GS.P.x, dz = p.z - GS.P.z, d = Math.hypot(dx, dz);
    if (d < p.r + 1.8 && Math.abs(p.y - GS.P.y) < p.r + 3 && sp > 2) {      // la voiture tape dedans : ça décolle
      const k = (sp * 1.1 + 6) / Math.max(d, 0.5);
      p.vx = dx * k * 0.5 + GS.P.vx * 0.9; p.vz = dz * k * 0.5 + GS.P.vz * 0.9; p.vy = 8 + sp * 0.25; p.spin = (Math.random() - 0.5) * 9;
      if (!p.hit) { p.hit = true; GS.addMoney(25); }
    }
    p.m.position.set(p.x - ox, p.y, p.z - oz); p.m.rotation.y += p.spin * dt; if (p.hit) p.m.rotation.x += p.spin * 0.4 * dt;
    if (p.slot !== undefined) { p.m.updateMatrix(); coneMesh.setMatrixAt(p.slot, p.m.matrix); coneDirty = true; }
    if (p.life <= 0 || d > 700) {
      if (p.slot !== undefined) { p.m.scale.setScalar(0); p.m.updateMatrix(); coneMesh.setMatrixAt(p.slot, p.m.matrix); coneFree.push(p.slot); coneDirty = true; }
      else scene.remove(p.m);
      props.splice(i, 1);
    }
  }
  if (coneDirty && coneMesh) { coneMesh.instanceMatrix.needsUpdate = true; coneDirty = false; }
  for (let i = followers.length - 1; i >= 0; i--) {
    const f = followers[i]; f.life -= dt; f.ph += dt;
    const side = Math.cos(GS.P.yaw), fwd = Math.sin(GS.P.yaw);
    const x = GS.P.x + side * f.dx - fwd * 6, z = GS.P.z - fwd * f.dx - Math.cos(GS.P.yaw) * 6;
    f.m.position.set(x - ox, GS.P.y + f.h + Math.sin(f.ph * 2) * 0.8, z - oz);
    f.m.rotation.y = GS.P.yaw + Math.PI * 0.5 * 0 + Math.sin(f.ph) * 0.2;
    if (f.life <= 0) { scene.remove(f.m); followers.splice(i, 1); }
  }
}
