// Panneau de triche : par-dessus le jeu, ouvert par cheats.html (?triche) ou par l'entrée « Triche » des réglages.
// Il n'agit que dans Goofy et passe uniquement par ctx.save et les systèmes du jeu.
import { GS, host } from '../engine/shared.js';
import { GOOFY_STUFF } from '../fx/goofy-stuff.js';
import { save } from '../player/30-state.js';
import { paintCar } from '../player/64-survival.js';
import { refreshOwn } from '../player/vehicle.js';

const $ = id => document.getElementById(id);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const panel = $('cheats');
let built = false;

function persist() {
  host.ctx.save.set('cheats', { vmax: GS.cheat.vmax, god: GS.cheat.god, nitro: GS.cheat.nitro, nopolice: GS.cheat.nopolice });
}
function applyLevel() {                                    // après le retrait du Léviathan : on recalcule ce que la voiture a
  GS.levOn = !!save.lev;
  GS.cannonOn = !!save.cannon || GS.levOn;
  GS.shopDirty = true; paintCar();
}
function say(t) { $('ch-msg').textContent = t; }
function paint() { $('ch-moneyv').textContent = fmt($('ch-money').value) + ' $'; $('ch-vmaxv').textContent = +$('ch-vmax').value ? $('ch-vmax').value + ' km/h' : 'normale'; }

function build() {
  built = true;
  $('ch-vmax').value = GS.cheat.vmax; $('ch-god').checked = GS.cheat.god;
  $('ch-nitro').checked = GS.cheat.nitro; $('ch-nopolice').checked = GS.cheat.nopolice; $('ch-money').value = Math.min(1e7, GS.money);
  for (const s of GOOFY_STUFF) {
    const b = document.createElement('button'); b.className = 'rw-btn rw-btn--small'; b.textContent = s.label;
    b.onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } close(); GS.spawnGoofy(s.id); };
    $('ch-stuff').appendChild(b);
  }
  panel.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { $('ch-money').value = b.dataset.m; paint(); });
  panel.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { $('ch-vmax').value = b.dataset.v; GS.cheat.vmax = +b.dataset.v; persist(); paint(); say('Vitesse enregistrée.'); });
  $('ch-money').addEventListener('input', paint);
  $('ch-givemoney').onclick = () => { GS.money = Math.min(1e7, +$('ch-money').value); GS.setMoney(); GS.saveSoon(); say('Argent : ' + fmt(GS.money) + ' $'); };
  $('ch-vmax').addEventListener('input', () => { GS.cheat.vmax = +$('ch-vmax').value; persist(); paint(); });
  for (const [id, key] of [['ch-god', 'god'], ['ch-nitro', 'nitro'], ['ch-nopolice', 'nopolice']]) $(id).addEventListener('input', () => { GS.cheat[key] = $(id).checked; persist(); });
  $('ch-remlev').onclick = () => {                         // retire le Léviathan (acheté ou offert) et le canon
    save.lev = false; save.cannon = false;
    host.ctx.save.set('progress', { ...save }); persist(); applyLevel();
    say('Léviathan et canon retirés.');
  };
  panel.querySelectorAll('[data-evo]').forEach(b => b.onclick = () => {   // ma voiture : verte moche, rouge ou jaune
    GS.evo = +b.dataset.evo; save.evo = GS.evo; GS.saveSoon(); refreshOwn(); say('Voiture : ' + b.textContent + '.');
  });
  $('ch-biomemon').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } close(); GS.spawnBiomeMonster(); };
  $('ch-close').onclick = close;
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  paint();
}
function open() {
  if (!built) build();
  $('ch-money').value = Math.min(1e7, GS.money); paint(); say('');
  panel.hidden = false; GS.modalOpen = true; $('ch-close').focus({ preventScroll: true }); panel.scrollTop = 0;   // s'ouvre en haut (le focus sur « Fermer » faisait défiler jusqu'en bas)
}
function close() { panel.hidden = true; GS.modalOpen = false; }
addEventListener('goofy:mort', () => { if (!panel.hidden) close(); });
GS.openCheats = open;
