// Progression de Goofy : argent et points cumulés, niveau (difficulté croissante), voiture améliorée par étapes (U),
// concession de voitures à débloquer (K), argent des sauts et de la route, biomes visités.
// Pas de zones à débloquer : tout le monde est ouvert, ce sont les voitures et les monstres qui montent en niveau.
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { listVehicles } from '../../../common/vehicles/index.js';
import { $, save, showHint } from '../player/30-state.js';
import { swapModel } from '../player/vehicle.js';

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
const cars = listVehicles();
export const priceOf = f => Math.round(RAR[f.rarity].base * (0.6 + (f.stats.engine + f.stats.protection + f.stats.life) / 10) / 50) * 50;
export const levelNeeded = f => RAR[f.rarity].lvl;
if (!Array.isArray(save.cars) || !save.cars.length) save.cars = ['compact'];
if (!save.car || !save.cars.includes(save.car)) save.car = save.cars[0];
let cur = Math.max(0, cars.findIndex(f => f.id === save.car));
const gar = $('garage'), list = $('gar-list');
function rows() {
  list.textContent = '';
  cars.forEach((f, i) => {
    const owned = save.cars.includes(f.id), here = save.car === f.id, locked = GS.level < levelNeeded(f);
    const li = document.createElement('li'); li.className = 'rw-row' + (i === cur ? ' cur' : '') + (locked && !owned ? ' lock' : '');
    const n = document.createElement('span'); n.textContent = f.name;
    const r = document.createElement('i'); r.textContent = RAR[f.rarity].nom;
    const p = document.createElement('b'); p.className = 'rw-val';
    p.textContent = here ? 'Choisie' : owned ? 'À toi' : locked ? 'Niveau ' + levelNeeded(f) : fmt(priceOf(f)) + ' $';
    li.append(n, r, p); li.onclick = () => { cur = i; act(); }; list.appendChild(li);
  });
  const sel = list.children[cur]; if (sel) sel.scrollIntoView({ block: 'nearest' });
  $('gar-lead').textContent = cars[cur].name + ' · moteur ' + cars[cur].stats.engine + ' · blindage ' + cars[cur].stats.protection + ' · vie ' + cars[cur].stats.life + '   —   Argent : ' + fmt(GS.money) + ' $ · Niveau ' + GS.level;
}
function act() {
  const f = cars[cur], owned = save.cars.includes(f.id);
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
  const f = cars.find(x => x.id === save.car), t = 'Niveau ' + GS.level + ' · ' + fmt(GS.points) + ' pts|' + GS.carStep + '|' + (f ? f.name : '') + '|' + GS.money;
  if (t === lastPg) return; lastPg = t;
  const next = GS.carStep >= STEP_MAX ? 'maximum' : fmt(stepCost(GS.carStep)) + ' $';
  $('pgr').innerHTML = '<div><b>Niveau ' + GS.level + '</b> · ' + fmt(GS.points) + ' pts</div><div><kbd>U</kbd> Améliorer ' + GS.carStep + '/' + STEP_MAX + ' · ' + next + '</div><div><kbd>K</kbd> Voitures · ' + (f ? f.name : '') + '</div>';
  GS.levelTxt = 'Niveau ' + GS.level + ' · ' + fmt(GS.points) + ' pts';
}
paintProgress();

// ---------- argent de la route et des sauts, biomes visités ----------
let payAt = 0, jump = null, spawnT = 0;
GS.tickProgress = dt => {
  if (!GS.started || GS.gameOver) return;
  // la route paye : plus on roule, plus on gagne (un peu d'argent tous les 600 m)
  if (!GS.onFoot && GS.traveled - payAt >= 600) { payAt = GS.traveled; GS.addMoney(Math.round((8 + 4 * GS.level)), 'Route'); }
  // les sauts payent : la longueur compte
  const P = GS.P, air = !GS.onFoot && !GS.flying && !GS.dashing && P.alt > 1.2;
  if (air) { if (!jump) jump = { x: P.x, z: P.z, top: 0 }; jump.top = Math.max(jump.top, P.alt); }
  else if (jump && P.alt < 0.5) {
    const len = Math.hypot(P.x - jump.x, P.z - jump.z);
    if (len >= 12) {
      const pay = Math.round(len * (1 + 0.1 * GS.level) + jump.top * 2);
      GS.addMoney(pay, 'Saut ' + Math.round(len) + ' m');
      if (len > (save.bestJump || 0)) { save.bestJump = Math.round(len); host.ctx.ui.toast('Record de saut : ' + save.bestJump + ' m', { kind: 'good', duration: 2000 }); GS.saveSoon(); }
    }
    jump = null;
  } else if (jump && (GS.flying || GS.dashing)) jump = null;
  // biomes visités
  const b = GS.curBiome;
  if (b >= 0 && b < 10) { save.biomes = save.biomes || []; if (!save.biomes.includes(b)) { save.biomes.push(b); GS.saveSoon(); } }
  // la difficulté monte : des monstres arrivent tout seuls, de plus en plus souvent
  spawnT += dt;
  const every = Math.max(25, 95 - 8 * GS.level);
  if (GS.level >= 2 && spawnT > every) { spawnT = 0; GS.spawnWild(); }
  paintProgress();
};
GS.shopDirty = true;
