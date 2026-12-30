// Menu pause : un seul écran avec des onglets — Reprendre · Boutique · Commandes · Réglages — et « Quitter » en bas.
// Pas d'overlay séparé : Échap ouvre et ferme ce seul menu.
// ctx.getShop() (optionnel, fourni par le jeu) renvoie { title, cash, items, onBuy, refresh? } pour l'onglet Boutique.
// ctx.getCommands() (optionnel) renvoie [{ keys:['Z','Q'], label:'Conduire' }, …] : liste de touches fixe (jeux qui lisent le clavier brut).
// Sans getCommands, l'onglet Commandes montre les touches modifiables de ctx.input.
import { h, root, clear, arrowNav, ensureTheme } from './dom.js';
import { icon } from './icons.js';
import { buildSettings, buildControls } from './settings.js';
import { buildShopNode } from './shop.js';

// « Reprendre » est une action (ferme la pause), pas un contenu.
const TABS = [
  { id: 'reprendre', label: 'Reprendre', ic: 'play', action: true },
  { id: 'boutique', label: 'Boutique', ic: 'cart' },
  { id: 'commandes', label: 'Commandes', ic: 'key' },
  { id: 'reglages', label: 'Réglages', ic: 'gear' },
];

/** Liste de touches fixe (kbd + libellé), pour les jeux sans bindings complets. */
function commandsNode(list) {
  return h('ul', { class: 'rw-cmd-list' }, (list || []).map((r) => h('li', { class: 'rw-row' },
    h('span', { class: 'rw-cmd-keys' }, (r.keys || []).map((k) => h('kbd', { text: k }))), h('span', { text: r.label || '' }))));
}

export function createPause(ctx, overlays) {
  let el = null, card = null, tabBar = null, body = null, title = null, quit = null, current = 'reprendre';

  function setTab(id) {
    current = id;
    for (const b of tabBar.children) {
      const t = TABS.find((x) => x.id === b.dataset.tab);
      const on = !t.action && b.dataset.tab === id;
      b.classList.toggle('is-current', on);
      b.classList.toggle('rw-btn--secondary', !on && !t.action);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    card.classList.toggle('rw-panel-wide', id === 'boutique' || id === 'commandes' || id === 'reglages');
    clear(body);
    if (!id) return;                                        // pause nue : pas de phrase explicative (demande de Noé)
    if (id === 'boutique') {
      const s = ctx.getShop ? ctx.getShop() : null;
      body.append(buildShopNode(s || { title: 'Boutique', cash: 0, items: [] }));
    } else if (id === 'commandes') {
      const list = ctx.getCommands ? ctx.getCommands() : null;
      body.append(list ? commandsNode(list) : buildControls(ctx, () => setTab(null)));
    } else if (id === 'reglages') {
      body.append(buildSettings(ctx, () => setTab(null), () => setTab('commandes')));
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
    quit = h('button', {
      class: 'rw-btn rw-btn--danger rw-btn--small m-pause-quit', attrs: { type: 'button' }, html: icon('exit'), text: 'Quitter',
      on: { click: () => overlays.modal({
        title: 'Quitter ?', body: 'La partie est sauvegardée automatiquement. Tu retournes au menu principal.',
        actions: [{ label: 'Rester', kind: 'secondary' }, { label: 'Quitter', kind: 'danger', onPress: () => ctx.quitToMenu() }],
      }) },
    });
    card = h('div', { class: 'rw-card rw-pause', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Pause' } },
      (title = h('h1', { class: 'rw-title', text: 'Pause' })), tabBar, body, quit);
    el = h('div', { class: 'rw-screen rw-dim' }, card);
    arrowNav(card);
    root().appendChild(el);
  }

  return {
    open() {
      ensureTheme(ctx);
      if (!el) build();
      el.hidden = false;
      tabBar.hidden = false;                 // openSettings() la masque : on la rend toujours à la pause
      title.textContent = 'Pause'; title.hidden = false; quit.hidden = false;
      for (const b of tabBar.children) if (b.dataset.tab === 'boutique') b.hidden = !ctx.getShop;   // pas de boutique dans ce jeu : pas d'onglet vide
      setTab(null);
    },
    close() { if (el) el.hidden = true; },
    /** Ouvre les réglages seuls (hors pause) : utilisé par le menu principal. */
    openSettings(onClose) {
      if (!el) build();
      el.hidden = false;
      card.classList.add('rw-panel-wide');
      tabBar.hidden = true;                  // hors pause : pas d'onglets (et on ne les détruit pas : la vraie pause en a besoin)
      quit.hidden = true;                    // depuis l'accueil : ce n'est pas une pause, rien à quitter
      const back = () => { if (onClose) { el.hidden = true; onClose(); } else this.open(); };
      const settings = () => {
        title.textContent = 'Réglages'; title.hidden = false;
        clear(body);
        body.append(buildSettings(ctx, back, keys));
      };
      // « Touches » depuis l'accueil : la liste seule, avec « Retour » vers les réglages (pas le menu Pause)
      const keys = () => {
        if (!onClose) { this.open(); setTab('commandes'); return; }
        clear(body);
        const list = ctx.getCommands ? ctx.getCommands() : null;
        title.textContent = 'Touches'; title.hidden = false;
        body.append(...(list
          ? [commandsNode(list), h('button', { class: 'rw-btn rw-btn--secondary', attrs: { type: 'button' }, html: icon('back'), text: 'Retour', on: { click: settings } })]
          : [buildControls(ctx, settings)]));
        const first = body.querySelector('button'); if (first) first.focus();
      };
      settings();
    },
    openControls() { this.open(); setTab('commandes'); },
  };
}
