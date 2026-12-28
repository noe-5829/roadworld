// Liste de l'écran « Commandes » (menu Échap), en français. Les touches viennent des `bindings` du jeu (game.js), donc elle suit les réglages.
// Une touche = une seule ligne (l'espace et E ont des rôles de plus : ils sont dits sur la même ligne). tools/test-commands.mjs le vérifie.
export function commandList(input) {
  const names = (a, all) => (input.bindings()[a] || []).slice(0, all ? undefined : 1).map(x => input.keyLabel(x));
  const k = (...actions) => actions.flatMap(a => names(a));
  return [
    { keys: k('accelerate'), label: 'Avancer' }, { keys: k('brake'), label: 'Reculer · freiner (hélico : descendre)' },
    { keys: k('left', 'right'), label: 'Tourner à gauche · à droite' }, { keys: k('handbrake'), label: 'Drift · monter · vrille en l’air (avec les flèches)' },
    { keys: k('trickUp', 'trickDown'), label: 'En l’air : salto avant · arrière' }, { keys: k('trickLeft', 'trickRight'), label: 'En l’air : tonneau à gauche · à droite' },
    { keys: names('nitro', true), label: 'Nitro (hélico : boost)' }, { keys: k('cruise'), label: 'Avancer sans arrêt' },
    { keys: k('fly'), label: 'Vol (arrêté par la police : évasion)' }, { keys: k('turbo'), label: 'Turbo' }, { keys: k('normal'), label: 'Conduite normale' },
    { keys: k('dismount'), label: 'Descendre · monter' }, { keys: k('recall'), label: 'Revenir sur la route (à pied : rappeler la voiture)' },
    { keys: k('view'), label: 'Changer de vue' }, { keys: k('fire'), label: 'Tirer (arme achetée au garage)' }, { keys: k('weapon'), label: 'Arme suivante' },
    { keys: k('garage'), label: 'Voitures' }, { keys: k('upgrade'), label: 'Améliorer la voiture' },
    { keys: k('bilan'), label: 'Ma progression' }, { keys: k('mission'), label: 'Changer de mission' }, { keys: k('stats'), label: 'Mes gains par minute' },
    { keys: [...k('shop1'), '…', ...k('shop0')], label: 'Acheter (comme la Boutique)' },
    { keys: k('confirm'), label: 'Repartir (voiture détruite) · payer l’amende' }, { keys: names('pause', true), label: 'Menu pause' },
  ];
}
