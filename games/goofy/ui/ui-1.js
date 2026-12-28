// Groupe de modules (cheats-ui.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';
import { refreshOwn, save, swapModel } from '../player/player-1.js';
import { listVehicles } from '../../../common/vehicles/index.js';
import { paintCar } from '../player/player-3.js';
import { icon } from '../../../common/ui/index.js';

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
// option choisie d'un groupe (même état que les segments des Réglages)
const press = (list, b) => list.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function option(label, onClick) { const b = el('button', 'rw-tab', label); b.type = 'button'; b.onclick = onClick; return b; }

// Le HTML (index.html) ne fournit que les réglages : ici on les range dans le même gabarit que la pause (cadre, onglets, zone qui défile, pied).
const TABS = [['joueur', 'Joueur'], ['voiture', 'Voiture'], ['monde', 'Monde']];
const tabs = [];
let body = null;
function setTab(id) {
  for (const b of tabs) { const on = b.dataset.tab === id; b.classList.toggle('is-current', on); b.classList.toggle('rw-btn--secondary', !on); b.setAttribute('aria-selected', String(on)); }
  for (const p of body.children) p.hidden = p.dataset.tab !== id;
  body.scrollTop = 0;
}
function layout() {
  const main = panel.querySelector('main'), card = id => $(id).closest('.card');
  panel.className = 'rw-screen rw-dim';
  (document.getElementById('rw-ui') || document.body).appendChild(panel);   // dans la couche des menus : clavier (Tab, flèches) et manette comme la pause
  main.className = 'rw-card rw-pause m-menu';
  main.querySelector('h1').className = 'rw-title';

  const evoCard = main.querySelector('[data-evo]').closest('.card'), flyCard = card('ch-fly');
  const events = el('section', 'card'); events.append(el('h2', '', 'Événements'), el('div', 'row'));
  events.lastChild.append($('ch-biomemon'), $('ch-disco'));
  const groups = {
    joueur: [card('ch-money'), card('ch-god'), card('ch-unlock')],
    voiture: [evoCard, card('ch-vmax'), flyCard],
    monde: [card('ch-weather'), card('ch-hour'), events],
  };

  body = el('div', 'm-pause-body');
  for (const [id] of TABS) {
    const pane = el('div', 'm-pane'); pane.dataset.tab = id;
    pane.append(...groups[id]); body.appendChild(pane);
  }
  body.querySelectorAll('.lead').forEach(p => p.remove());
  body.querySelectorAll('.card').forEach(c => { c.className = 'rw-col'; });
  body.querySelectorAll('h2').forEach(h => { h.className = 'rw-section'; });
  body.querySelectorAll('.row').forEach(r => { r.className = 'rw-tabs'; });
  body.querySelectorAll('.val').forEach(v => { v.className = 'm-val'; });
  body.querySelectorAll('input[type=range]').forEach(r => { r.className = 'rw-range'; });
  body.querySelectorAll('[data-m],[data-v],[data-h],[data-evo]').forEach(b => { b.className = 'rw-tab'; b.type = 'button'; });
  body.querySelectorAll('.rw-btn').forEach(b => { if (!b.classList.contains('rw-btn--danger')) b.classList.add('rw-btn--secondary'); b.type = 'button'; });
  body.querySelectorAll('label.chk').forEach(l => {                  // cases à cocher → interrupteurs, comme dans les Réglages
    const input = l.querySelector('input'); input.className = 'rw-switch';
    l.className = 'rw-row'; const txt = el('span', '', l.textContent.trim()); l.replaceChildren(txt, input);
  });

  const bar = el('nav', 'm-pause-tabs'); bar.setAttribute('role', 'tablist');
  for (const [id, label] of TABS) {
    const b = el('button', 'rw-btn rw-btn--small', label); b.type = 'button'; b.dataset.tab = id; b.setAttribute('role', 'tab');
    b.onclick = () => { say(''); setTab(id); };
    tabs.push(b); bar.appendChild(b);
  }

  const close_ = $('ch-close'); close_.className = 'rw-btn rw-btn--secondary rw-btn--small'; close_.innerHTML = icon('back'); close_.append('Retour');
  const msg = $('ch-msg'); msg.className = 'm-msg'; msg.setAttribute('aria-live', 'polite');
  const foot = el('div', 'rw-foot'); foot.append(close_, msg);
  main.replaceChildren(main.querySelector('h1'), bar, body, foot);
  setTab('joueur');
}

function build() {
  built = true;
  // liste des véhicules : des boutons du jeu (la liste déroulante du navigateur était blanche)
  const sel = $('ch-vsel'), grid = el('div', 'm-grid'), spawnRow = sel.closest('.row');
  spawnRow.replaceWith(grid);
  layout();
  $('ch-money').step = 100;                                          // au pas de 10 000, 100 $ s'affichait « 0 $ »
  $('ch-vmax').value = GS.cheat.vmax; $('ch-god').checked = GS.cheat.god;
  $('ch-nitro').checked = GS.cheat.nitro; $('ch-nopolice').checked = GS.cheat.nopolice;
  $('ch-disco').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } close(); GS.spawnGoofy('disco'); };
  const money = [...panel.querySelectorAll('[data-m]')], speeds = [...panel.querySelectorAll('[data-v]')];
  money.forEach(b => b.onclick = () => { $('ch-money').value = b.dataset.m; press(money, b); paint(); });
  speeds.forEach(b => b.onclick = () => { $('ch-vmax').value = b.dataset.v; GS.cheat.vmax = +b.dataset.v; persist(); press(speeds, b); paint(); say('Vitesse enregistrée.'); });
  press(speeds, speeds.find(b => +b.dataset.v === GS.cheat.vmax));
  $('ch-money').addEventListener('input', () => { press(money, null); paint(); });
  $('ch-givemoney').onclick = () => { GS.money = Math.min(1e7, +$('ch-money').value); GS.setMoney(); GS.saveSoon(); say('Argent : ' + fmt(GS.money) + ' $'); };
  $('ch-vmax').addEventListener('input', () => { GS.cheat.vmax = +$('ch-vmax').value; persist(); press(speeds, null); paint(); });
  for (const [id, key] of [['ch-god', 'god'], ['ch-nitro', 'nitro'], ['ch-nopolice', 'nopolice']]) $(id).addEventListener('input', () => { GS.cheat[key] = $(id).checked; persist(); });
  $('ch-remlev').onclick = () => {                         // retire le Bolide X (acheté ou offert) et le canon
    save.lev = false; save.cannon = false;
    host.ctx.save.set('progress', { ...save }); persist(); applyLevel();
    say('Bolide X et canon retirés.');
  };
  const evos = [...panel.querySelectorAll('[data-evo]')];
  press(evos, evos.find(b => +b.dataset.evo === (save.evo || 0)));
  evos.forEach(b => b.onclick = () => {   // ma voiture : verte moche, rouge ou jaune
    GS.evo = +b.dataset.evo; save.evo = GS.evo; GS.saveSoon(); refreshOwn(); press(evos, b); say('Voiture : ' + b.textContent + '.');
  });
  $('ch-biomemon').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } close(); GS.spawnBiomeMonster(); };
  // ----- tout débloquer · météo · heure · vol permanent · apparition de véhicules -----
  const needGame = () => { if (GS.started && GS.sky) return true; say('Lance la partie d’abord (Jouer).'); return false; };
  $('ch-unlock').onclick = () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } GS.cheatUnlockAll(); say('Tout est débloqué.'); };
  const WX = [['clear', 'Dégagé'], ['partly', 'Éclaircies'], ['cloudy', 'Nuageux'], ['overcast', 'Couvert'], ['fog', 'Brouillard'], ['rain', 'Pluie'], ['storm', 'Orage'], ['snow', 'Neige']];
  const wx = WX.map(([k, lab]) => {
    const b = option(lab, () => { if (!needGame()) return; GS.sky.weather.set(k, { duration: 3 }); GS.sky.weather.auto(false); $('ch-wauto').checked = false; press(wx, b); say('Météo : ' + lab + '.'); });
    b.setAttribute('aria-pressed', 'false'); $('ch-weather').appendChild(b); return b;
  });
  $('ch-wauto').addEventListener('input', () => { if ($('ch-wauto').checked) press(wx, null); if (GS.sky) GS.sky.weather.auto($('ch-wauto').checked); });
  const hours = [...panel.querySelectorAll('[data-h]')];
  const setHour = h => { if (!needGame()) return; GS.sky.setTime(h); $('ch-hour').value = h; $('ch-hourv').textContent = h + ' h'; press(hours, hours.find(b => +b.dataset.h === h)); };
  $('ch-hour').addEventListener('input', () => setHour(+$('ch-hour').value));
  hours.forEach(b => b.onclick = () => setHour(+b.dataset.h));
  $('ch-hfreeze').addEventListener('input', () => { if (GS.sky) GS.sky.setTimeScale($('ch-hfreeze').checked ? 0 : 1); });
  $('ch-fly').checked = GS.cheat.fly;
  $('ch-fly').addEventListener('input', () => { GS.cheat.fly = $('ch-fly').checked; persist(); say(GS.cheat.fly ? 'Vol permanent activé.' : 'Vol permanent coupé (E pour voler).'); });
  const cars = listVehicles().map(v => {
    const name = v.name || v.id;
    const b = option(name, () => { if (!GS.started) { say('Lance la partie d’abord (Jouer).'); return; } swapModel(v.id); press(cars, b); say('Véhicule : ' + name + ' (jusqu’au prochain chargement).'); });
    b.setAttribute('aria-pressed', 'false'); grid.appendChild(b); return b;
  });
  $('ch-close').onclick = close;
  paint();
}
// Échap (ou P) ferme les triches et revient à l'écran d'avant, sans reprendre la partie.
function onKey(e) {
  if (e.key !== 'Escape' && e.key !== 'p') return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key === 'Escape') close();
}
let back = null;
function open() {
  if (!built) build();
  $('ch-money').value = Math.min(1e7, GS.money); paint(); say('');
  back = document.activeElement;
  panel.hidden = false; GS.modalOpen = true; addEventListener('keydown', onKey, true);
  setTab('joueur'); tabs[0].focus({ preventScroll: true });
}
function close() {
  panel.hidden = true; GS.modalOpen = false; removeEventListener('keydown', onKey, true);
  if (back && back.isConnected) back.focus({ preventScroll: true });
}
addEventListener('goofy:mort', () => { if (!panel.hidden) close(); });
GS.openCheats = open;

// Import d'une sauvegarde (Réglages) : la partie en cours ne doit plus rien écrire avant le rechargement, sinon elle écrase l'import.
{
  const sv = host.ctx.save, imp = sv.import.bind(sv);
  sv.import = json => {
    const r = imp(json); GS.wiping = true;
    // boîte fermée sans « Recharger » : on recharge en reprenant, sinon on jouerait une partie qui n'est plus enregistrée
    const reload = () => location.reload();
    host.ctx.events.on('game:resume', reload); $('play').addEventListener('click', reload);
    return r;
  };
}

// Réglages ouverts depuis l'accueil : « Retour » revient à l'accueil (sans ce rappel, le menu « Pause » s'ouvrait par-dessus).
{
  const settings = host.ctx.ui.settings, open_ = settings.open;
  settings.open = onClose => open_(onClose || (() => {}));
}

// Pause : s'ouvre sur les commandes (plus de grand panneau vide, titre et onglets ne bougent plus) ; « Reprendre » garde le focus.
host.ctx.events.on('game:pause', () => {
  const tab = document.querySelector('.m-pause-tabs [data-tab="commandes"]');
  if (!tab) return;
  tab.click();
  document.querySelector('.m-pause-tabs [data-tab="reprendre"]').focus({ preventScroll: true });
});

// Menus au clavier : gauche / droite (ou Q / D) vont au bouton voisin de la même ligne ; Tab reste dans le menu ouvert.
// (La couche des menus retient ces touches avant window : on écoute donc en capture. La grille de la boutique gère les siennes.)
addEventListener('keydown', e => {
  const a = document.activeElement, screen = a && a.closest && a.closest('#rw-ui .rw-screen');
  if (!screen || e.metaKey || e.ctrlKey || e.altKey || a.closest('.rw-gs-list')) return;
  if (e.key === 'Tab') {
    const all = [...screen.querySelectorAll('button:not([disabled]), input:not([type=file])')].filter(x => x.offsetParent);
    if (!all.length) return;
    e.preventDefault();
    all[(all.indexOf(a) + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    return;
  }
  const d = e.key === 'ArrowRight' || e.key === 'd' ? 1 : e.key === 'ArrowLeft' || e.key === 'q' ? -1 : 0;
  if (!d || a.tagName !== 'BUTTON') return;
  const row = [...a.parentElement.children].filter(x => x.tagName === 'BUTTON' && !x.disabled && !x.hidden);
  if (row.length < 2) return;
  e.preventDefault();
  row[(row.indexOf(a) + d + row.length) % row.length].focus();
}, true);
