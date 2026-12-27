// Vitrine : montre chaque brique de l'interface avec un faux contexte (aucun jeu, aucune 3D). Sert de banc d'essai visuel.
import { createUI, PALETTE, createStars, buildVehicleSheet } from '../common/ui/index.js';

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
  { name: 'Bolide', rarity: 'mythic', color: '#d6537a', stats: { engine: .9, armor: .4, health: .4 }, upgrade: { level: 1, max: 5, price: 2000 } },
  { name: 'Mystère', rarity: 'epic', locked: true, stats: {}, price: 5000 },
];
function garage() {
  document.body.dataset.theme = 'arcade';
  const stage = draw('#2e6b4f');
  ui.garage.show({ items: GARAGE(), stage, cash: 800, sortByRarity: true, onSelect: (it) => { const g = stage.getContext('2d'); g.clearRect(0, 0, 160, 120); g.drawImage(draw(it.color || '#555'), 0, 0); },
    onUpgrade: () => ui.toast('Amélioration achetée', { kind: 'good' }), onPlay: () => { ui.garage.close(); ui.toast('En route !'); }, onBack: () => ui.garage.close() });
}
function fiches() {
  ui.card.show({ items: [
    { name: 'Berline', rarity: 'common', stats: { engine: .4, armor: .3, health: .5 }, canvas: draw('#9aa5a0') },
    { name: 'Buggy', rarity: 'rare', stats: { engine: .6, armor: .4, health: .4 }, canvas: draw('#57b8f5') },
    { name: '4X4', rarity: 'epic', stats: { engine: .5, armor: .8, health: .7 }, canvas: draw('#7657c6') },
    { name: 'Bolide', rarity: 'mythic', stats: { engine: .9, armor: .4, health: .4 }, canvas: draw('#d6537a') },
    { name: 'Dragster', rarity: 'legendary', stats: { engine: 1, armor: .2, health: .3 }, canvas: draw('#cbb166') },
  ], sortByRarity: true, onSelect: (it) => ui.toast(it.name), onBack: () => ui.card.close() });
}
// Démo de la boutique « garage » : véhicules, améliorations, équipements ; au survol, les valeurs montrent « avant → après ».
// la fiche commune avec des données « façon Arcade » : 3 statistiques de 0 à 1 et une image
function vehicleSheet() {
  const art = document.createElement('canvas'); art.width = 160; art.height = 80;
  const c = art.getContext('2d'); c.fillStyle = '#d6537a'; c.fillRect(20, 30, 120, 30); c.fillRect(45, 12, 60, 20); c.fillStyle = '#12120e'; c.fillRect(35, 55, 25, 20); c.fillRect(100, 55, 25, 20);
  const body = buildVehicleSheet({
    vehicle: { id: 'bolide', name: 'Bolide', rarity: 'mythic', level: 1, maxLevel: 5, price: 2000, owned: false, stats: { engine: .9, armor: .4, health: .4 }, canvas: art },
    current: { id: 'citadine', name: 'Citadine', stats: { engine: .5, armor: .5, health: .5 } },
    cash: 2500, stats: [['engine', 'Moteur'], ['armor', 'Blindage'], ['health', 'Vie']], scale: 100,
    onBuy: (v) => ui.toast(v.name + ' acheté'),
  });
  ui.modal({ title: 'Fiche voiture', body, actions: [{ label: 'Fermer', kind: 'secondary' }] });
}

function garageShop() {
  const g = {
    cash: 1500, vehicleId: 'citadine',
    vehicles: [
      { id: 'citadine', name: 'Citadine', rarity: 'common', owned: true, level: 2, maxLevel: 5, upgradePrice: 400, stats: { speed: 40, power: 35, life: 50, nitro: 20 }, statsNext: { speed: 46, power: 41, life: 56, nitro: 26 } },
      { id: 'pickup', name: 'Pick-up', rarity: 'rare', price: 800, level: 1, maxLevel: 5, upgradePrice: 600, stats: { speed: 45, power: 55, life: 70, nitro: 15 }, statsNext: { speed: 51, power: 61, life: 76, nitro: 21 } },
      { id: 'bolide', name: 'Bolide', rarity: 'mythic', price: 2500, level: 1, maxLevel: 5, upgradePrice: 900, stats: { speed: 85, power: 70, life: 30, nitro: 60 }, statsNext: { speed: 91, power: 76, life: 36, nitro: 66 } },
      { id: 'hypercar', name: 'Hypercar', rarity: 'legendary', price: 6000, level: 1, maxLevel: 5, upgradePrice: 1500, stats: { speed: 95, power: 85, life: 35, nitro: 75 }, statsNext: { speed: 99, power: 89, life: 41, nitro: 81 } },
      { id: '4x4', name: '4x4', rarity: 'epic', price: 1600, level: 1, maxLevel: 5, upgradePrice: 700, stats: { speed: 55, power: 65, life: 80, nitro: 25 }, statsNext: { speed: 61, power: 71, life: 86, nitro: 31 } },
    ],
    equipment: [
      { id: 'blindage', name: 'Blindage', icon: 'shield', price: 600, effect: { life: 20, speed: -4 } },
      { id: 'moteur', name: 'Moteur renforcé', icon: 'engine', price: 900, effect: { power: 15, speed: 8 } },
      { id: 'nitro', name: 'Réservoir de nitro', icon: 'bolt', price: 500, effect: { nitro: 25 } },
      { id: 'pneus', name: 'Pneus sport', icon: 'car', price: 350, effect: { speed: 6 } },
    ],
    refresh() { return g; },
    onBuyVehicle(v) { if (g.cash < v.price) return false; g.cash -= v.price; v.owned = true; return true; },
    onSelectVehicle(v) { g.vehicleId = v.id; return true; },
    onUpgrade(v) { if (g.cash < v.upgradePrice) return false; g.cash -= v.upgradePrice; v.level += 1; v.stats = v.statsNext; v.statsNext = Object.fromEntries(Object.entries(v.stats).map(([k, x]) => [k, x + 6])); return true; },
    onBuyEquip(e) { if (g.cash < e.price) return false; g.cash -= e.price; e.owned = true; return true; },
    onEquip(e, on) { e.equipped = on; return true; },
  };
  ui.shop.show({ title: 'Garage', garage: g });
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
  ['Garage', garage], ['Fiches', fiches], ['Étoiles', stars], ['Boutique garage', garageShop], ['Fiche voiture', vehicleSheet],
];
const bench = document.getElementById('bench');
for (const [label, fn] of ACTIONS) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; bench.appendChild(b); }
const q = new URLSearchParams(location.search).get('d');
if (q) bench.hidden = true;
if (q) { const a = ACTIONS.find(([l]) => l.toLowerCase().includes(q.toLowerCase())); if (a) a[1](); } else hud('arcade', 'arcade');
void PALETTE;
