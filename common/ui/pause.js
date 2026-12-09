// Menu pause : un seul écran avec des onglets — Reprendre · Boutique · Réglages — et « Quitter » en bas.
// Les commandes s'ouvrent depuis les réglages. Pas d'overlay séparé : Échap ouvre et ferme ce seul menu.
// ctx.getShop() (optionnel, fourni par le jeu) renvoie { title, cash, items, onBuy } pour l'onglet Boutique.
import { h, root, clear, arrowNav, ensureTheme } from './dom.js';
import { icon } from './icons.js';
import { buildSettings, buildControls } from './settings.js';
import { buildShopNode } from './shop.js';

// « Reprendre » est une action (ferme la pause), pas un contenu : les deux onglets à contenu sont Boutique et Réglages.
const TABS = [
  { id: 'reprendre', label: 'Reprendre', ic: 'play', action: true },
  { id: 'boutique', label: 'Boutique', ic: 'cart' },
  { id: 'reglages', label: 'Réglages', ic: 'gear' },
];

export function createPause(ctx, overlays) {
  let el = null, card = null, tabBar = null, body = null, current = 'reprendre';

  function setTab(id) {
    current = id;
    for (const b of tabBar.children) {
      const t = TABS.find((x) => x.id === b.dataset.tab);
      const on = !t.action && b.dataset.tab === id;
      b.classList.toggle('is-current', on);
      b.classList.toggle('rw-btn--secondary', !on && !t.action);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    card.classList.toggle('rw-panel-wide', id === 'boutique' || id === 'reglages');
    clear(body);
    if (!id) {
      body.append(h('p', { class: 'rw-sub m-pause-hint', text: 'Le jeu est en pause. Échap ou « Reprendre » pour continuer.' }));
      return;
    }
    if (id === 'boutique') {
      const s = ctx.getShop ? ctx.getShop() : null;
      body.append(buildShopNode(s || { title: 'Boutique', cash: 0, items: [] }));
    } else if (id === 'reglages') {
      body.append(buildSettings(ctx, () => setTab('reprendre'), () => { clear(body); body.append(buildControls(ctx, () => setTab('reglages'))); }));
    }
    const first = body.querySelector('button, input') || tabBar.querySelector('.is-current') || tabBar.querySelector('button');
    if (first) first.focus();
  }

  function build() {
    tabBar = h('nav', { class: 'm-pause-tabs', attrs: { role: 'tablist', 'aria-label': 'Menu pause' } },
      TABS.map((t) => h('button', {
        class: 'rw-btn rw-btn--small', data: { tab: t.id }, attrs: { type: 'button', role: 'tab' },
        html: icon(t.ic), text: t.label, on: { click: () => (t.action ? ctx.resume() : setTab(t.id)) },
      })));
    body = h('div', { class: 'm-pause-body' });
    const quit = h('button', {
      class: 'rw-btn rw-btn--danger rw-btn--small m-pause-quit', attrs: { type: 'button' }, html: icon('exit'), text: 'Quitter',
      on: { click: () => overlays.modal({
        title: 'Quitter ?', body: 'La partie est sauvegardée automatiquement. Tu retournes au menu principal.',
        actions: [{ label: 'Rester', kind: 'secondary' }, { label: 'Quitter', kind: 'danger', onPress: () => ctx.quitToMenu() }],
      }) },
    });
    card = h('div', { class: 'rw-card rw-pause', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pause' } },
      h('h1', { class: 'rw-title', text: 'Pause' }), tabBar, body, quit);
    el = h('div', { class: 'rw-screen rw-dim' }, card);
    arrowNav(card);
    root().appendChild(el);
  }

  return {
    open() {
      ensureTheme(ctx);
      if (!el) build();
      el.hidden = false;
      setTab(null);
    },
    close() { if (el) el.hidden = true; },
    /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
    openSettings(onClose) {
      if (!el) build();
      el.hidden = false;
      card.classList.add('rw-panel-wide');
      clear(body);
      body.append(buildSettings(ctx, () => { if (onClose) { el.hidden = true; onClose(); } else setTab('reprendre'); }, () => { clear(body); body.append(buildControls(ctx, () => setTab('reglages'))); }));
      clear(tabBar);
    },
    openControls() { this.open(); setTab('reglages'); clear(body); body.append(buildControls(ctx, () => setTab('reglages'))); },
  };
}
