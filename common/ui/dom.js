// Petits outils DOM : création d'éléments, écriture seulement si la valeur change (docs/PERFORMANCE.md §10).
/** h('div', { class:'a', text:'x', on:{click:fn}, style:{}, attrs:{}, data:{} }, ...enfants) */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;      // réservé aux SVG fabriqués par icons.js
      else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
      else if (k === 'style') { for (const [n, val] of Object.entries(v)) { if (n.startsWith('--')) el.style.setProperty(n, val); else el.style[n] = val; } }
      else if (k === 'data') Object.assign(el.dataset, v);
      else if (k === 'attrs') for (const [a, val] of Object.entries(v)) el.setAttribute(a, val);
      else el[k] = v;
    }
  }
  append(el, kids);
  return el;
}
export function append(el, kids) {
  for (const k of kids.flat(3)) {
    if (k == null || k === false) continue;
    el.appendChild(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
  return el;
}
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
/** Écrit le texte seulement s'il change. */
export function setText(el, text) { const t = String(text); if (el.textContent !== t) el.textContent = t; }
/** Écrit une propriété de style seulement si elle change. */
export function setVar(el, name, value) { const v = String(value); if (el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); }
/** Bascule une classe seulement si nécessaire. */
export function setClass(el, cls, on) { if (el.classList.contains(cls) !== !!on) el.classList.toggle(cls, !!on); }
/** Racine de l'interface (#rw-ui), créée à la demande. */
export function root() {
  let r = document.getElementById('rw-ui');
  if (!r) {
    r = h('div', { attrs: { id: 'rw-ui' } });
    // Le noyau bloque Tab, Espace et les flèches (preventDefault) pour le jeu. Dans nos écrans on les laisse au navigateur
    // (focus, activation d'un bouton, curseur de réglage) : on arrête la propagation avant qu'elle n'arrive à window.
    r.addEventListener('keydown', (e) => { if (NAV_KEYS.has(e.key)) e.stopPropagation(); });
    document.body.appendChild(r);
  }
  return r;
}
const NAV_KEYS = new Set(['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** Pose le thème du jeu sur <body> s'il n'y est pas déjà (data-theme = arcade | libre | goofy). */
export function ensureTheme(ctx, fallback) {
  if (document.body.dataset.theme) return;
  const id = (ctx && ctx.game && ctx.game.id) || fallback;
  if (id === 'arcade' || id === 'libre' || id === 'goofy') document.body.dataset.theme = id;
}
/** Navigation au clavier ↑/↓ (et Z/S) entre les boutons d'un conteneur. */
export function arrowNav(container) {
  container.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowDown' || e.key === 's' ? 1 : e.key === 'ArrowUp' || e.key === 'z' ? -1 : 0;
    if (!d || (e.target instanceof HTMLInputElement && !['checkbox', 'range'].includes(e.target.type))) return;
    const items = [...container.querySelectorAll('button:not([disabled]), input:not([type=file]), [tabindex="0"]')].filter((x) => !x.closest('[hidden]') && x.getClientRects().length > 0);   // un bouton d'un onglet caché ne peut pas prendre le focus : il bloquait la flèche
    const i = items.indexOf(document.activeElement);
    const next = items[(i + d + items.length) % items.length];
    if (next) { next.focus(); e.preventDefault(); e.stopPropagation(); }
  });
}
