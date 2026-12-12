// Vitrine : montre chaque brique de l'interface avec un faux contexte (aucun jeu, aucune 3D). Sert de banc d'essai visuel.
import { createUI, PALETTE, createStars } from '../common/ui/index.js';

const store = { quality: 'auto', resolutionScale: 1, showFps: false, reducedMotion: false, keybinds: {}, fpsCap: 60 };
const bindings = { accelerate: ['z', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight'], nitro: [' '], interact: ['f'], camera: ['c'], pause: ['Escape', 'p'] };
let live = { ...bindings };
const ctx = {
  paused: false, game: { id: 'vitrine', bindings },
  settings: { get: (k) => store[k], set(k, v) { store[k] = v; }, all: () => store, reset() { Object.assign(store, { quality: 'auto', keybinds: {} }); } },
  input: { bindings: () => live, bind(m) { live = { ...m }; }, rebind(a, k) { live[a] = k; } },
  save: { export: () => '{"demo":true}', import() {}, clear() {}, flush() {} },
  perf: { setQuality() {} },
  resume() { ctx.paused = false; ctx.ui.pause.close(); }, pause() { ctx.paused = true; ctx.ui.pause.open(); },
  quitToMenu() { location.href = 'index.html'; },
};
const ui = createUI(ctx);
const draw = (rarity) => { const c = document.createElement('canvas'); c.width = 160; c.height = 120; const g = c.getContext('2d'); g.fillStyle = '#12120e'; g.fillRect(30, 60, 100, 36); g.fillStyle = rarity; g.fillRect(36, 52, 88, 36); g.fillStyle = '#fff'; g.fillRect(52, 40, 56, 16); return c; };

const SAMPLE = () => ({ score: 3969, cash: 12840, timer: 231, wanted: 4, health: 0.62, speed: 87, ammo: { mag: 12, total: 96 }, nitro: 0.7,
  slots: [{ icon: 'bolt', count: 3 }, { icon: 'fire', cooldown: 0.4 }], action: { icon: 'siren', onPress: () => ui.toast('Action !', { kind: 'good' }) },
  minimap: (g, w, h) => { g.fillStyle = '#4ca983'; g.fillRect(0, 0, w, h); g.fillStyle = '#7e6c5e'; g.fillRect(0, 40, w, 16); g.fillRect(44, 0, 14, h); g.fillStyle = '#fad24c'; g.fillRect(46, 44, 8, 8); },
  hint: 'Appuie sur F pour monter', biome: { name: 'Forêt', mode: 'À pied', tint: '#2f4f36' }, counters: { animals: 12, cars: 4, people: 31, police: 2 },
  help: [{ keys: ['Z', 'S'], label: 'Avancer, reculer' }, { keys: ['Q', 'D'], label: 'Tourner' }, { keys: ['Espace'], label: 'Nitro' }, { keys: ['F'], label: 'Descendre / monter' }, { keys: ['C'], label: 'Changer de caméra' }] });
function hud(layout, theme) { document.body.dataset.theme = theme; ui.hud.mount(layout); for (const [k, v] of Object.entries(SAMPLE())) ui.hud.set(k, v); }

const GARAGE = () => [
  { name: '4X4', rarity: 'epic', color: '#2e6b4f', stats: { engine: .3, armor: .8, health: .75 }, upgrade: { level: 2, max: 5, price: 1200 } },
  { name: 'Coupé', rarity: 'rare', color: '#fad24c', stats: { engine: .7, armor: .3, health: .4 }, upgrade: { level: 1, max: 5, price: 400 } },
  { name: 'Pick-up', rarity: 'common', color: '#e26858', stats: { engine: .4, armor: .4, health: .5 }, upgrade: { level: 0, max: 5, price: 150 } },
  { name: 'Dragster', rarity: 'legendary', color: '#e8a030', stats: { engine: 1, armor: .1, health: .2 }, upgrade: { level: 5, max: 5 } },
  { name: 'Mystère', rarity: 'epic', locked: true, stats: {}, price: 5000 },
];
function garage() {
  document.body.dataset.theme = 'arcade';
  const stage = draw('#2e6b4f');
  ui.garage.show({ items: GARAGE(), stage, cash: 800, onSelect: (it) => { const g = stage.getContext('2d'); g.clearRect(0, 0, 160, 120); g.drawImage(draw(it.color || '#555'), 0, 0); },
    onUpgrade: () => ui.toast('Amélioration achetée', { kind: 'good' }), onPlay: () => { ui.garage.close(); ui.toast('En route !'); }, onBack: () => ui.garage.close() });
}
function fiches() {
  ui.card.show({ items: [
    { name: 'Berline', rarity: 'common', stats: { engine: .4, armor: .3, health: .5 }, canvas: draw('#9aa5a0') },
    { name: 'Buggy', rarity: 'rare', stats: { engine: .6, armor: .4, health: .4 }, canvas: draw('#57b8f5') },
    { name: '4X4', rarity: 'epic', stats: { engine: .5, armor: .8, health: .7 }, canvas: draw('#7657c6') },
    { name: 'Dragster', rarity: 'legendary', stats: { engine: 1, armor: .2, health: .3 }, canvas: draw('#cbb166') },
  ], onSelect: (it) => ui.toast(it.name), onBack: () => ui.card.close() });
}
// Démo des étoiles de police : Goofy (0 à 5) et Arcade (0 à 6) montent une à une, puis clignotent (la police cherche).
function stars() {
  const g = createStars({ max: 5 }), a = createStars({ max: 6 });
  const row = (label, st) => { const r = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;gap:16px;margin:12px 0'; const t = document.createElement('b'); t.textContent = label; t.style.minWidth = '90px'; r.append(t, st.el); return r; };
  const body = document.createElement('div'); body.append(row('Goofy 0–5', g), row('Arcade 0–6', a));
  let n = 0; const t = setInterval(() => { n = (n + 1) % 8; g.set(Math.min(n, 5), n > 5); a.set(Math.min(n, 6), n > 5); }, 900);
  ui.modal({ title: 'Étoiles de police', body, actions: [{ label: 'Fermer', kind: 'primary', onPress: () => clearInterval(t) }] });
}
const ACTIONS = [
  ['HUD Arcade', () => hud('arcade', 'arcade')], ['HUD Libre', () => hud('libre', 'libre')], ['HUD Goofy', () => hud('goofy', 'goofy')], ['HUD minimal', () => hud('minimal', 'arcade')],
  ['Photo', () => ui.hud.photo()], ['Billets', () => { ui.hud.set('cash', 12840 + Math.floor(Math.random() * 900)); ui.banknote({ x: innerWidth * 0.5, y: innerHeight * 0.6 }, 250); }],
  ['Pause', () => ctx.pause()], ['Réglages', () => ui.settings.open(() => ui.pause.close())], ['Commandes', () => ui.controls.open()],
  ['Chargement', () => { ui.loading.show('Road World'); let p = 0; const t = setInterval(() => { ui.loading.progress(p += 0.06); if (p >= 1) { clearInterval(t); setTimeout(() => ui.loading.hide(), 400); } }, 120); }],
  ['Toast', () => { ui.toast('Mission terminée', { kind: 'good' }); ui.toast('Voiture endommagée', { kind: 'bad' }); }],
  ['Modale', () => ui.modal({ title: 'Acheter ?', body: 'Moteur renforcé pour 25 000 $.', actions: [{ label: 'Non', kind: 'secondary' }, { label: 'Acheter', kind: 'good' }] })],
  ['Fin de partie', () => ui.gameOver({ title: 'Voiture détruite', rows: [{ label: 'Score', value: 3969 }, { label: 'Argent gagné', value: '1 240 $' }], actions: [{ label: 'Rejouer' }, { label: 'Menu', kind: 'secondary' }] })],
  ['Garage', garage], ['Fiches', fiches], ['Étoiles', stars],
];
const bench = document.getElementById('bench');
for (const [label, fn] of ACTIONS) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; bench.appendChild(b); }
const q = new URLSearchParams(location.search).get('d');
if (q) bench.hidden = true;
if (q) { const a = ACTIONS.find(([l]) => l.toLowerCase().includes(q.toLowerCase())); if (a) a[1](); } else hud('arcade', 'arcade');
void PALETTE;
