// Groupe de modules (cheats-ui.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { refreshOwn, save, swapModel } from '../player/player-1.js';
import { listVehicles } from '../../../common/vehicles/index.js';
import { paintCar } from '../player/player-3.js';

// ======== ui/cheats-ui.js ========
const $ = id => document.getElementById(id);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const panel = $('cheats');
let built = false;

function persist() {
  host.ctx.save.set('cheats', { vmax: GS.cheat.vmax, god: GS.cheat.god, nitro: GS.cheat.nitro, nopolice: GS.cheat.nopolice, fly: GS.cheat.fly });
}
function applyLevel() {                                    // après le retrait du Bolide X : on recalcule ce que la voiture a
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
  $('ch-disco').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } close(); GS.spawnGoofy('disco'); };
  panel.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { $('ch-money').value = b.dataset.m; paint(); });
  panel.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { $('ch-vmax').value = b.dataset.v; GS.cheat.vmax = +b.dataset.v; persist(); paint(); say('Vitesse enregistrée.'); });
  $('ch-money').addEventListener('input', paint);
  $('ch-givemoney').onclick = () => { GS.money = Math.min(1e7, +$('ch-money').value); GS.setMoney(); GS.saveSoon(); say('Argent : ' + fmt(GS.money) + ' $'); };
  $('ch-vmax').addEventListener('input', () => { GS.cheat.vmax = +$('ch-vmax').value; persist(); paint(); });
  for (const [id, key] of [['ch-god', 'god'], ['ch-nitro', 'nitro'], ['ch-nopolice', 'nopolice']]) $(id).addEventListener('input', () => { GS.cheat[key] = $(id).checked; persist(); });
  $('ch-remlev').onclick = () => {                         // retire le Bolide X (acheté ou offert) et le canon
    save.lev = false; save.cannon = false;
    host.ctx.save.set('progress', { ...save }); persist(); applyLevel();
    say('Bolide X et canon retirés.');
  };
  panel.querySelectorAll('[data-evo]').forEach(b => b.onclick = () => {   // ma voiture : verte moche, rouge ou jaune
    GS.evo = +b.dataset.evo; save.evo = GS.evo; GS.saveSoon(); refreshOwn(); say('Voiture : ' + b.textContent + '.');
  });
  $('ch-biomemon').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } close(); GS.spawnBiomeMonster(); };
  // ----- tout débloquer · météo · heure · vol permanent · apparition de véhicules -----
  const needGame = () => { if (GS.started && GS.sky) return true; say('Lance la partie d’abord (Jouer).'); return false; };
  $('ch-unlock').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } GS.cheatUnlockAll(); say('Tout est débloqué.'); };
  const WX = [['clear', 'Dégagé'], ['partly', 'Éclaircies'], ['cloudy', 'Nuageux'], ['overcast', 'Couvert'], ['fog', 'Brouillard'], ['rain', 'Pluie'], ['storm', 'Orage'], ['snow', 'Neige']];
  for (const [k, lab] of WX) {
    const b = document.createElement('button'); b.className = 'rw-btn rw-btn--small'; b.textContent = lab;
    b.onclick = () => { if (!needGame()) return; GS.sky.weather.set(k, { duration: 3 }); GS.sky.weather.auto(false); $('ch-wauto').checked = false; say('Météo : ' + lab + '.'); };
    $('ch-weather').appendChild(b);
  }
  $('ch-wauto').addEventListener('input', () => { if (GS.sky) GS.sky.weather.auto($('ch-wauto').checked); });
  const setHour = h => { if (!needGame()) return; GS.sky.setTime(h); $('ch-hour').value = h; $('ch-hourv').textContent = h + ' h'; };
  $('ch-hour').addEventListener('input', () => setHour(+$('ch-hour').value));
  panel.querySelectorAll('[data-h]').forEach(b => b.onclick = () => setHour(+b.dataset.h));
  $('ch-hfreeze').addEventListener('input', () => { if (GS.sky) GS.sky.setTimeScale($('ch-hfreeze').checked ? 0 : 1); });
  $('ch-fly').checked = GS.cheat.fly;
  $('ch-fly').addEventListener('input', () => { GS.cheat.fly = $('ch-fly').checked; persist(); say(GS.cheat.fly ? 'Vol permanent activé.' : 'Vol permanent coupé (E pour voler).'); });
  for (const v of listVehicles()) { const o = document.createElement('option'); o.value = v.id; o.textContent = v.name || v.id; $('ch-vsel').appendChild(o); }
  $('ch-vspawn').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } swapModel($('ch-vsel').value); say('Véhicule : ' + $('ch-vsel').selectedOptions[0].textContent + '.'); };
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
GS.openCheats = open;
