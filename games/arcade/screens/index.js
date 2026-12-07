// Écrans d'Arcade : titre (jaune, logo, véhicules en blocs), tableau des missions, livre des easter eggs, fin de partie.
import { VEHICLES } from '../data/vehicles.js';
import { EGG_TOTAL } from '../eggs/defs.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function createScreens(S, stage) {
  const ui = S.ctx.ui;
  let titleEl = null;
  const ctx_toast = (t) => ui.toast(t, { kind: 'info', duration: 3000 });
  const api = {
    showTitle(h) {
      api.hideTitle();
      titleEl = el('div', 'ar-title');
      const logo = el('div', 'ar-logo', 'ARCADE'); logo.append(el('small', '', 'Road World'));
      const cars = el('canvas', 'ar-cars'); cars.width = 640; cars.height = 200;
      const menu = el('div', 'ar-menu');
      const btn = (label, kind, fn) => { const b = el('button', 'rw-btn ' + (kind || '')); b.type = 'button'; b.textContent = label; b.addEventListener('click', fn); return b; };
      menu.append(btn('Jouer', 'rw-btn--good', h.play));
      const r1 = el('div', 'ar-row'); r1.append(btn('Garage', 'rw-btn--secondary', h.garage), btn('Personnage', 'rw-btn--secondary', h.chars)); menu.append(r1);
      const r2 = el('div', 'ar-row'); r2.append(btn('Missions', 'rw-btn--secondary', h.missions), btn('Easter eggs', 'rw-btn--secondary', h.eggs)); menu.append(r2);
      const spec = btn(S.save.spectator ? 'Spectateur : oui' : 'Spectateur : non', S.save.spectator ? 'rw-btn--good' : 'rw-btn--dark', () => { S.save.spectator = !S.save.spectator; S.ctx.save.set('p', S.save); spec.textContent = S.save.spectator ? 'Spectateur : oui' : 'Spectateur : non'; spec.className = 'rw-btn ' + (S.save.spectator ? 'rw-btn--good' : 'rw-btn--dark'); ctx_toast(S.save.spectator ? 'Mode spectateur : ta voiture ne prend aucun dégât (pour tester).' : 'Mode spectateur désactivé.'); });
      const r3 = el('div', 'ar-row'); r3.append(btn('Réglages', 'rw-btn--dark', h.settings), btn('Menu', 'rw-btn--dark', h.quit)); menu.append(spec, r3);
      const stats = el('div', 'ar-stats'); stats.append(el('span', '', `${fmt(S.save.cash)} $`), el('span', '', `Record ${fmt(S.save.best)}`), el('span', '', `Missions ${S.missions.completed()}/${S.missions.total}`));
      titleEl.append(logo, cars, menu, stats);
      document.getElementById('rw-ui').append(titleEl);
      const pick = ['compact', 'taxi', 'buggy', 'suv', 'sport', 'bus', 'bolide'].map((id) => VEHICLES.find((v) => v.id === id));
      setTimeout(() => { if (stage.ensure()) { stage.row(cars, pick); } stage.release(); }, 30);
    },
    hideTitle() { if (titleEl) { titleEl.remove(); titleEl = null; } },
    showMissions(onClose) {
      const body = el('div', 'ar-board');
      for (const m of S.missions.view()) {
        const row = el('div', 'ar-mission' + (m.done ? ' is-done' : ''));
        row.append(el('b', '', `${m.title}  ·  palier ${Math.min(3, m.tier + (m.done ? 0 : 1))}/3`), el('span', 'rw-num', m.done ? '✔' : `+${fmt(m.reward)} $`), el('span', '', m.text));
        const pc = el('span', 'rw-num', m.done ? '' : `${fmt(m.prog)} / ${fmt(m.goal)}`);
        const bar = el('div', 'rw-bar'); bar.style.setProperty('--v', m.done ? 1 : Math.min(1, m.prog / m.goal)); row.append(pc, bar);
        body.append(row);
      }
      return ui.modal({ title: `Missions ${S.missions.completed()}/${S.missions.total}`, body, actions: [{ label: 'Fermer', kind: 'primary', onPress: () => onClose && onClose() }], dismissable: true });
    },
    showEggs(onClose) {
      const body = el('div', 'ar-board');
      body.append(el('div', 'ar-note', `${Object.keys(S.save.eggs).length} / ${EGG_TOTAL} trouvés. Les cachettes sont dans le monde — cherche des cubes dorés ; les exploits se réalisent en jouant.`));
      for (const e of S.eggs.view()) { const row = el('div', 'ar-mission' + (e.found ? ' is-done' : '')); row.append(el('b', '', e.found ? e.name : '? ? ?'), el('span', 'rw-num', e.found ? '✔' : ''), el('span', '', e.found ? 'Trouvé !' : e.hint)); body.append(row); }
      return ui.modal({ title: 'Easter eggs', body, actions: [{ label: 'Fermer', kind: 'primary', onPress: () => onClose && onClose() }], dismissable: true });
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
