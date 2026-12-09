// Menu principal : liens vers les trois jeux, réglages, raccourcis clavier. Aucun état, aucune 3D.
import { createUI } from '../common/ui/index.js';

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

// Toute la carte est cliquable (pas seulement « Jouer ») : un clic sur la carte ouvre le jeu.
for (const t of tiles) {
  t.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;   // le lien et les boutons gardent leur comportement
    const a = t.querySelector('a.rw-btn'); if (a) a.click();
  });
}

// Inclinaison 3D très légère qui suit la souris ; retour lent au repos quand elle quitte la carte.
const MAX_TILT = 4;   // degrés
for (const t of tiles) {
  t.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    t.classList.add('is-tilting');
    t.style.setProperty('--ry', (x * 2 * MAX_TILT).toFixed(2) + 'deg');
    t.style.setProperty('--rx', (-y * 2 * MAX_TILT).toFixed(2) + 'deg');
  });
  t.addEventListener('pointerleave', () => { t.classList.remove('is-tilting'); t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); });
}

// Réglages : même écran que dans le jeu, avec un contexte réduit (réglages communs seulement).
let ui = null;
async function openSettings() {
  if (!ui) {
    let settings = null;
    try {
      const core = await import('../common/core/index.js');
      if (core.createSettings && core.createEventBus) settings = core.createSettings(core.createEventBus());
    } catch (e) { /* noyau absent : réglages en mémoire */ }
    if (!settings) {   // repli : réglages en mémoire (non sauvegardés), seulement si le noyau ne peut pas être chargé
      const s = { quality: 'auto', resolutionScale: 1, showFps: false, reducedMotion: false };
      settings = { get: (k) => s[k], set(k, v) { s[k] = v; }, all: () => s, reset() {} };
    }
    ui = createUI({ settings, paused: false, resume() {}, quitToMenu() {} });
  }
  ui.settings.open(() => ui.pause.close());
}
document.getElementById('open-settings').addEventListener('click', openSettings);

// Clavier : 1/2/3, flèches, Entrée
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.rw-screen:not([hidden])')) return;
  const i = links.indexOf(document.activeElement);
  if (e.key >= '1' && e.key <= '3') { links[Number(e.key) - 1].focus(); links[Number(e.key) - 1].click(); }
  else if (e.key === 'ArrowRight' || e.key === 'd') { links[(i + 1) % links.length].focus(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft' || e.key === 'q') { links[(i <= 0 ? links.length : i) - 1].focus(); e.preventDefault(); }
});
