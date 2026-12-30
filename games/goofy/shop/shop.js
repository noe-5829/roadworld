// Boutique et commandes de Goofy dans le menu Échap (ctx.getShop, ctx.getCommands) : remplace les deux panneaux de l'écran de jeu.
// Les articles viennent de SHOP (economy/economy-2.js, agent 2) : on n'y touche pas, on les lit et on appelle GS.buyShop(i).
import { GS, host } from '../engine/shared.js';
import { SHOP } from '../economy/economy-2.js';

const ICON = {
  'Réparer': 'heart', 'Gabriel Vatal': 'star', 'Pluie de météores': 'fire', 'Boss': 'flame', 'Chaos total': 'bolt',
  'Araignée géante': 'jump',
};
const EQUIPMENT = ['Blindage', 'Moteur renforcé', 'Canon automatique', 'Bolide X'];
const costOf = (it) => (typeof it.cost === 'function' ? it.cost() : it.cost);

function items() {
  // blindage, moteur, canon et Bolide X sont déjà dans « Équipements » (avec leur effet) : pas une seconde fois ici
  return SHOP.map((it, i) => ({ it, i })).filter(({ it }) => !EQUIPMENT.includes(it.n)).map(({ it, i }) => {
    const owned = it.own ? !!it.own() : false;
    const gate = !owned && it.gate ? it.gate() : '';
    const price = costOf(it);
    const repairNothing = !!it.pay && !(price > 0);
    return {
      id: i, name: it.n, price, owned, icon: ICON[it.n],
      locked: !!gate || repairNothing,
      note: gate ? String(gate) : repairNothing ? 'Rien à réparer' : it.pay ? 'Le prix suit les dégâts' : '',
    };
  });
}

/** Options de ui.shop pour l'onglet Boutique de la pause. */
export function getShop() {
  return {
    title: 'Boutique',
    cash: GS.money,
    items: items(),
    onBuy(item) {
      const money = GS.money, own = SHOP[item.id].own ? !!SHOP[item.id].own() : false;
      GS.buyShop(item.id);                                           // l'achat, les messages et la sauvegarde sont ceux du jeu
      return GS.money < money || (!own && !!(SHOP[item.id].own && SHOP[item.id].own()));
    },
    refresh() { return { cash: GS.money, items: items() }; },
  };
}

/** Touches de Goofy (lues au clavier brut) : liste fixe pour l'onglet Commandes. */
export function getCommands() {
  return [
    { keys: ['Z', '↑'], label: 'Avancer' }, { keys: ['S', '↓'], label: 'Reculer · freiner' },
    { keys: ['Q', 'D'], label: 'Gauche · droite' }, { keys: ['Espace'], label: 'Drift · monter' },
    { keys: ['Tab'], label: 'Nitro' }, { keys: ['A'], label: 'Avancer sans arrêt' },
    { keys: ['E'], label: 'Vol' }, { keys: ['R'], label: 'Turbo' }, { keys: ['X'], label: 'Conduite normale' },
    { keys: ['F'], label: 'Descendre · monter' }, { keys: ['C'], label: 'Rappeler la voiture' },
    { keys: ['V'], label: 'Changer de vue' }, { keys: ['G'], label: 'Un truc goofy !' },
    { keys: ['K'], label: 'Voitures' }, { keys: ['U'], label: 'Améliorer la voiture' },
    { keys: ['1', '–', '9'], label: 'Acheter (comme la Boutique)' }, { keys: ['Échap'], label: 'Menu pause' },
  ];
}

/** Branche la boutique et les commandes sur le contexte du jeu (appelé une fois). */
export function installShop() {
  if (!host.ctx || host.ctx.getShop) return;
  host.ctx.getShop = getShop;
  host.ctx.getCommands = getCommands;
}
