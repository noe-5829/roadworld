// Écran de chargement, toasts, fenêtres modales et écran de fin de partie.
import { h, root, clear, arrowNav } from './dom.js';
import { icon } from './icons.js';

export function createOverlays(ctx) {
  /* ---------- chargement ---------- */
  let loadEl = null, fill = null, titleEl = null, pct = null;
  const loading = {
    show(title) {
      if (!loadEl) {
        fill = h('i');
        titleEl = h('h1', { class: 'rw-load-title' });
        pct = h('span', { class: 'rw-num', text: '0' });
        loadEl = h('div', { class: 'rw-screen rw-loading', attrs: { role: 'status' } },
          h('div', { class: 'rw-load-box' }, titleEl, h('div', { class: 'rw-load-bar' }, fill), h('div', { class: 'rw-load-pct' }, pct, '%')));
        root().appendChild(loadEl);
      }
      titleEl.textContent = title || 'Chargement';
      loadEl.hidden = false;
      loading.progress(0);
    },
    progress(p) {
      if (!loadEl) return;
      const v = Math.max(0, Math.min(1, Number(p) || 0));
      // 20 paliers : la barre avance « en blocs », comme un dessin pixel
      const step = Math.round(v * 20) / 20;
      if (fill._s !== step) { fill._s = step; fill.style.transform = 'scaleX(' + step + ')'; }
      const t = String(Math.round(v * 100)); if (pct.textContent !== t) pct.textContent = t;
    },
    hide() { if (loadEl) loadEl.hidden = true; },
  };

  /* ---------- toasts ---------- */
  let stack = null;
  function toast(text, opts = {}) {
    if (!stack) { stack = h('div', { class: 'rw-toasts', attrs: { role: 'status', 'aria-live': 'polite' } }); root().appendChild(stack); }
    const kind = opts.kind || 'info', dur = opts.duration || 2600;
    while (stack.children.length >= 4) stack.firstChild.remove();
    const t = h('div', { class: 'rw-toast rw-toast--' + kind, text: String(text) });
    stack.appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 260); }, dur);
    return t;
  }

  /* ---------- modale / fin de partie ---------- */
  function dialog(cls, title, bodyNode, actions, dismissable, tone) {
    const prevFocus = document.activeElement;
    const card = h('div', { class: 'rw-card rw-pop ' + cls, attrs: { role: 'dialog', 'aria-modal': 'true' } });
    const overlay = h('div', { class: 'rw-screen rw-dim' }, card);
    const close = () => { overlay.remove(); removeEventListener('keydown', onKey, true); prevFocus && prevFocus.focus && prevFocus.focus(); };
    const onKey = (e) => { if (e.key === 'Escape' && dismissable) { e.stopPropagation(); close(); } };
    addEventListener('keydown', onKey, true);
    if (tone === 'bad') card.classList.add('rw-modal--bad');
    if (title) card.appendChild(h('h2', { class: 'rw-title' }, tone === 'bad' ? h('span', { class: 'rw-ico-lg', html: icon('cross') }) : null, title));
    if (bodyNode) card.appendChild(bodyNode);
    const bar = h('div', { class: 'rw-actions' });
    (actions && actions.length ? actions : [{ label: 'OK', kind: 'primary' }]).forEach((a) => {
      bar.appendChild(h('button', { class: 'rw-btn ' + kindClass(a.kind), attrs: { type: 'button' }, text: a.label, on: { click: () => { close(); a.onPress && a.onPress(); } } }));
    });
    card.appendChild(bar);
    arrowNav(card);
    root().appendChild(overlay);
    (bar.firstChild || card).focus({ preventScroll: true });   // une longue fenêtre s'ouvre en haut, titre visible
    return { close, el: overlay };
  }
  const kindClass = (k) => (k === 'danger' ? 'rw-btn--danger' : k === 'secondary' ? 'rw-btn--secondary' : k === 'good' ? 'rw-btn--good' : '');
  const asNode = (b) => (b == null ? null : typeof b === 'object' ? b : h('p', { class: 'rw-sub', text: String(b) }));

  /** ui.modal({ title, body, actions:[{label, kind:'primary'|'secondary'|'danger'|'good', onPress}], dismissable, tone:'bad' }) — tone 'bad' : message d'erreur (titre rouge, pictogramme). */
  function modal(o = {}) { return dialog('rw-modal', o.title, asNode(o.body), o.actions, o.dismissable !== false, o.tone); }
  /** ui.gameOver({ title, rows:[{label,value}], actions }) */
  function gameOver(o = {}) {
    const rows = h('ul', { class: 'rw-list rw-over-rows' }, (o.rows || []).map((r) => h('li', { class: 'rw-row' }, h('span', { text: r.label }), h('b', { class: 'rw-val', text: String(r.value) }))));
    return dialog('rw-over', o.title || 'Terminé', rows, o.actions, false);
  }
  return { loading, toast, modal, gameOver };
}
