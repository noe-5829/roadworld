// Groupe de modules (progress.js) : moins de requêtes au chargement. Voir AGENT.md.
import { WATER, surfaceAt } from '../world/world-1.js';
import { GS, host } from '../engine/shared.js';
import { GOOFY } from '../config.js';
import { PRESETS, listVehicles, vehicleInfo } from '../../../common/vehicles/index.js';
import { SHOP } from './economy-2.js';
import { addTime, createPlayClock, emptyGains, summary } from './gains.js';
import { createStuckHint, nextTip } from './tips.js';
import { missionLand, updateMissions } from './missions-game.js';
import { updateBilan } from './bilan-game.js';
import { WEAPONS, buyWeapon, giveWeapon, ownsWeapon, toggleWeapon, updateWeapons } from '../player/weapons.js';
import { $, OWN, refreshOwn, save, showHint, swapModel, paintCar, stunt } from '../player/player-1.js';

// ======== economy/progress.js ========
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// ---------- niveaux et difficulté ----------
import { LEVEL_AT, STEP_MAX, TIER_LEVEL, TIER_PRICE, rewardK, stepCost, tierIdOf, vehiclePrice } from './prices.js';
export { LEVEL_AT, STEP_MAX, stepCost };
export const levelOf = p => { let l = 1; for (let i = 1; i < LEVEL_AT.length; i++) if (p >= LEVEL_AT[i]) l = i + 1; return l; };
GS.levelOf = levelOf;
GS.points = save.points || 0;
function setDifficulty() {
  GS.level = levelOf(GS.points);
  GS.diff = 1 + 0.22 * (GS.level - 1);                // points de vie des monstres
  GS.speedK = 1 + 0.05 * (GS.level - 1);              // vitesse des monstres
  GS.heatK = 1 + 0.12 * (GS.level - 1);               // les « étoiles » montent plus vite
  GS.rewardK = rewardK(GS.level);             // et les monstres rapportent plus
}
setDifficulty();
GS.addPoints = n => {                                  // les points ne se dépensent jamais : ce sont tous les gains de la partie
  GS.points += n; save.points = GS.points;
  const l = levelOf(GS.points);
  if (l > GS.level) { setDifficulty(); host.ctx.ui.toast('Niveau ' + l + ' ! Les monstres montent aussi.', { kind: 'good', duration: 2600 }); showHint('NIVEAU ' + l, 2600); paintProgress(); }
};

// ---------- voiture améliorée par étapes (touche U) ----------
export const EVO_HOURS = 5;                           // heures de jeu pour la voiture jaune (avec 8 améliorations)
if (!save.carLv || typeof save.carLv !== 'object') save.carLv = {};
if (save.step && !save.carLv.evo) save.carLv.evo = save.step;                // anciennes sauvegardes : l'échelle d'amélioration était unique
export const lvOf = id => Math.min(STEP_MAX, save.carLv[id] || 0);
GS.carStep = lvOf(save.car || 'evo');
GS.carHp = GS.maxCarHp();
GS.buyUpgrade = () => {
  if (!GS.started || GS.gameOver) return;
  if (GS.carStep >= STEP_MAX) { host.ctx.ui.toast('Voiture au maximum !', { kind: 'good', duration: 1400 }); return; }
  const c = stepCost(GS.carStep);
  if (GS.money < c) { host.ctx.ui.toast('Il faut ' + fmt(c) + ' $', { kind: 'bad', duration: 1400 }); return; }
  GS.money -= c; GS.setMoney();
  GS.carStep++; save.carLv[save.car || 'evo'] = GS.carStep;
  GS.carHp = Math.min(GS.maxCarHp(), GS.carHp + 15);
  host.ctx.ui.toast('Voiture : étape ' + GS.carStep + ' / ' + STEP_MAX + ' (plus rapide, plus solide)', { kind: 'good', duration: 2200 });
  GS.saveSoon(); paintProgress();
};

// ---------- concession : toutes les voitures du catalogue ----------
export const TIERS = [
  { id: 'common', nom: 'Commune', color: '#c9ced6' }, { id: 'rare', nom: 'Rare', color: '#4aa3ff' }, { id: 'epic', nom: 'Épique', color: '#b060ff' },
  { id: 'mythic', nom: 'Mythique', color: '#ff4d6d' }, { id: 'legendary', nom: 'Légendaire', color: '#ffb02e' },
].map(T => ({ ...T, base: TIER_PRICE[T.id], lvl: TIER_LEVEL[T.id] }));
export const tierOf = f => TIERS.find(T => T.id === tierIdOf(f));
const cars = [{ id: 'evo', name: 'Ma voiture', rarity: 'common', stats: { engine: 2, protection: 2, life: 3 } }].concat(listVehicles());
// liste triée comme on progresse : ma voiture d'abord, puis par rareté et par prix
cars.sort((a, b) => (b.id === 'evo') - (a.id === 'evo') || TIERS.indexOf(tierOf(a)) - TIERS.indexOf(tierOf(b)) || vehiclePrice(a) - vehiclePrice(b));
export const priceOf = vehiclePrice;
export const levelNeeded = f => tierOf(f).lvl;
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
    const r = document.createElement('i'); r.textContent = tierOf(f).nom; r.style.opacity = '1'; if (i !== cur) r.style.color = tierOf(f).color;      // ligne choisie : couleur du texte de la ligne, sinon illisible
    const p = document.createElement('b'); p.className = 'rw-val';
    p.textContent = here ? 'Choisie' : owned ? 'À toi' : (locked ? 'Niv. ' + levelNeeded(f) + ' · ' : '') + fmt(priceOf(f)) + ' $';
    p.style.whiteSpace = 'nowrap'; if (!owned && !locked && GS.money < priceOf(f) && i !== cur) p.style.color = 'var(--rw-paper, #f4f2e9)';      // en vert seulement ce qu'on peut payer
    li.append(n, r, p); li.onclick = () => { cur = i; act(); }; list.appendChild(li);
  });
  const sel = list.children[cur]; if (sel) sel.scrollIntoView({ block: 'nearest' });
  $('gar-lead').textContent = garLead(cars[cur]);
  $('gar-lead').style.whiteSpace = 'pre-line';
}
// en-tête : argent et niveau, puis la voiture sous le curseur avec les mêmes chiffres (0–100) que la Boutique, et ce qu'il manque pour l'avoir
function garLead(f) {
  const owned = f.id === 'evo' || save.cars.includes(f.id), lv = lvOf(f.id), s = norm(raw(f, lv, curEq()));
  const manque = [];
  if (!owned && GS.level < levelNeeded(f)) manque.push('niveau ' + levelNeeded(f));
  if (!owned && GS.money < priceOf(f)) manque.push(fmt(priceOf(f) - GS.money) + ' $');
  const etat = !owned ? (manque.length ? 'Il te faut encore : ' + manque.join(' et ') : 'Entrée pour acheter')
    : 'Amélioration ' + lv + ' / ' + STEP_MAX + (lv < STEP_MAX && save.car === f.id ? ' · U : ' + fmt(stepCost(lv)) + ' $' : '');
  return 'Argent : ' + fmt(GS.money) + ' $ · Niveau ' + GS.level + '\n' + (f.id === 'evo' ? OWN[GS.evo].nom : f.name) + ' : vitesse ' + s.speed + ' · puissance ' + s.power + ' · vie ' + s.life + ' · nitro ' + s.nitro + '\n' + etat;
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
  save.car = f.id; swapModel(f.id); GS.carStep = lvOf(f.id); GS.carHp = Math.min(GS.carHp, GS.maxCarHp()); GS.saveSoon(); rows(); paintProgress();
}
function openGarage() { if (GS.started && !GS.gameOver && GS.onFoot) { showHint('Remonte dans la voiture pour en changer (F)', 2200); return; } if (!GS.started || GS.gameOver || GS.modalOpen) return; gar.hidden = false; GS.modalOpen = true; rows(); }
function closeGarage() { gar.hidden = true; GS.modalOpen = false; }
GS.toggleGarage = () => (gar.hidden ? openGarage() : closeGarage());
$('gar-close').onclick = closeGarage;
addEventListener('goofy:mort', () => { if (!gar.hidden) closeGarage(); });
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
// Série de cascades : chaque saut compté et réussi ajoute 1 à la série (atterrissage parfait : 2) ; l'argent des cascades suivantes est multiplié par
// 1 + 0,25 × série (plafond : série 8 = ×3). Un saut raté, ou 25 s sans saut compté, remet la série à zéro. Le multiplicateur passe par
// tracker.setMultiplier ; il joue sur l'argent versé après l'atterrissage qui l'a gagné (la série d'avant paie le saut en cours).
const STREAK_STEP = 0.25, STREAK_MAX = 8, STREAK_IDLE = 25;
let streak = 0, streakIdle = 0;
const streakMult = () => 1 + STREAK_STEP * Math.min(streak, STREAK_MAX);
const applyStreak = () => { if (stunt.tracker) stunt.tracker.setMultiplier(streakMult()); };
GS.streak = () => streak;
GS.applyStreak = applyStreak;                                 // rappelé quand on change de voiture (nouveau tracker)
GS.stuntLand = e => {
  const len = Math.round(e.distance || 0), st = save.stunts = save.stunts || { jumps: 0, bails: 0, bestTrick: 0, bestAir: 0, bestHeight: 0, bestStreak: 0 };
  if (e.counted && len > (save.bestJump || 0)) { save.bestJump = len; host.ctx.ui.toast('Record de saut : ' + len + ' m', { kind: 'good', duration: 2000 }); GS.saveSoon(); }
  if (!e.counted) return;
  missionLand(e);
  st.jumps++; streakIdle = 0;
  if (e.bail) {
    st.bails++; if (streak >= 2) showHint('RATÉ · série perdue', 1600);
    streak = 0;
  } else {
    streak = Math.min(STREAK_MAX, streak + (e.perfect ? 2 : 1));
    if (streak > st.bestStreak) st.bestStreak = streak;
    if (streak >= 2) showHint('SÉRIE ×' + streakMult().toFixed(2).replace(/\.?0+$/, ''), 1600);
    const tp = Math.round(e.trickPoints || 0);
    if (tp >= 300 && tp > st.bestTrick) { st.bestTrick = tp; host.ctx.ui.toast('Record de figures : ' + tp + ' points', { kind: 'good', duration: 2000 }); }
  }
  if (e.airTime > st.bestAir) st.bestAir = Math.round(e.airTime * 10) / 10;
  if (e.height > st.bestHeight) st.bestHeight = Math.round(e.height);
  applyStreak(); GS.saveSoon();
};
// ---------- mesure des gains réels : seul le temps vraiment joué compte (on a bougé ou touché une commande depuis moins de 30 s), sans triche ----------
GS.cheating = () => { const c = GS.cheat; return !!(save.cheated || c.god || c.vmax || c.nitro || c.nopolice || c.fly); };
let idleT = 0, lastX = 0, lastZ = 0;
const playClock = createPlayClock();
function tickGains(dt) {
  const ia = host.ctx.input, P = GS.P, real = playClock(performance.now() / 1000, dt);      // secondes à la montre
  const acting = Math.hypot(P.x - lastX, P.z - lastZ) > 2 * dt || ['accelerate', 'brake', 'left', 'right', 'fire'].some(a => ia.down(a));
  lastX = P.x; lastZ = P.z; idleT = acting ? 0 : idleT + real;
  if (ia.pressed('stats')) host.ctx.ui.toast(GS.cheating() ? 'Mesure des gains arrêtée : une triche est ou a été active.' : summary(save.gains || emptyGains()), { kind: 'good', duration: 6000 });
  if (GS.started && !GS.gameOver && idleT < 30 && !GS.cheating()) addTime(save.gains || (save.gains = emptyGains()), real, GS.level);
}

// ---------- conseils au nouveau joueur (economy/tips.js) : un à la fois, au moins 12 s entre deux, jamais pendant un menu ----------
let tipT = 0, tipWait = 0;
function tickTips(dt) {
  if (!GS.started || GS.gameOver || GS.modalOpen) return;
  tipT += dt; if ((tipWait -= dt) > 0) return;
  tipWait = 1;
  if ([...document.querySelectorAll('.rw-toast, .h-hint')].some(x => x.getClientRects().length && x.textContent.trim())) return;      // une seule aide à la fois
  const seen = save.tips || (save.tips = {}), buyable = cars.filter(f => f.id !== 'evo'), mg = WEAPONS[0];
  const tip = nextTip({ t: tipT, money: GS.money, level: GS.level, step: GS.carStep || 0, upgradeCost: stepCost(GS.carStep || 0),
    owned: save.cars.length, carPrice: Math.min(...buyable.map(priceOf)), weapons: ((save.weapons || {}).owned || []).length, weaponPrice: mg.price, weaponLevel: mg.level }, seen);
  if (!tip) return;
  seen[tip.id] = true; tipWait = 12; GS.saveSoon();
  host.ctx.ui.toast(tip.text({ upgradeCost: stepCost(GS.carStep || 0) }), { kind: 'good', duration: 5000 });
}

// état lu par l'écran « Progression » (B) : les mêmes voitures et prix que la liste K
const bilanState = () => ({ money: GS.money, level: GS.level, step: lvOf(save.car), stepCost: stepCost(lvOf(save.car)), stepMax: STEP_MAX, tiers: TIERS,
  cars: cars.filter(f => f.id !== 'evo').map(f => ({ name: f.name, tier: tierOf(f).id, price: priceOf(f), level: levelNeeded(f), owned: save.cars.includes(f.id) })),
  weapons: WEAPONS.map(w => ({ name: w.name, price: w.price, level: w.level, owned: ownsWeapon(w.id) })) });
// prison : police/arrest.js signale la caution due (GS.jailNote(montant), puis GS.jailNote(0) à la sortie) ; si la page est rechargée
// pendant la peine, la caution est retenue au lancement suivant au lieu d'être offerte
GS.jailNote = due => { save.jailDue = due > 0 ? Math.round(due) : 0; GS.saveSoon(); };
let jailChecked = false;
function checkJail() {
  if (jailChecked || !GS.started) return; jailChecked = true;
  const due = Math.min(GS.money, save.jailDue || 0); save.jailDue = 0;
  if (due > 0) { GS.money -= due; GS.setMoney(); host.ctx.ui.toast('Tu étais en cellule : caution de ' + fmt(due) + ' $ retenue', { kind: 'bad', duration: 4000 }); }
}
// rappel de la touche C quand on est dans l'eau ou coincé contre quelque chose
const stuckHint = createStuckHint();
let sx = 0, sz = 0;
function tickStuck(dt) {
  if (!GS.started || GS.gameOver || GS.modalOpen || !(dt > 0)) return;
  const P = GS.P, speed = Math.hypot(P.x - sx, P.z - sz) / dt; sx = P.x; sz = P.z;
  const msg = stuckHint({ free: !GS.onFoot && !GS.flying && !GS.dashing && (P.alt || 0) < 1.5, water: surfaceAt(P.x, P.z) < WATER - 0.5, pushing: GS.isFwd(), speed }, dt);
  if (msg) showHint(msg, 3500);
}

// Ma voiture évolue : verte moche → rouge (3 améliorations) → jaune (8 améliorations ET 5 heures de jeu)
function checkEvolution() {
  const want = lvOf('evo') >= STEP_MAX && (save.playT || 0) >= EVO_HOURS * 3600 ? 2 : lvOf('evo') >= 3 ? 1 : 0;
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
  updateWeapons(dt);
  tickGains(dt);
  tickTips(dt);
  checkJail();
  tickStuck(dt);
  updateMissions(dt);
  updateBilan(bilanState);
  if (streak > 0 && (streakIdle += dt) > STREAK_IDLE) { streak = 0; streakIdle = 0; applyStreak(); }       // plus de saut depuis un moment : la série retombe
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

// ---------- données du garage (docs/requests/12) : valeurs 0–100 tirées de la physique réelle (préréglage goofy × fiche du modèle) ----------
const EQUIP = [                                                // équipements de la boutique (SHOP) : les effets sont ceux du jeu (player-1 / player-3 / cannon)
  { id: 'armor', shop: 'Blindage', icon: 'shield', effect: { life: 50 } },
  { id: 'engine', shop: 'Moteur renforcé', icon: 'engine', effect: { speed: 1.12, power: 1.25 } },
  { id: 'cannon', shop: 'Canon automatique', icon: 'fire', effect: { power: 1 } },
  { id: 'lev', shop: 'Bolide X', icon: 'car', effect: { speed: 1.2, life: 400 } },
];
const hasEq = id => id === 'armor' ? GS.armorOn : id === 'engine' ? GS.engineOn : id === 'cannon' ? GS.cannonOn : GS.levOn;
const specOf = f => vehicleInfo(f.id === 'evo' ? OWN[GS.evo].model : f.id);        // { stats, handling? } : `handling` sera exposé par common/vehicles (demande à l'agent 8) ; sans lui, facteurs neutres
function raw(f, lv, eq) {                                       // mêmes formules que player-1.js (kSpeed, kAccel) et player-3.js (maxCarHp)
  const s = specOf(f), h = s.handling || {}, eng = s.stats.engine || 3, P = { ...PRESETS.goofy, kSpeed: (h.speed ?? 1) * (0.94 + 0.03 * eng), kAccel: (h.accel ?? 1) * (0.9 + 0.05 * eng) };      // = resolvePreset de common/vehicles
  const kS = P.kSpeed * (eq.lev ? 1.2 : 1) * (eq.engine ? 1.12 : 1) * (1 + 0.035 * lv), kA = P.kAccel * (eq.engine ? 1.25 : 1) * (1 + 0.06 * lv);
  return { speed: P.maxRoad * kS * 3.6, power: P.accel * kA * (eq.cannon || eq.lev ? 1.15 : 1), life: 46 + 18 * (s.stats.life || 3) + (eq.armor ? 50 : 0) + 15 * lv, nitro: P.nitroAccel * kA * P.nitroMax * kS };
}
let REF = null;
const ref = () => REF || (REF = (() => { const r = { speed: 1, power: 1, life: 1, nitro: 1 }; for (const f of cars) { const x = raw(f, STEP_MAX, { armor: 1, engine: 1, cannon: 1, lev: 1 }); for (const k in r) r[k] = Math.max(r[k], x[k]); } return r; })());
const norm = x => { const R = ref(), o = {}; for (const k in R) o[k] = Math.max(0, Math.min(100, Math.round(100 * x[k] / R[k]))); return o; };
const curEq = () => ({ armor: GS.armorOn, engine: GS.engineOn, cannon: GS.cannonOn, lev: GS.levOn });
const tierIdx = f => TIERS.indexOf(tierOf(f));
const owned = f => f.id === 'evo' || save.cars.includes(f.id);
function buyCar(f) {
  if (owned(f)) return true;
  if (GS.level < levelNeeded(f)) { host.ctx.ui.toast('Niveau ' + levelNeeded(f) + ' requis', { kind: 'bad', duration: 1400 }); return false; }
  const c = priceOf(f); if (GS.money < c) { host.ctx.ui.toast('Il faut ' + fmt(c) + ' $', { kind: 'bad', duration: 1400 }); return false; }
  GS.money -= c; GS.setMoney(); save.cars.push(f.id); host.ctx.ui.toast(f.name + ' débloquée !', { kind: 'good', duration: 1800 }); GS.saveSoon(); return true;
}
function selectCar(f) {
  if (!owned(f)) return false;
  save.car = f.id; swapModel(f.id); GS.carStep = lvOf(f.id); GS.carHp = Math.min(GS.carHp, GS.maxCarHp()); GS.saveSoon(); paintProgress(); return true;
}
const sortedCars = () => cars.slice().sort((a, b) => tierIdx(a) - tierIdx(b) || priceOf(a) - priceOf(b));
GS.garage = () => {
  const view = () => ({
    cash: GS.money, vehicleId: save.car,
    vehicles: sortedCars().map(f => {
      const lv = lvOf(f.id), eq = curEq(), o = owned(f);
      return { id: f.id, name: f.id === 'evo' ? 'Ma voiture · ' + OWN[GS.evo].nom : f.name, rarity: tierOf(f).id, color: tierOf(f).color, price: o ? 0 : priceOf(f), owned: o,
        locked: !o && GS.level < levelNeeded(f), note: !o && GS.level < levelNeeded(f) ? 'Niveau ' + levelNeeded(f) : '',
        level: lv, maxLevel: STEP_MAX, upgradePrice: lv >= STEP_MAX ? 0 : stepCost(lv),
        stats: norm(raw(f, lv, eq)), statsNext: lv >= STEP_MAX ? undefined : norm(raw(f, lv + 1, eq)) };
    }),
    equipment: EQUIP.map(e => { const it = SHOP.find(s => s.n === e.shop), g = it && it.gate ? it.gate() : ''; return { id: e.id, name: e.shop, icon: e.icon, price: it ? (typeof it.cost === 'function' ? it.cost() : it.cost) : 0, owned: !!hasEq(e.id), equipped: !!hasEq(e.id), effect: garageEffect(e), note: !hasEq(e.id) && g ? String(g) : '' }; })
      .concat(WEAPONS.map(w => ({ id: w.id, name: w.name, icon: w.icon, price: w.price, owned: ownsWeapon(w.id), equipped: w.passive ? ownsWeapon(w.id) && !((save.weapons || {}).off || []).includes(w.id) : (save.weapons || {}).cur === w.id, effect: { power: 5 * w.power }, note: !ownsWeapon(w.id) && GS.level < w.level ? 'Niveau ' + w.level : '' }))),
  });
  return {
    ...view(),
    onBuyVehicle: v => { const f = cars.find(c => c.id === v.id); return !!f && !owned(f) && buyCar(f); },
    onSelectVehicle: v => { const f = cars.find(c => c.id === v.id); return !!f && selectCar(f); },
    onUpgrade: v => { const f = cars.find(c => c.id === v.id); if (!f || !owned(f)) return false; if (save.car !== f.id) selectCar(f); const n = GS.carStep; GS.buyUpgrade(); return GS.carStep > n; },
    onBuyEquip: e => { if (WEAPONS.some(w => w.id === e.id)) return buyWeapon(e.id); const i = SHOP.findIndex(s => s.n === e.name); if (i < 0 || hasEq(e.id)) return false; GS.buyShop(i); return !!hasEq(e.id); },
    onEquip: e => toggleWeapon(e.id),                            // seules les armes s'équipent et se rangent ; les autres équipements sont permanents
    refresh: view,
  };
};
function garageEffect(e) {                                       // effet en points 0–100 sur la voiture choisie (écart avec / sans l'équipement)
  const f = cars.find(c => c.id === save.car) || cars[0], lv = lvOf(f.id), eq = curEq(), a = { ...eq, [e.id]: false }, b = { ...eq, [e.id]: true };
  const A = norm(raw(f, lv, a)), B = norm(raw(f, lv, b)), o = {};
  for (const k in A) if (B[k] !== A[k]) o[k] = B[k] - A[k];
  return o;
}

// ---------- triche « tout débloquer » (panneau de triche) : voitures, niveaux, équipements, Bolide X, voiture jaune ----------
GS.cheatUnlockAll = () => {
  save.cheated = true;                                          // la mesure des gains ne veut plus rien dire sur cette sauvegarde
  for (const f of cars) if (f.id !== 'evo' && !save.cars.includes(f.id)) save.cars.push(f.id);
  for (const f of cars) save.carLv[f.id] = STEP_MAX;
  GS.carStep = lvOf(save.car);
  if (GS.points < LEVEL_AT[LEVEL_AT.length - 1]) GS.addPoints(LEVEL_AT[LEVEL_AT.length - 1] - GS.points);     // niveau maximum
  if (!GS.armorOn) GS.buyArmor(); if (!GS.engineOn) GS.buyEngine(); if (!GS.cannonOn) GS.buyCannon();      // leurs effets visuels (prise d'air, canon) suivent
  GS.levOn = true; save.lev = true;
  for (const w of WEAPONS) giveWeapon(w.id);
  GS.evo = 2; save.evo = 2; refreshOwn();
  GS.carHp = GS.maxCarHp(); GS.shopDirty = true; paintCar(); paintProgress(); GS.saveSoon();
  host.ctx.ui.toast('Tout est débloqué', { kind: 'good', duration: 2000 });
};
