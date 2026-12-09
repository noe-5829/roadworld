// Groupe de modules (progress.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { listVehicles } from '../../../common/vehicles/index.js';
import { $, OWN, refreshOwn, save, showHint, swapModel } from '../player/player-1.js';

// ======== economy/progress.js ========
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// ---------- niveaux et difficulté ----------
export const LEVEL_AT = [0, 400, 1200, 3000, 7000, 15000, 32000, 70000, 150000, 320000];   // points cumulés pour atteindre le niveau 1, 2, 3…
export const levelOf = p => { let l = 1; for (let i = 1; i < LEVEL_AT.length; i++) if (p >= LEVEL_AT[i]) l = i + 1; return l; };
GS.levelOf = levelOf;
GS.points = save.points || 0;
function setDifficulty() {
  GS.level = levelOf(GS.points);
  GS.diff = 1 + 0.22 * (GS.level - 1);                // points de vie des monstres
  GS.speedK = 1 + 0.05 * (GS.level - 1);              // vitesse des monstres
  GS.heatK = 1 + 0.12 * (GS.level - 1);               // les « étoiles » montent plus vite
  GS.rewardK = 1 + 0.12 * (GS.level - 1);             // et les monstres rapportent plus
}
setDifficulty();
GS.addPoints = n => {                                  // les points ne se dépensent jamais : ce sont tous les gains de la partie
  GS.points += n; save.points = GS.points;
  const l = levelOf(GS.points);
  if (l > GS.level) { setDifficulty(); host.ctx.ui.toast('Niveau ' + l + ' ! Les monstres montent aussi.', { kind: 'good', duration: 2600 }); showHint('NIVEAU ' + l, 2600); paintProgress(); }
};

// ---------- voiture améliorée par étapes (touche U) ----------
export const STEP_MAX = 8;
export const EVO_HOURS = 5;                           // heures de jeu pour la voiture jaune (avec 8 améliorations)
export const stepCost = n => Math.round(300 * Math.pow(2, n));          // 300, 600, 1 200 … 38 400
GS.carStep = Math.min(STEP_MAX, save.step || 0);
GS.carHp = GS.maxCarHp();
GS.buyUpgrade = () => {
  if (!GS.started || GS.gameOver) return;
  if (GS.carStep >= STEP_MAX) { host.ctx.ui.toast('Voiture au maximum !', { kind: 'good', duration: 1400 }); return; }
  const c = stepCost(GS.carStep);
  if (GS.money < c) { host.ctx.ui.toast('Il faut ' + fmt(c) + ' $', { kind: 'bad', duration: 1400 }); return; }
  GS.money -= c; GS.setMoney();
  GS.carStep++; save.step = GS.carStep;
  GS.carHp = Math.min(GS.maxCarHp(), GS.carHp + 15);
  host.ctx.ui.toast('Voiture : étape ' + GS.carStep + ' / ' + STEP_MAX + ' (plus rapide, plus solide)', { kind: 'good', duration: 2200 });
  GS.saveSoon(); paintProgress();
};

// ---------- concession : toutes les voitures du catalogue ----------
const RAR = { common: { base: 600, lvl: 1, nom: 'Commune' }, rare: { base: 5000, lvl: 3, nom: 'Rare' }, epic: { base: 25000, lvl: 5, nom: 'Épique' }, legendary: { base: 100000, lvl: 7, nom: 'Légendaire' } };
const cars = [{ id: 'evo', name: 'Ma voiture', rarity: 'common', stats: { engine: 2, protection: 2, life: 3 } }].concat(listVehicles());
export const priceOf = f => Math.round(RAR[f.rarity].base * (0.6 + (f.stats.engine + f.stats.protection + f.stats.life) / 10) / 50) * 50;
export const levelNeeded = f => RAR[f.rarity].lvl;
if (!Array.isArray(save.cars)) save.cars = [];                       // « ma voiture » (evo) est toujours à toi ; les autres s'achètent
if (!save.car || (save.car !== 'evo' && !save.cars.includes(save.car))) save.car = 'evo';
let cur = Math.max(0, cars.findIndex(f => f.id === save.car));
const gar = $('garage'), list = $('gar-list');
function rows() {
  list.textContent = '';
  cars.forEach((f, i) => {
    const owned = f.id === 'evo' || save.cars.includes(f.id), here = save.car === f.id, locked = GS.level < levelNeeded(f);
    const li = document.createElement('li'); li.className = 'rw-row' + (i === cur ? ' cur' : '') + (locked && !owned ? ' lock' : '');
    const n = document.createElement('span'); n.textContent = f.id === 'evo' ? 'Ma voiture · ' + OWN[GS.evo].nom : f.name;
    const r = document.createElement('i'); r.textContent = RAR[f.rarity].nom;
    const p = document.createElement('b'); p.className = 'rw-val';
    p.textContent = here ? 'Choisie' : owned ? 'À toi' : locked ? 'Niveau ' + levelNeeded(f) : fmt(priceOf(f)) + ' $';
    li.append(n, r, p); li.onclick = () => { cur = i; act(); }; list.appendChild(li);
  });
  const sel = list.children[cur]; if (sel) sel.scrollIntoView({ block: 'nearest' });
  $('gar-lead').textContent = cars[cur].name + ' · moteur ' + cars[cur].stats.engine + ' · blindage ' + cars[cur].stats.protection + ' · vie ' + cars[cur].stats.life + '   —   Argent : ' + fmt(GS.money) + ' $ · Niveau ' + GS.level;
}
function act() {
  const f = cars[cur], owned = f.id === 'evo' || save.cars.includes(f.id);
  if (!owned) {
    if (GS.level < levelNeeded(f)) { host.ctx.ui.toast('Niveau ' + levelNeeded(f) + ' requis', { kind: 'bad', duration: 1400 }); rows(); return; }
    const c = priceOf(f);
    if (GS.money < c) { host.ctx.ui.toast('Il faut ' + fmt(c) + ' $', { kind: 'bad', duration: 1400 }); rows(); return; }
    GS.money -= c; GS.setMoney(); save.cars.push(f.id);
    host.ctx.ui.toast(f.name + ' débloquée !', { kind: 'good', duration: 1800 });
  }
  save.car = f.id; swapModel(f.id); GS.saveSoon(); rows(); paintProgress();
}
function openGarage() { if (!GS.started || GS.gameOver || GS.onFoot || GS.modalOpen) return; gar.hidden = false; GS.modalOpen = true; rows(); }
function closeGarage() { gar.hidden = true; GS.modalOpen = false; }
GS.toggleGarage = () => (gar.hidden ? openGarage() : closeGarage());
$('gar-close').onclick = closeGarage;
addEventListener('keydown', e => {                      // en capture : le garage prend les touches tant qu'il est ouvert
  if (gar.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = (e.key || '').toLowerCase();
  const up = k === 'arrowup' || k === 'z', down = k === 'arrowdown' || k === 's';
  if (k === 'k' || k === 'escape') { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) closeGarage(); }
  else if (up || down) { e.stopImmediatePropagation(); e.preventDefault(); cur = (cur + (down ? 1 : -1) + cars.length) % cars.length; rows(); }
  else if (k === 'enter' || k === ' ') { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) act(); }
}, true);

// ---------- panneau « progression » sous la boutique ----------
let lastPg = '';
function paintProgress() {
  const hrs = Math.min(EVO_HOURS, (save.playT || 0) / 3600), hKey = Math.floor(hrs * 10);
  const f0 = cars.find(x => x.id === save.car), f = f0 && f0.id === 'evo' ? { name: 'Ma voiture (' + OWN[GS.evo].nom + ')' } : f0, t = 'Niveau ' + GS.level + ' · ' + fmt(GS.points) + ' pts|' + GS.carStep + '|' + (f ? f.name : '') + '|' + GS.money + '|' + hKey;
  if (t === lastPg) return; lastPg = t;
  const next = GS.carStep >= STEP_MAX ? 'maximum' : fmt(stepCost(GS.carStep)) + ' $';
  $('pgr').innerHTML = '<div><b>Niveau ' + GS.level + '</b> · ' + fmt(GS.points) + ' pts</div><div><kbd>U</kbd> Améliorer ' + GS.carStep + '/' + STEP_MAX + ' · ' + next + '</div><div><kbd>K</kbd> Voitures · ' + (f ? f.name : '') + '</div>' + (GS.evo < 2 ? '<div>Voiture jaune : ' + GS.carStep + '/' + STEP_MAX + ' · ' + hrs.toFixed(1) + ' / ' + EVO_HOURS + ' h</div>' : '');
  GS.levelTxt = 'Niveau ' + GS.level + ' · ' + fmt(GS.points) + ' pts';
}
paintProgress();

// ---------- argent des cascades (common/stunts : sauts, figures, route), évolution de la voiture, biomes visités ----------
let spawnT = 0, saveT = 0;
GS.stuntMoney = (amount, source) => GS.addMoney(Math.round(amount), source === 'jump' ? 'Saut' : source === 'trick' ? 'Figure' : 'Route');
GS.stuntLand = e => {
  const len = Math.round(e.distance || 0);
  if (e.counted && len > (save.bestJump || 0)) { save.bestJump = len; host.ctx.ui.toast('Record de saut : ' + len + ' m', { kind: 'good', duration: 2000 }); GS.saveSoon(); }
};
// Ma voiture évolue : verte moche → rouge (3 améliorations) → jaune (8 améliorations ET 5 heures de jeu)
function checkEvolution() {
  const want = GS.carStep >= STEP_MAX && (save.playT || 0) >= EVO_HOURS * 3600 ? 2 : GS.carStep >= 3 ? 1 : 0;
  if (want <= GS.evo) return;
  GS.evo = want; save.evo = want; GS.saveSoon();
  host.ctx.ui.toast('Ta voiture évolue : ' + OWN[want].nom + ' !', { kind: 'good', duration: 3200 }); showHint('ÉVOLUTION · ' + OWN[want].nom, 3000);
  refreshOwn();
}
GS.checkEvolution = checkEvolution;
GS.tickProgress = dt => {
  if (!GS.started || GS.gameOver) return;
  save.playT = (save.playT || 0) + dt;                   // secondes de jeu : la voiture jaune se mérite
  saveT += dt; if (saveT > 30) { saveT = 0; GS.saveSoon(); }
  checkEvolution();
  const b = GS.curBiome;
  if (b >= 0 && b < 10) { save.biomes = save.biomes || []; if (!save.biomes.includes(b)) { save.biomes.push(b); GS.saveSoon(); } }
  if (GS.tickWildlife) GS.tickWildlife(dt);
  // la difficulté monte : de petits monstres arrivent tout seuls, de plus en plus souvent (jamais de boss : seulement sur déclencheur du joueur)
  spawnT += dt;
  const every = Math.max(25, 95 - 8 * GS.level);
  if (GS.level >= 2 && spawnT > every) { spawnT = 0; GS.spawnWild(); }
  paintProgress();
};
GS.shopDirty = true;
