// Écrans d'Arcade : titre (jaune, logo, véhicules en blocs), tableau des missions, livre des easter eggs, fin de partie.
import { VEHICLES } from '../data/vehicles.js';
import { EGG_TOTAL, PLACES } from '../eggs/defs.js';
import { createTitleScreen } from '../../../common/ui/index.js';
import { openModal } from './modal.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const PLACE_IDS = new Set(PLACES.map((d) => d.id));

export function createScreens(S, stage) {
  const ui = S.ctx.ui;
  let title = null;
  const ctx_toast = (t) => ui.toast(t, { kind: 'info', duration: 3000 });
  const api = {
    showTitle(h) {
      api.hideTitle();
      const spec = S.save.spectator;
      // écran-titre commun (accent jaune du thème) ; boutons en grille de 2 colonnes pour tenir dans 800 × 450 (docs/requests/8-7)
      const mk = (label, kind, fn) => ({ label, kind, onPress: fn });
      title = createTitleScreen({
        logo: 'ARCADE', tagline: 'Détruis tout, sème la police.',
        buttons: [mk('Jouer', 'primary', h.play), mk('Garage', 'secondary', h.garage), mk('Personnage', 'secondary', h.chars), mk('Missions', 'secondary', h.missions),
          mk('Secrets', 'secondary', h.eggs), mk('Réglages', 'secondary', h.settings), mk('Menu', 'secondary', h.quit), mk(spec ? 'Spectateur : oui' : 'Spectateur : non', spec ? 'good' : 'secondary', null)],
        footer: `${fmt(S.save.cash)} $   ·   Record ${fmt(S.save.best)}   ·   Missions ${S.missions.completed()}/${S.missions.total}`,
      });
      title.el.classList.add('ar-title');
      const sp = title.buttons[7];
      sp.addEventListener('click', () => { S.save.spectator = !S.save.spectator; S.ctx.save.set('p', S.save); sp.textContent = S.save.spectator ? 'Spectateur : oui' : 'Spectateur : non'; sp.classList.toggle('rw-btn--good', S.save.spectator); sp.classList.toggle('rw-btn--secondary', !S.save.spectator); ctx_toast(S.save.spectator ? 'Mode spectateur : ta voiture ne prend aucun dégât (pour tester).' : 'Mode spectateur désactivé.'); });
      const cars = el('canvas', 'ar-cars'); cars.width = 640; cars.height = 80;
      title.el.querySelector('.rw-title-box').insertBefore(cars, title.el.querySelector('.rw-title-menu'));
      const pick = ['compact', 'taxi', 'buggy', 'suv', 'sport', 'bus', 'bolide'].map((id) => VEHICLES.find((v) => v.id === id));
      setTimeout(() => { if (stage.ensure()) { stage.row(cars, pick); } stage.release(); }, 30);
    },
    hideTitle() { if (title) { title.remove(); title = null; } },
    showMissions(onClose) {
      const body = el('div', 'ar-board');
      for (const m of S.missions.view()) {
        const row = el('div', 'ar-mission' + (m.done ? ' is-done' : ''));
        row.append(el('b', '', `${m.title}  ·  palier ${Math.min(3, m.tier + (m.done ? 0 : 1))}/3`), el('span', 'rw-num', m.done ? '✔' : `+${fmt(m.reward)} $`), el('span', '', m.text));
        const pc = el('span', 'rw-num', m.done ? '' : `${fmt(m.prog)} / ${fmt(m.goal)}`);
        const bar = el('div', 'rw-bar'); bar.style.setProperty('--v', m.done ? 1 : Math.min(1, m.prog / m.goal)); row.append(pc, bar);
        body.append(row);
      }
      return openModal(ui, { title: `Missions ${S.missions.completed()}/${S.missions.total}`, body, actions: [{ label: 'Fermer', kind: 'primary', onPress: () => onClose && onClose() }] }, onClose);
    },
    showEggs(onClose) {
      const body = el('div', 'ar-board'), all = S.eggs.view(), places = all.filter((e) => PLACE_IDS.has(e.id)), feats = all.filter((e) => !PLACE_IDS.has(e.id));
      const count = (l) => `${l.filter((e) => e.found).length} / ${l.length}`;
      body.append(el('h3', 'ar-section', `Cachettes  ${count(places)}`), el('div', 'ar-note', 'Des cubes dorés cachés dans le monde. Les « ? » sont sur la carte.'));
      const grid = el('div', 'ar-eggs');
      for (const e of places) grid.append(el('div', 'ar-egg' + (e.found ? ' is-done' : ''), e.found ? e.name : '?'));
      body.append(grid, el('h3', 'ar-section', `Exploits  ${count(feats)}`));
      for (const e of feats) { const row = el('div', 'ar-mission' + (e.found ? ' is-done' : '')); row.append(el('b', '', e.found ? e.name : e.hint), el('span', 'rw-num', e.found ? '✔' : '')); body.append(row); }
      return openModal(ui, { title: `Secrets ${Object.keys(S.save.eggs).length}/${EGG_TOTAL}`, body, actions: [{ label: 'Fermer', kind: 'primary', onPress: () => onClose && onClose() }] }, onClose);
    },
    gameOver(info, h) {
      ui.gameOver({
        title: info.title, rows: [
          { label: 'Score', value: fmt(info.score) }, { label: 'Argent gagné', value: fmt(info.cash) + ' $' }, { label: 'Véhicules détruits', value: info.destroyed },
          { label: 'Temps', value: Math.floor(info.time / 60) + ' min ' + String(Math.floor(info.time % 60)).padStart(2, '0') + ' s' }, { label: 'Recherche max', value: '★'.repeat(info.maxWanted) || '—' }, ...(info.record ? [{ label: 'Nouveau record !', value: '★' }] : []),
        ],
        actions: [{ label: 'Rejouer', kind: 'good', onPress: h.again }, { label: 'Garage', kind: 'secondary', onPress: h.garage }, { label: 'Titre', kind: 'secondary', onPress: h.title }],
      });
    },
  };
  return api;
}
