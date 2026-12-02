// Menu pause (Reprendre · Réglages · Commandes · Quitter) et ouverture des sous-écrans.
import { h, root, clear, arrowNav, ensureTheme } from './dom.js';
import { icon } from './icons.js';
import { buildSettings, buildControls } from './settings.js';

export function createPause(ctx, overlays) {
  let el = null, card = null, onKey = null;

  function menu() {
    clear(card);
    card.className = 'rw-card rw-pause rw-pop';
    const btn = (label, ic, kind, fn) => h('button', { class: 'rw-btn rw-btn--block ' + kind, attrs: { type: 'button' }, on: { click: fn }, html: icon(ic) }, label);
    card.append(
      h('h1', { class: 'rw-title', text: 'Pause' }),
      btn('Reprendre', 'play', '', () => ctx.resume()),
      btn('Réglages', 'gear', 'rw-btn--secondary', () => screen(buildSettings(ctx, menu, controls))),
      btn('Commandes', 'key', 'rw-btn--secondary', controls),
      btn('Quitter', 'exit', 'rw-btn--danger', () => overlays.modal({
        title: 'Quitter ?', body: 'La partie est sauvegardée automatiquement. Tu retournes au menu principal.',
        actions: [{ label: 'Rester', kind: 'secondary' }, { label: 'Quitter', kind: 'danger', onPress: () => ctx.quitToMenu() }],
      })),
    );
    card.querySelector('button').focus();
  }
  function controls() { screen(buildControls(ctx, menu)); }
  function screen(node) { clear(card); card.className = 'rw-card rw-panel-wide rw-pop'; card.appendChild(node); const f = card.querySelector('button, input'); f && f.focus(); }

  return {
    open() {
      ensureTheme(ctx);
      if (!el) {
        card = h('div', { class: 'rw-card rw-pause', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pause' } });
        el = h('div', { class: 'rw-screen rw-dim' }, card);
        arrowNav(card);
        root().appendChild(el);
      }
      el.hidden = false;
      menu();
    },
    close() { if (el) el.hidden = true; },
    /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
    openSettings(onClose) {
      if (!el) this.open();
      el.hidden = false;
      screen(buildSettings(ctx, () => { if (onClose) { el.hidden = true; onClose(); } else menu(); }, controls));
    },
    openControls() { if (!el) this.open(); el.hidden = false; controls(); },
  };
}
