// Boutique : liste d'achats. Le contenu (buildShopNode) sert dans le menu pause (onglet « Boutique ») ;
// ui.shop.show() l'ouvre aussi dans une fenêtre. Chaque ligne : pictogramme, nom, note, prix, état
// (Possédé · Verrouillé · Acheter). Prix vert si abordable, rouge sinon. Le jeu décide de l'achat dans onBuy.
import { h, clear } from './dom.js';
import { icon } from './icons.js';
import { buildGarageShopNode } from './garage-shop.js';

const fmt = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' $';

/**
 * buildShopNode(o) → élément DOM
 * o = { title?, cash, items: [{ id, name, price, icon?, note?, owned?, locked? }], onBuy(item) → bool, refresh?() → { cash, items }, onClose? }
 * onBuy renvoie true si l'achat est fait. Sans refresh : l'article passe « Possédé » et l'argent baisse du prix affiché.
 * Avec refresh : la boutique relit l'argent et les articles du jeu (prix réel payé, réparation partielle, articles qui se débloquent).
 */
/** Avec o.garage (véhicules, équipements) : boutique « garage » (garage-shop.js), la liste d'articles devient l'onglet « Articles ». */
export function buildShopNode(o = {}) {
  if (o.garage) return buildGarageShopNode(o.garage, o.items && o.items.length ? buildItemsNode({ ...o, garage: null }) : null);
  return buildItemsNode(o);
}

function buildItemsNode(o = {}) {
  let items = (o.items || []).map((x) => ({ ...x }));
  let cash = Number(o.cash) || 0;
  const head = h('p', { class: 'rw-shop-cash' });
  const body = h('div', { class: 'rw-shop' });

  const render = () => {
    clear(head);
    head.append(h('span', { class: 'rw-sub', text: 'Argent' }), h('span', { class: 'rw-num rw-money', text: fmt(cash) }));
    clear(body);
    for (const it of items) {
      const can = !it.owned && !it.locked && cash >= (it.price || 0);
      const status = it.owned ? 'Possédé' : it.locked ? (it.note ? '' : 'Verrouillé') : (it.price ? fmt(it.price) : 'Gratuit');   // la note dit déjà pourquoi (« Rien à réparer », « Niveau 3 »)
      const priceCls = it.owned || it.locked ? 'rw-sub' : can || !it.price ? 'rw-num rw-money' : 'rw-num rw-bad';
      const btn = h('button', {
        class: 'rw-btn rw-btn--small ' + (can ? '' : 'rw-btn--secondary'),
        attrs: { type: 'button', ...(can ? {} : { disabled: '' }) },
        text: it.owned ? 'OK' : it.locked ? '—' : 'Acheter',
        on: { click: () => {
          if (!can) return;
          const ok = o.onBuy ? o.onBuy(it) : false;
          if (!ok) return;
          if (o.refresh) { const r = o.refresh() || {}; if (r.items) items = r.items.map((x) => ({ ...x })); if (r.cash != null) cash = Number(r.cash) || 0; }
          else { it.owned = true; cash -= it.price || 0; }
          render();
        } },
      });
      body.appendChild(h('div', { class: 'rw-row rw-shop-row' + (it.owned ? ' is-owned' : '') },
        h('span', { class: 'rw-ico-lg', html: it.icon ? icon(it.icon) : '' }),
        h('span', { class: 'rw-shop-name' }, h('b', { class: 'rw-pixel-text', text: it.name }), it.note ? h('small', { class: 'rw-sub', text: it.note }) : null),
        h('span', { class: priceCls, text: status }),
        btn));
    }
    if (!items.length) body.appendChild(h('p', { class: 'rw-sub', text: 'Rien à acheter pour le moment.' }));
  };
  render();
  return h('div', { class: 'rw-shop-wrap' }, head, body);
}

/** createShop(ctx) → { show(o) } : la boutique dans une fenêtre (modale). */
export function createShop(ctx) {
  return {
    show(o = {}) {
      ctx.ui.modal({
        title: o.title || 'Boutique',
        body: buildShopNode(o),
        actions: [{ label: 'Fermer', kind: 'primary', onPress: () => o.onClose && o.onClose() }],
      });
    },
  };
}
