// Argent : compteur qui défile chiffre par chiffre + billets animés (originaux, dessinés en SVG).
import { h, setText } from './dom.js';

/** Compteur « odomètre » : chaque chiffre est une colonne 0–9 qu'on fait glisser (transform seulement, par paliers). */
export function createOdometer(suffix = '') {
  const el = h('span', { class: 'rw-od rw-num', attrs: { 'aria-live': 'off' } });
  let cols = [], current = null, label = null;
  const strip = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9';
  function build(digits) {
    el.textContent = '';
    cols = [];
    for (let i = 0; i < digits.length; i++) {
      const i1 = h('i', { text: strip });
      const col = h('span', { class: 'rw-od-d' }, i1);
      col.style.setProperty('--k', String(digits.length - 1 - i));   // le chiffre de droite démarre en premier
      cols.push(col);
      el.appendChild(col);
    }
    if (suffix) el.appendChild(h('small', { text: suffix }));
  }
  return {
    el,
    /** Affiche la valeur (entier ≥ 0). `instant` : sans défilement. */
    set(v, instant) {
      v = Math.max(0, Math.floor(Number(v) || 0));
      if (v === current) return;
      const s = String(v);
      const prev = current == null ? -1 : String(current).length;
      current = v;
      if (s.length !== prev) { build(s); if (instant !== false) el.classList.add('is-instant'); }
      else if (instant) el.classList.add('is-instant');
      for (let i = 0; i < cols.length; i++) { const d = s[i]; if (cols[i].dataset.d !== d) { cols[i].dataset.d = d; cols[i].style.setProperty('--d', d); } }
      el.setAttribute('aria-label', s);
      if (el.classList.contains('is-instant')) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-instant')));
    },
    get value() { return current; },
  };
}

// Billet : 24 × 12 pixels, dessin original (ocre-vert, médaillon jaune, liserés).
const BILL = (() => {
  const r = (x, y, w, hh, f) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" style="fill:${f}"/>`;
  return '<svg viewBox="0 0 24 12" shape-rendering="crispEdges" aria-hidden="true">'
    + r(0, 0, 24, 12, 'var(--rw-ink)') + r(1, 1, 22, 10, 'var(--rw-money)') + r(2, 2, 20, 8, 'var(--rw-teal)') + r(3, 3, 18, 6, 'var(--rw-money-light)')
    + r(9, 3, 6, 6, 'var(--rw-ink)') + r(10, 4, 4, 4, 'var(--rw-yellow)') + r(11, 5, 2, 2, 'var(--rw-yellow-deep)')
    + r(4, 4, 3, 1, 'var(--rw-teal)') + r(4, 7, 3, 1, 'var(--rw-teal)') + r(17, 4, 3, 1, 'var(--rw-teal)') + r(17, 7, 3, 1, 'var(--rw-teal)')
    + r(1, 1, 22, 1, 'var(--rw-money-pale)') + '</svg>';
})();


/** File de petits montants en coin (haut droite) : 4 au plus, chacun disparaît après ~1,8 s. */
function gainLine(amount) {
  const root = document.getElementById('rw-ui') || document.body;
  let feed = root.querySelector('.rw-gains');
  if (!feed) { feed = h('div', { class: 'rw-gains', attrs: { 'aria-live': 'off' } }); root.appendChild(feed); }
  const line = h('div', { class: 'rw-gain rw-num', text: '+' + (Math.round(Number(amount) || 0)) + ' $' });
  feed.appendChild(line);
  while (feed.children.length > 4) feed.firstChild.remove();
  setTimeout(() => line.classList.add('is-out'), 1400);
  setTimeout(() => line.remove(), 1800);
}

export function createBanknotes(ctx) {
  let active = 0;
  const reduced = () => !!(ctx.settings && ctx.settings.get && ctx.settings.get('reducedMotion'));
  function cashTarget() {
    const el = document.querySelector('[data-hud-cash]');
    if (el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, el }; }
    return { x: innerWidth / 2, y: innerHeight * 0.06, el: null };
  }
  /** Billets qui s'envolent de `from` ({x,y} en pixels écran) vers le compteur d'argent. */
  return function banknote(from, amount) {
    const to = cashTarget();
    const bump = () => { if (to.el && to.el.animate && !reduced()) to.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'steps(3)' }); };
    if (reduced() || !document.body.animate || active > 40) { bump(); return; }
    const n = Math.max(1, Math.min(6, Math.ceil(Math.log10(Math.max(10, amount || 10)))));
    const w = Math.max(48, innerWidth * 0.042);
    const layer = h('div', { class: 'rw-bills' });
    document.getElementById('rw-ui')?.appendChild(layer) || document.body.appendChild(layer);
    gainLine(amount);                                     // montant compact dans le coin (pas de chiffre géant sur l'écran)
    let left = n;
    for (let i = 0; i < n; i++) {
      const b = h('div', { class: 'rw-bill', html: BILL });
      b.style.cssText = `left:${from.x - w / 2}px;top:${from.y - w / 4}px;width:${w}px;height:${w / 2}px`;
      layer.appendChild(b);
      active++;
      const side = (Math.random() - 0.5) * w * 3, hop = w * (1.2 + Math.random() * 0.8);
      const tx = to.x - from.x, ty = to.y - from.y;
      const P = (x, y, ry, s, o) => ({ transform: `translate(${x}px,${y}px) perspective(500px) rotateY(${ry}deg) scale(${s})`, opacity: o });
      const a = b.animate([
        { ...P(0, 0, 0, .5, 0), offset: 0, easing: 'ease-out' },
        { ...P(side * .6, -hop, 270, 1, 1), offset: .14, easing: 'ease-in' },
        { ...P(side, 0, 540, 1, 1), offset: .3, easing: 'ease-out' },
        { ...P(side * 1.15, -hop * .35, 720, 1, 1), offset: .4, easing: 'ease-in' },
        { ...P(side * 1.25, 0, 900, 1, 1), offset: .48 },
        { ...P(side * 1.25, 0, 900, 1, 1), offset: .6, easing: 'steps(8, end)' },
        { ...P(tx, ty, 1620, .45, 1), offset: .98 },
        { ...P(tx, ty, 1620, .45, 0), offset: 1 },
      ], { duration: 1500, delay: i * 90, fill: 'both' });
      a.onfinish = () => { b.remove(); active--; if (--left === 0) { bump(); layer.remove(); } };
    }
  };
}
