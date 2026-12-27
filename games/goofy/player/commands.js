// Liste de l'écran « Commandes » (menu Échap), en français. Les touches viennent des `bindings` du jeu (game.js), donc elle suit les réglages.
export function commandList(input) {
  const k = (...actions) => actions.flatMap(a => (input.bindings()[a] || []).slice(0, 1)).map(x => input.keyLabel(x));
  return [
    { keys: k('accelerate'), label: 'Avancer' }, { keys: k('brake'), label: 'Reculer · freiner' },
    { keys: k('left', 'right'), label: 'Tourner à gauche · à droite' }, { keys: k('handbrake'), label: 'Drift · monter' },
    { keys: k('trickUp'), label: 'En l’air : salto avant' }, { keys: k('trickDown'), label: 'En l’air : salto arrière' },
    { keys: k('trickLeft', 'trickRight'), label: 'En l’air : tonneau à gauche · à droite' },
    { keys: k('handbrake'), label: 'En l’air, avec ' + k('trickLeft', 'trickRight').join(' ') + ' : vrille' },
    { keys: k('nitro'), label: 'Nitro' }, { keys: k('cruise'), label: 'Avancer sans arrêt' },
    { keys: k('fly'), label: 'Vol' }, { keys: k('turbo'), label: 'Turbo' }, { keys: k('normal'), label: 'Conduite normale' },
    { keys: k('dismount'), label: 'Descendre · monter' }, { keys: k('recall'), label: 'Revenir sur la route (à pied : rappeler la voiture)' },
    { keys: [...k('handbrake'), ...k('brake')], label: 'Hélico : monter · descendre' }, { keys: k('nitro'), label: 'Hélico : boost' },
    { keys: k('view'), label: 'Changer de vue' }, { keys: k('fire'), label: 'Tirer (arme achetée au garage)' }, { keys: k('weapon'), label: 'Arme suivante' },
    { keys: k('garage'), label: 'Voitures' }, { keys: k('upgrade'), label: 'Améliorer la voiture' },
    { keys: k('stats'), label: 'Mes gains par minute' }, { keys: k('mission'), label: 'Changer de mission' }, { keys: k('bilan'), label: 'Ma progression' },
    { keys: ['1', '–', '9'], label: 'Acheter (comme la Boutique)' }, { keys: ['Échap'], label: 'Menu pause' },
  ];
}
