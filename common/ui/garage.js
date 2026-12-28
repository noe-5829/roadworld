// Garage complet (capture 07) : carrousel vertical, compteurs de raretés, bloc d'amélioration, palette 13 × 8, boutons carrés gris.
import { h, root, clear, setText, setVar } from './dom.js';
import { icon } from './icons.js';
import { RARITY, rarityKey, sortByRarity, statBars } from './card.js';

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
  function refresh() {
    const it = items[index]; if (!it) return;
    const r = (it.rarity && RARITY[rarityKey(it.rarity)]) || RARITY.epic;
    el.style.setProperty('--g-bg', it.rarity ? r.color : 'var(--rw-garage-bg)');
    setText(R.name, it.name); setText(R.rar, r.label);
    R.stats.replaceWith(R.stats = statBars(it.stats));
    const cs = counts(), total = items.length, owned = items.filter((x) => !x.locked).length;
    setText(R.total, owned + '/' + total);
    for (const k in R.counts) setText(R.counts[k], cs[k]);
    // carrousel : position relative à l'élu (--o), au-delà de ±2 on masque
    [...R.car.children].forEach((b, i) => {
      const o = i - index;
      b.classList.toggle('is-far', Math.abs(o) > 2); b.classList.toggle('is-sel', o === 0);
      b.style.setProperty('--o', o);
    });
    // amélioration
    const up = it.upgrade || { level: 0, max: 1 };
    setVar(R.upBar.firstChild, '--v', (up.max ? up.level / up.max : 0).toFixed(2));
    const maxed = up.level >= up.max, poor = opts.cash != null && up.price != null && opts.cash < up.price;
    R.buy.disabled = it.locked ? false : (maxed || poor);
    setText(R.price, it.locked ? (it.price != null ? it.price : '') : maxed ? 'Max' : (up.price != null ? up.price : ''));
    // palette
    const cur = (it.color != null ? cssColor(it.color).toLowerCase() : null);
    R.pal.forEach((b) => b.classList.toggle('is-sel', b.dataset.c === cur));
  }
  function select(i) {
    const n = Math.max(0, Math.min(items.length - 1, i));
    if (n === index && R.ready) return;
    index = n; R.ready = true; refresh();
    opts.onSelect && opts.onSelect(items[index], index);
  }
  function paint(c) {
    const it = items[index]; if (!it || it.locked) return;
    it.color = c; refresh();
    opts.onPaint && opts.onPaint(it, c, R.pal.findIndex((b) => b.dataset.c === c));
  }

  return {
    /** show({ items:[{id,name,rarity,stats,color,thumb,locked,price,upgrade:{level,max,price}}], index, stage:<canvas>, palette, cash,
     *   counts, sortByRarity?, onSelect(item,i), onPaint(item,hex), onUpgrade(item), onPlay(item), onBack() }) */
    show(o) {
      this.close(); opts = o; items = o.items || [];
      if (o.sortByRarity) { const cur = items[o.index || 0]; items = sortByRarity(items); o = Object.assign({}, o, { index: Math.max(0, items.indexOf(cur)) }); opts = o; }   // tri optionnel : sans lui, les index d'Arcade ne bougent pas
      index = Math.max(0, Math.min(items.length - 1, o.index || 0)); R.ready = false;
      const pal = o.palette || PALETTE;
      R.name = h('div', { class: 'g-name rw-num' }); R.rar = h('div', { class: 'g-rar rw-num' }); R.stats = h('div');
      R.total = h('div', { class: 'g-total rw-num' });
      R.car = h('div', { class: 'g-carousel', attrs: { role: 'listbox' } });
      R.counts = {};
      const chips = h('div', { class: 'g-counts' }, Object.keys(COUNT_COLORS).map((k) => { const n = h('b', { class: 'rw-num', text: '0' }); R.counts[k] = n; return h('div', { class: 'g-chip', style: { color: COUNT_COLORS[k] }, attrs: { title: RARITY[k].label } }, n, h('span', { html: icon('car') })); }));
      R.upBar = h('div', { class: 'rw-bar rw-bar--ticks g-upbar', style: { '--c': 'var(--rw-money)' } }, h('i'));
      R.price = h('b', { class: 'rw-num' });
      R.buy = h('button', { class: 'rw-btn g-buy', attrs: { type: 'button', 'aria-label': 'Acheter' }, style: { '--b': 'var(--rw-upgrade)', '--b-deep': 'var(--rw-violet-deep)', '--b-ink': 'var(--rw-white)', borderColor: 'var(--rw-white)' }, html: icon('cart'), on: { click: () => { const it = items[index]; opts.onUpgrade && opts.onUpgrade(it); } } });
      R.buy.append(R.price);
      R.pal = pal.map((c) => { const k = cssColor(c).toLowerCase(); return h('button', { class: 'g-sw', data: { c: k }, style: { background: k }, attrs: { type: 'button', 'aria-label': 'Couleur ' + k }, on: { click: () => paint(k) } }); });
      const play = h('button', { class: 'rw-btn rw-btn--gray g-play', attrs: { type: 'button', 'aria-label': 'Jouer' }, html: icon('play'), on: { click: () => opts.onPlay && opts.onPlay(items[index]) } }, 'Jouer');
      const back = h('button', { class: 'rw-btn rw-btn--gray g-back', attrs: { type: 'button', 'aria-label': 'Retour' }, html: icon('back'), on: { click: () => opts.onBack && opts.onBack() } }, 'Retour');
      const stage = h('div', { class: 'g-stage' }, o.stage || null);
      el = h('div', { class: 'rw-screen rw-garage' + (o.stage ? ' has-stage' : '') },
        h('div', { class: 'g-head' }, R.name, R.rar, R.stats), R.total, stage, R.car,
        h('aside', { class: 'g-side' },
          h('div', { class: 'g-box' }, chips),
          h('div', { class: 'g-box g-up' }, h('h2', { class: 'rw-num', text: 'Amélioration' }), h('div', { class: 'g-uprow' }, h('span', { class: 'rw-ico-lg', html: icon('star'), style: { color: 'var(--rw-amber)' } }), R.upBar, h('span', { class: 'rw-ico-lg', html: icon('star'), style: { color: 'var(--rw-paper-cool)' } })), R.buy),
          h('div', { class: 'g-box g-pal' }, R.pal)),
        play, back);
      root().appendChild(el);
      buildItems(); refresh(); opts.onSelect && opts.onSelect(items[index], index); R.ready = true;
      onKey = (e) => {
        if (e.target && e.target.closest && e.target.closest('.rw-modal')) return;
        const k = e.key;
        if (k === 'ArrowDown' || k === 's') select(index + 1);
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
    update(newItems, extra) { if (!el) return; items = opts.sortByRarity || (extra && extra.sortByRarity) ? sortByRarity(newItems) : newItems; if (extra) Object.assign(opts, extra); index = Math.max(0, Math.min(items.length - 1, index)); buildItems(); refresh(); },
    close() { if (onKey) removeEventListener('keydown', onKey, true); onKey = null; if (el) el.remove(); el = null; },
    get current() { return items[index]; },
  };
}
