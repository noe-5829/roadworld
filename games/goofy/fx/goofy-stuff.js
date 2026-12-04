// Les trucs goofy (touche G, page de triche) : des idées absurdes tirées de la culture internet, toutes dessinées ici (rien d'emprunté).
// Pas de son (Goofy est muet). Les flashs plein écran sont coupés si le système demande « moins d'animations ».
import { GS, host } from '../engine/shared.js';
import { scene } from '../render/10-rendering.js';
import { surfaceAt } from '../world/00-core.js';

const props = [];          // objets à physique simple : { m, x, y, z, vx, vy, vz, r, spin, life, hit }
const followers = [];      // objets qui suivent la voiture : { m, dx, dz, h, life, ph }
const mat = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const originXZ = () => [Math.round(GS.P.x / 1000) * 1000, Math.round(GS.P.z / 1000) * 1000];
const ahead = d => [GS.P.x - Math.sin(GS.P.yaw) * d, GS.P.z - Math.cos(GS.P.yaw) * d];

// ---------- affichage (bannière, screamer) ----------
function fxLayer() {
  let l = document.getElementById('goofy-fx');
  if (!l) { l = document.createElement('div'); l.id = 'goofy-fx'; document.body.appendChild(l); }
  return l;
}
function banner(text) {
  const b = document.createElement('div'); b.className = 'gf-banner'; b.textContent = text;
  fxLayer().appendChild(b); setTimeout(() => b.remove(), 1900);
}
function screamerFace() {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#e9e2c8'; g.fillRect(8, 4, 80, 88);                         // visage
  g.fillStyle = '#12120e'; g.fillRect(14, 22, 28, 26); g.fillRect(54, 22, 28, 26);   // orbites
  g.fillStyle = '#f05b58'; g.fillRect(24, 30, 8, 10); g.fillRect(64, 30, 8, 10);     // pupilles rouges
  g.fillStyle = '#12120e'; g.fillRect(18, 58, 60, 30);                       // bouche grande ouverte
  g.fillStyle = '#e9e2c8';
  for (let i = 0; i < 6; i++) { g.fillRect(20 + i * 10, 58, 6, 8); g.fillRect(24 + i * 10, 80, 6, 8); }   // dents
  g.fillStyle = '#f05b58'; g.fillRect(34, 70, 28, 10);                       // langue
  return c;
}
function screamer() {
  banner('BOO !');
  if (reduced()) return;                                                      // pas de flash pour qui ne le souhaite pas
  const d = document.createElement('div'); d.className = 'gf-scream'; d.appendChild(screamerFace());
  fxLayer().appendChild(d); setTimeout(() => d.remove(), 950);
}

// ---------- fabrication ----------
function addProp(m, x, z, h, o) {
  scene.add(m);
  const p = Object.assign({ m, x, y: h, z, vx: 0, vy: 0, vz: 0, r: 2, spin: 0, life: 40, hit: false }, o);
  props.push(p); return p;
}
function duck() {
  const g = new THREE.Group(), y = mat(0xfad24c), o = mat(0xf08a2a), k = mat(0x12120e);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), y); body.scale.set(1.2, 0.9, 1.5); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), y); head.position.set(0, 1.1, -0.9); g.add(head);
  const beak = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.5), o); beak.position.set(0, 1.0, -1.5); g.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), k); e.position.set(s * 0.3, 1.3, -1.35); g.add(e); }
  g.scale.setScalar(2.6);
  const [x, z] = ahead(45);
  addProp(g, x, z, surfaceAt(x, z) + 90, { r: 5, vy: -30, life: 30 });
  banner('CANARD GÉANT');
}
function cones() {
  const base = mat(0xf08a2a), band = mat(0xf4f2e9);
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 8), base); c.position.y = 0.6; g.add(c);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.34, 0.2, 8), band); b.position.y = 0.55; g.add(b);
    const [x, z] = ahead(30 + (i % 13) * 3.2); const side = (i < 13 ? -1 : 1) * (2 + (i % 3) * 2.2);
    const px = x + Math.cos(GS.P.yaw) * side, pz = z - Math.sin(GS.P.yaw) * side;
    addProp(g, px, pz, surfaceAt(px, pz), { r: 1.8, life: 60 });
  }
  banner('SOIRÉE DES CÔNES');
}
function chonk() {                                                            // un chat énorme, rond, qui flotte à côté de la voiture
  const g = new THREE.Group(), f = mat(0xf08a2a), w = mat(0xf4f2e9), k = mat(0x12120e);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), f); body.scale.set(1.5, 1.2, 1.3); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 10), f); head.position.set(0, 0.5, -1.3); g.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4), f); ear.position.set(s * 0.45, 1.15, -1.3); g.add(ear);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.05), k); eye.position.set(s * 0.28, 0.6, -2.0); g.add(eye);
  }
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), w); belly.position.set(0, -0.35, -0.3); belly.scale.set(1.2, 0.6, 1); g.add(belly);
  g.scale.setScalar(3.2); scene.add(g);
  followers.push({ m: g, dx: 11, dz: 0, h: 9, life: 16, ph: 0 });
  banner('GROS CHAT');
}
function stonks() {                                                           // une flèche verte géante qui monte, et de l'argent facile
  const g = new THREE.Group(), m = mat(0x62c55b);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7, 0.8), m); shaft.position.y = 3.5; g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(3, 3.5, 4), m); head.position.y = 8.6; head.rotation.y = Math.PI / 4; g.add(head);
  g.scale.setScalar(1.8);
  const [x, z] = ahead(40);
  addProp(g, x, z, surfaceAt(x, z), { r: 3, life: 12, spin: 0.8, vy: 0 });
  GS.addMoney(10000, 'À LA LUNE');
  banner('ÇA MONTE !');
}
function disco() {                                                            // les couleurs du monde tournent pendant 8 s
  if (reduced()) { banner('MODE DISCO (calme)'); return; }
  const cv = host.ctx.canvas, t0 = performance.now();
  banner('MODE DISCO');
  const tick = () => {
    const t = (performance.now() - t0) / 1000;
    if (t > 8) { cv.style.filter = ''; return; }
    cv.style.filter = 'hue-rotate(' + ((t * 220) % 360).toFixed(0) + 'deg) saturate(1.6)';
    requestAnimationFrame(tick);
  };
  tick();
}
function fakeError() {
  host.ctx.ui.toast('Erreur 404 : le sérieux est introuvable', { kind: 'bad', duration: 2600 });
  banner('OUPS');
}
function launchAll() {                                                        // chaos : tout le monde est invité
  cones(); duck(); chonk();
}

export const GOOFY_STUFF = [
  { id: 'screamer', label: 'Screamer', fn: screamer },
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

export function updateGoofy(dt) {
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
    if (p.life <= 0 || d > 700) { scene.remove(p.m); props.splice(i, 1); }
  }
  for (let i = followers.length - 1; i >= 0; i--) {
    const f = followers[i]; f.life -= dt; f.ph += dt;
    const side = Math.cos(GS.P.yaw), fwd = Math.sin(GS.P.yaw);
    const x = GS.P.x + side * f.dx - fwd * 6, z = GS.P.z - fwd * f.dx - Math.cos(GS.P.yaw) * 6;
    f.m.position.set(x - ox, GS.P.y + f.h + Math.sin(f.ph * 2) * 0.8, z - oz);
    f.m.rotation.y = GS.P.yaw + Math.PI * 0.5 * 0 + Math.sin(f.ph) * 0.2;
    if (f.life <= 0) { scene.remove(f.m); followers.splice(i, 1); }
  }
}
