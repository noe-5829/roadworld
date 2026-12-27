// Menu principal : liens vers les trois jeux, réglages, clavier et manette. Aucun état, aucune 3D.
import { createUI } from '../common/ui/index.js';
import { watchLeaving } from './transition.js';
import { createNav } from './nav.js';
import { showCredits } from './credits.js';
import { loadSettings, applyMotion } from './reglages.js';

const tiles = [...document.querySelectorAll('.m-tile')];
const links = tiles.map((t) => t.querySelector('a.rw-btn'));

// Adresses des jeux : menu/jeux.json (relatives à la racine du dépôt, donc valables que la page soit à la racine ou dans menu/).
// Sans fichier (ouverture directe sans serveur), on garde les liens écrits dans la page.
if (location.protocol.startsWith('http')) {
  fetch(new URL('jeux.json', import.meta.url)).then((r) => r.json()).then((jeux) => {
    for (const t of tiles) {
      const j = jeux[t.dataset.game]; if (!j || !j.url) continue;
      t.querySelector('a.rw-btn').setAttribute('href', new URL('../' + j.url, import.meta.url).href);
      if (j.note) t.querySelector('.m-art').insertAdjacentHTML('beforeend', '<span class="rw-tag m-tag-old">' + j.note.replace(/[<>&]/g, '') + '</span>');
    }
  }).catch(() => { /* liens de la page conservés */ });
}

watchLeaving(tiles);

// Toute la carte est cliquable (pas seulement « Jouer ») : un clic sur la carte ouvre le jeu.
for (const t of tiles) {
  const a = t.querySelector('a.rw-btn'), outside = (e) => !e.target.closest('a, button');   // le lien et les boutons gardent leur comportement
  const newTab = () => window.open(a.href, '_blank', 'noopener');
  t.addEventListener('click', (e) => {
    if (!outside(e)) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) newTab(); else a.click();   // comme sur un lien
  });
  // clic molette : nouvel onglet aussi (et pas de défilement automatique sous Windows)
  t.addEventListener('mousedown', (e) => { if (e.button === 1 && outside(e)) e.preventDefault(); });
  t.addEventListener('auxclick', (e) => { if (e.button === 1 && outside(e)) newTab(); });
}

// Inclinaison 3D très légère et image qui suivent la souris ; retour lent au repos quand elle quitte la carte.
const MAX_TILT = 4;   // degrés
const MAX_SHIFT_X = 8, MAX_SHIFT_Y = 5;   // px : l'image glisse un peu vers la souris, dans son cadre
for (const t of tiles) {
  t.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    t.classList.add('is-tilting');
    t.style.setProperty('--ry', (x * 2 * MAX_TILT).toFixed(2) + 'deg');
    t.style.setProperty('--rx', (-y * 2 * MAX_TILT).toFixed(2) + 'deg');
    t.style.setProperty('--ix', (x * 2 * MAX_SHIFT_X).toFixed(1) + 'px');
    t.style.setProperty('--iy', (y * 2 * MAX_SHIFT_Y).toFixed(1) + 'px');
  });
  t.addEventListener('pointerleave', () => { t.classList.remove('is-tilting'); for (const [k, v] of [['--rx', '0deg'], ['--ry', '0deg'], ['--ix', '0px'], ['--iy', '0px']]) t.style.setProperty(k, v); });
}

// Réglages : même écran que dans le jeu, avec un contexte réduit (réglages communs seulement).
let ui = null, settings = null;
loadSettings().then((s) => applyMotion(s));
async function openSettings() {
  settings = await loadSettings();
  if (!ui) ui = createUI({ settings, paused: false, resume() {}, quitToMenu() {} });
  showSettings();
}
// L'écran des réglages est commun aux jeux : le bouton « Crédits » est ajouté ici, entre « Retour » et « Réinitialiser ».
function showSettings() {
  ui.settings.open(() => { ui.pause.close(); applyMotion(settings); openBtn.focus(); });   // « Réinitialiser » peut aussi changer le mouvement
  const foot = document.querySelector('#rw-ui .rw-settings .rw-foot');
  if (!foot) return;
  const credits = document.createElement('button');
  credits.type = 'button'; credits.className = 'rw-btn rw-btn--secondary rw-btn--small m-credits-btn'; credits.textContent = 'Crédits';
  credits.addEventListener('click', () => showCredits(() => { showSettings(); document.querySelector('.m-credits-btn').focus(); }));
  foot.insertBefore(credits, foot.children[1] || null);
}
const openBtn = document.getElementById('open-settings');
openBtn.addEventListener('click', openSettings);

createNav({ links, actions: ['offline-btn', 'zip-btn', 'cancel-btn', 'open-settings'].map((id) => document.getElementById(id)) });
