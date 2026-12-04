// Fiches véhicule/personnage : colonnes pleine hauteur à l'aplat de la couleur de rareté (ajout rétro-compatible au contrat §5).
import { h, root, clear, setVar } from './dom.js';
import { icon } from './icons.js';

export const RARITY = {
  common: { label: 'Commun', color: 'var(--rw-rarity-common)' },
  rare: { label: 'Rare', color: 'var(--rw-rarity-rare)' },
  epic: { label: 'Épique', color: 'var(--rw-rarity-epic)' },
  legendary: { label: 'Légendaire', color: 'var(--rw-rarity-legendary)' },
};
const norm = (v) => { v = Number(v) || 0; return Math.max(0, Math.min(1, v > 1 ? v / 100 : v)); };

/** Trois barres de stats avec pictogramme : moteur, protection, vie. Réutilisé par le garage. */
export function statBars(stats = {}) {
  const mk = (ic, v) => h('div', { class: 'rw-stat' }, h('span', { class: 'rw-stat-ico', html: icon(ic) }), h('div', { class: 'rw-bar', style: { '--v': norm(v).toFixed(2), '--c': 'var(--rw-paper)' } }, h('i')));
  return h('div', { class: 'rw-stats' }, mk('engine', stats.engine), mk('shield', stats.armor), mk('heart', stats.health));
}

export function createCard() {
  let el = null, cols = [], opts = null, index = 0, onKey = null;
  function build() {
    clear(el); cols = [];
    opts.items.forEach((it, i) => {
      const r = RARITY[it.rarity] || RARITY.common;
      const stage = h('div', { class: 'rw-fiche-stage' });
      if (it.canvas) stage.appendChild(it.canvas);
      const col = h('button', { class: 'rw-fiche', attrs: { type: 'button', 'aria-label': it.name + ', ' + r.label }, style: { '--rar': r.color }, on: { click: () => select(i, true) } },
        h('div', { class: 'rw-fiche-name rw-num', text: it.name }), h('div', { class: 'rw-fiche-rar', text: r.label }), stage, statBars(it.stats));
      cols.push(col); el.appendChild(col);
    });
    select(index, false);
  }
  function select(i, fire) {
    index = Math.max(0, Math.min(cols.length - 1, i));
    cols.forEach((c, k) => c.classList.toggle('is-selected', k === index));
    if (fire && opts.onSelect) opts.onSelect(opts.items[index], index);
  }
  return {
    /** show({ items:[{name, rarity:'common'|'rare'|'epic'|'legendary', stats:{engine,armor,health} (0–1), canvas}], index, onSelect(item,i), onBack }) */
    show(o) {
      this.close(); opts = o; index = o.index || 0;
      el = h('div', { class: 'rw-screen rw-fiches', attrs: { role: 'listbox' } });
      root().appendChild(el); build();
      onKey = (e) => {
        if (e.key === 'ArrowRight' || e.key === 'd') select(index + 1, true);
        else if (e.key === 'ArrowLeft' || e.key === 'q') select(index - 1, true);
        else if (e.key === 'Enter') opts.onSelect && opts.onSelect(opts.items[index], index);
        else if (e.key === 'Escape' && opts.onBack) opts.onBack();
        else return;
        e.stopPropagation();
      };
      addEventListener('keydown', onKey, true);
      return this;
    },
    select: (i) => select(i, true),
    update(items) { if (opts) { opts.items = items; build(); } },
    close() { if (onKey) removeEventListener('keydown', onKey, true); onKey = null; if (el) el.remove(); el = null; },
  };
}
