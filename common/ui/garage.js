// Garage complet (capture 07) : carrousel vertical, compteurs de raretés, fiche voiture commune (vehicle-sheet.js), palette 13 × 8.
import { h, root, clear, setText } from './dom.js';
import { icon } from './icons.js';
import { RARITY, rarityKey, sortByRarity } from './card.js';
import { buildVehicleSheet } from './vehicle-sheet.js';

const GARAGE_STATS = [['engine', 'Moteur'], ['armor', 'Blindage'], ['health', 'Vie']];   // valeurs de 0 à 1

const hex = (h_, s, l) => {
  const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h_ / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
};
/** Palette par défaut : 13 colonnes × 8 lignes (ligne 0 = gris, ligne 1 = teintes sombres, puis de plus en plus claires). */
export const PALETTE = (() => {
  const out = [];
  for (let c = 0; c < 13; c++) { const g = Math.round(242 - c * 19.5); out.push('#' + [g, g, g].map((v) => v.toString(16).padStart(2, '0')).join('')); }
  const L = [0.2, 0.34, 0.46, 0.58, 0.68, 0.78, 0.86];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 13; c++) out.push(hex((c * 27 + 330) % 360, r === 0 ? 0.5 : 0.85, L[r]));
  return out;
})();
const COUNT_COLORS = { common: 'var(--rw-green)', rare: 'var(--rw-blue)', epic: 'var(--rw-violet-light)', mythic: 'var(--rw-rarity-mythic)', legendary: 'var(--rw-rarity-legendary)' };
const cssColor = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c || 'var(--rw-neutral)');

export function createGarage() {
  let el = null, opts = null, index = 0, items = [], onKey = null, onWheel = null;
  const R = {};   // références DOM

  function thumb(it) {
    const t = it.thumb;
    if (t && t.nodeType === 1) return t;
    if (typeof t === 'string') return h('img', { src: t, alt: '', class: 'rw-pixel' });
    return h('span', { class: 'g-ph', html: icon('car'), style: { color: it.locked ? 'var(--rw-shade)' : cssColor(it.color) } });
  }
  function buildItems() {
    clear(R.car);
    items.forEach((it, i) => R.car.appendChild(h('button', { class: 'g-car', attrs: { type: 'button', 'aria-label': it.name }, on: { click: () => select(i) } }, h('div', { class: 'g-thumb' }, thumb(it)))));
  }
  function counts() {
    const c = { common: 0, rare: 0, epic: 0, mythic: 0, legendary: 0 };
    items.forEach((it) => { if (!it.locked && it.rarity) c[rarityKey(it.rarity)]++; });
    return opts.counts ? { ...c, ...opts.counts } : c;
  }
  // la même fiche que dans les deux autres jeux ; « ta voiture » = celle choisie à l'ouverture (ou opts.currentId)
  function sheetFor(it) {
    const up = it.upgrade || {}, mine = items.find((x) => x.id === opts.currentId) || it;
    const buy = () => opts.onUpgrade && opts.onUpgrade(it);      // un seul rappel pour acheter et améliorer (inchangé)
    const el_ = buildVehicleSheet({
      vehicle: { id: it.id, name: it.name, rarity: it.rarity, level: up.level, maxLevel: up.max, price: it.price, upgradePrice: up.price, owned: !it.locked, stats: it.stats, locked: !!it.locked && it.price == null, why: 'Voiture secrète : trouve un easter egg' },
      current: { id: mine.id, stats: mine.stats }, cash: opts.cash == null ? Infinity : opts.cash,
      stats: opts.stats || GARAGE_STATS, scale: opts.scale || 100, onBuy: buy, onUpgrade: buy,
    });
    el_.classList.add('g-box', 'g-sheet');
    return el_;
  }
  function refresh() {
    const it = items[index]; if (!it) return;
    const r = (it.rarity && RARITY[rarityKey(it.rarity)]) || RARITY.epic;
    el.style.setProperty('--g-bg', it.rarity ? r.color : 'var(--rw-garage-bg)');
    setText(R.name, it.name);
    const cs = counts(), total = items.length, owned = items.filter((x) => !x.locked).length;
    setText(R.total, owned + '/' + total);
    for (const k in R.counts) setText(R.counts[k], cs[k]);
    // carrousel : position relative à l'élu (--o), au-delà de ±2 (±1 avec la scène centrale) on masque
    [...R.car.children].forEach((b, i) => {
      const o = i - index;
      b.classList.toggle('is-far', Math.abs(o) > (el.classList.contains('has-stage') ? 1 : 2)); b.classList.toggle('is-sel', o === 0);
      b.style.setProperty('--o', o);
    });
    const hadFocus = R.sheet.contains(document.activeElement);
    const next = sheetFor(it); R.sheet.replaceWith(next); R.sheet = next;
    if (hadFocus) { const b = next.querySelector('.rw-gc-act:not([disabled])') || R.car.children[index]; if (b) b.focus({ preventScroll: true }); }   // clavier et manette gardent la main
    // palette
    const cur = (it.color != null ? cssColor(it.color).toLowerCase() : null);
    R.pal.forEach((b) => b.classList.toggle('is-sel', b.dataset.c === cur));
  }
  function select(i) {
    const n = Math.max(0, Math.min(items.length - 1, i));
    if (n === index && R.ready) return;
    const onCar = document.activeElement && document.activeElement.matches('.g-car');
    index = n; R.ready = true; refresh();
    if (onCar) R.car.children[index].focus({ preventScroll: true });   // le focus suit la voiture choisie (sinon A validerait l'ancienne)
    opts.onSelect && opts.onSelect(items[index], index);
  }
  function paint(c) {
    const it = items[index]; if (!it || it.locked) return;
    it.color = c; refresh();
    opts.onPaint && opts.onPaint(it, c, R.pal.findIndex((b) => b.dataset.c === c));
  }

  return {
    /** show({ items:[{id,name,rarity,stats,color,thumb,locked,price,upgrade:{level,max,price}}], index, stage:<canvas>, palette, cash,
     *   counts, sortByRarity?, currentId?, stats?, scale?, onSelect(item,i), onPaint(item,hex), onUpgrade(item), onPlay(item), onBack() }) */
    show(o) {
      this.close(); opts = o; items = o.items || [];
      if (o.sortByRarity) { const cur = items[o.index || 0]; items = sortByRarity(items); o = Object.assign({}, o, { index: Math.max(0, items.indexOf(cur)) }); opts = o; }   // tri optionnel : sans lui, les index d'Arcade ne bougent pas
      index = Math.max(0, Math.min(items.length - 1, o.index || 0)); R.ready = false;
      const pal = o.palette || PALETTE;
      R.name = h('div', { class: 'g-name rw-num' }); R.sheet = h('div');
      if (opts.currentId == null && items[index]) opts = Object.assign({}, opts, { currentId: items[index].id });
      R.total = h('div', { class: 'g-total rw-num' });
      R.car = h('div', { class: 'g-carousel', attrs: { role: 'listbox' } });
      R.counts = {};
      const chips = h('div', { class: 'g-counts' }, Object.keys(COUNT_COLORS).map((k) => { const n = h('b', { class: 'rw-num', text: '0' }); R.counts[k] = n; return h('div', { class: 'g-chip', style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h('span', { html: icon('car') })); }));
      R.pal = pal.map((c) => { const k = cssColor(c).toLowerCase(); return h('button', { class: 'g-sw', data: { c: k }, style: { background: k }, attrs: { type: 'button', 'aria-label': 'Couleur ' + k }, on: { click: () => paint(k) } }); });
      const play = h('button', { class: 'rw-btn rw-btn--gray g-play', attrs: { type: 'button', 'aria-label': 'Jouer' }, html: icon('play'), on: { click: () => opts.onPlay && opts.onPlay(items[index]) } }, 'Jouer');
      const back = h('button', { class: 'rw-btn rw-btn--gray g-back', attrs: { type: 'button', 'aria-label': 'Retour' }, html: icon('back'), on: { click: () => opts.onBack && opts.onBack() } }, 'Retour');
      const stage = h('div', { class: 'g-stage' }, o.stage || null);
      el = h('div', { class: 'rw-screen rw-garage' + (o.stage ? ' has-stage' : '') },
        h('div', { class: 'g-head' }, R.name), R.total, stage, R.car,
        h('aside', { class: 'g-side' },
          h('div', { class: 'g-box' }, chips),
          R.sheet,
          h('div', { class: 'g-box g-pal' }, R.pal)),
        play, back);
      root().appendChild(el);
      buildItems(); refresh(); opts.onSelect && opts.onSelect(items[index], index); R.ready = true;
      // Zones (clavier et manette) : voitures (haut/bas) → droite : panneau (bouton, puis couleurs) · gauche : Retour. Depuis le panneau, gauche revient à la voiture.
      const zoneNav = (e) => {
        const a = document.activeElement, k = e.key;
        if (!a || !el.contains(a) || !k.startsWith('Arrow')) return false;
        const car = () => R.car.children[index], act = () => R.sheet.querySelector('.rw-gc-act:not([disabled])'), sw = R.pal.filter((x) => !x.hidden);
        const go = (t) => { if (t) t.focus({ preventScroll: true }); return true; };
        if (a.matches('.g-car')) return k === 'ArrowRight' ? go(act() || sw[0]) : k === 'ArrowLeft' ? go(el.querySelector('.g-back')) : false;
        if (a.matches('.rw-gc-act')) return k === 'ArrowLeft' || k === 'ArrowUp' ? go(car()) : k === 'ArrowDown' ? go(sw[0]) : true;
        const i = sw.indexOf(a), cols = 13;
        if (i >= 0) {
          if (k === 'ArrowLeft') return go(i % cols ? sw[i - 1] : car());
          if (k === 'ArrowRight') return go(i % cols < cols - 1 ? sw[i + 1] : a);
          if (k === 'ArrowUp') return go(i >= cols ? sw[i - cols] : act() || car());
          return go(sw[i + cols] || el.querySelector('.g-play'));
        }
        if (a.matches('.g-play, .g-back')) return k === 'ArrowUp' ? go(car()) : k === 'ArrowDown' ? true : go(a.matches('.g-back') ? (k === 'ArrowRight' ? el.querySelector('.g-play') : a) : (k === 'ArrowLeft' ? el.querySelector('.g-back') : act() || sw[0]));
        return false;
      };
      onKey = (e) => {
        if (e.target && e.target.closest && e.target.closest('.rw-modal')) return;
        const k = e.key;
        if (zoneNav(e)) { /* le focus a changé de zone */ }
        else if (k === 'Enter' && e.target && e.target.matches && e.target.matches('button:not(.g-car)')) return;   // le bouton focalisé se valide lui-même (avant : Entrée sur « Améliorer » lançait la partie)
        else if (k === 'ArrowDown' || k === 's') select(index + 1);
        else if (k === 'ArrowUp' || k === 'z') select(index - 1);
        else if (k === 'Enter') opts.onPlay && opts.onPlay(items[index]);
        else if (k === 'Escape') opts.onBack && opts.onBack();
        else return;
        e.preventDefault(); e.stopPropagation();
      };
      addEventListener('keydown', onKey, true);
      let wheelLock = 0;
      onWheel = (e) => { const t = performance.now(); if (t - wheelLock < 120) return; wheelLock = t; select(index + (e.deltaY > 0 ? 1 : -1)); };
      el.addEventListener('wheel', onWheel, { passive: true });
      return this;
    },
    select,
    /** Remplace la liste (après un achat, par exemple), en gardant l'élu. */
    update(newItems, extra) { if (!el) return; items = opts.sortByRarity || (extra && extra.sortByRarity) ? sortByRarity(newItems) : newItems; if (extra) Object.assign(opts, extra); index = Math.max(0, Math.min(items.length - 1, index)); buildItems(); refresh(); opts.onSelect && opts.onSelect(items[index], index); },   // la scène montre de nouveau la voiture choisie (les vignettes viennent d'être redessinées)
    close() { if (onKey) removeEventListener('keydown', onKey, true); onKey = null; if (el) el.remove(); el = null; },
    get current() { return items[index]; },
  };
}
