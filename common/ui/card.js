// Fiches véhicule/personnage : colonnes pleine hauteur à l'aplat de la couleur de rareté (ajout rétro-compatible au contrat §5).
import { h, root, clear, setVar } from './dom.js';
import { icon } from './icons.js';

export const RARITY = {
  common: { label: 'Commun', color: 'var(--rw-rarity-common)' },
  rare: { label: 'Rare', color: 'var(--rw-rarity-rare)' },
  epic: { label: 'Épique', color: 'var(--rw-rarity-epic)' },
  mythic: { label: 'Mythique', color: 'var(--rw-rarity-mythic)' },
  legendary: { label: 'Légendaire', color: 'var(--rw-rarity-legendary)' },
};
/** Ordre d'affichage : du plus courant au plus rare. */
export const RARITY_ORDER = ['common', 'rare', 'epic', 'mythic', 'legendary'];
const ALIAS = { commun: 'common', commune: 'common', 'épique': 'epic', epique: 'epic', mythique: 'mythic', 'légendaire': 'legendary', legendaire: 'legendary' };
/** Clé de rareté normalisée (accepte aussi les noms français) ; inconnue ou absente → 'common'. */
export const rarityKey = (r) => { const k = String(r == null ? '' : r).toLowerCase(); const v = ALIAS[k] || k; return RARITY[v] ? v : 'common'; };
/** Copie triée commun → légendaire (tri stable : l'ordre d'origine est gardé à rareté égale). */
export const sortByRarity = (items, get = (x) => x.rarity) => items.map((x, i) => [x, i]).sort((a, b) => (RARITY_ORDER.indexOf(rarityKey(get(a[0]))) - RARITY_ORDER.indexOf(rarityKey(get(b[0])))) || (a[1] - b[1])).map((p) => p[0]);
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
      const r = RARITY[rarityKey(it.rarity)];
      const stage = h('div', { class: 'rw-fiche-stage' });
      if (it.canvas) stage.appendChild(it.canvas);
      const col = h('button', { class: 'rw-fiche', attrs: { type: 'button', 'aria-label': it.name + ', ' + r.label }, style: { '--rar': r.color }, on: { click: () => select(i, true) } },
        h('div', { class: 'rw-fiche-name rw-num', text: it.name }), h('div', { class: 'rw-fiche-rar', text: r.label }), stage, statBars(it.stats));
      cols.push(col); el.appendChild(col);
    });
    if (opts.onBack) el.appendChild(h('button', { class: 'rw-btn rw-btn--small rw-fiches-back', attrs: { type: 'button' }, text: 'Retour', on: { click: () => opts.onBack() } }));   // sortie à la souris
    select(index, false);
  }
  function select(i, fire) {
    index = Math.max(0, Math.min(cols.length - 1, i));
    cols.forEach((c, k) => c.classList.toggle('is-selected', k === index));
    const cv = opts.items[index] && opts.items[index].canvas;                    // aperçu partagé entre les fiches (Arcade) : il suit la fiche choisie
    if (cv && cols[index]) cols[index].querySelector('.rw-fiche-stage').appendChild(cv);
    if (cols[index]) cols[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });   // la fiche choisie reste à l'écran
    if (fire && opts.onSelect) opts.onSelect(opts.items[index], index);
  }
  return {
    /** show({ items:[{name, rarity:'common'|'rare'|'epic'|'mythic'|'legendary', stats:{engine,armor,health} (0–1), canvas}], index, sortByRarity?, onSelect(item,i), onBack })
     *  sortByRarity: true → fiches triées commun → légendaire (onSelect reçoit alors l'index de la liste triée ; sans l'option, rien ne change). */
    show(o) {
      this.close(); opts = o; index = o.index || 0;
      if (o.sortByRarity) { const cur = o.items[index]; o.items = sortByRarity(o.items); index = Math.max(0, o.items.indexOf(cur)); }
      el = h('div', { class: 'rw-screen rw-fiches', attrs: { role: 'listbox' } });
      el.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); e.currentTarget.scrollLeft += e.deltaY; } }, { passive: false });   // molette = défiler
      root().appendChild(el); build();
      onKey = (e) => {
        if (e.key === 'ArrowRight' || e.key === 'd') select(index + 1, true);
        else if (e.key === 'ArrowLeft' || e.key === 'q') select(index - 1, true);
        else if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('rw-fiches-back')) return;   // le bouton Retour se valide lui-même
        else if (e.key === 'Enter') { e.preventDefault(); opts.onSelect && opts.onSelect(opts.items[index], index); }   // sans cela, le bouton focalisé validait une 2e fois
        else if (e.key === 'Escape' && opts.onBack) opts.onBack();
        else return;
        e.stopPropagation();
      };
      addEventListener('keydown', onKey, true);
      return this;
    },
    select: (i) => select(i, true),
    update(items) { if (opts) { opts.items = opts.sortByRarity ? sortByRarity(items) : items; build(); } },
    close() { if (onKey) removeEventListener('keydown', onKey, true); onKey = null; if (el) el.remove(); el = null; },
  };
}
