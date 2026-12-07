// Goofy — jeu pour le fun : on fait n'importe quoi, comme si on avait le Léviathan tout le temps.
// Le noyau (common/core) fournit la boucle, le rendu, la pause, la sauvegarde, les réglages et l'interface ; ici : le jeu.
import { defineGame } from '../../common/core/index.js';
import { GS, host } from './engine/shared.js';

let M = null;                                   // modules du jeu (chargés dans init)

export default defineGame({
  id: 'goofy',
  title: 'Goofy',
  saveSchema: 1,
  // Goofy repart de zéro : pas de reprise de la sauvegarde de la v17 (décision de Noé).
  bindings: { pause: ['Escape', 'p'] },         // les touches de conduite sont lues au clavier brut (player/30-state.js) : dette, voir AGENT.md
  async init(ctx) {
    host.ctx = ctx;
    // Entrée discrète des réglages (carré dans un coin) vers la page de triche, en plus du carré de l'accueil.
    ctx.ui.settings.addHiddenEntry?.({ label: 'Triche', onOpen: () => GS.openCheats() });
    M = await import('./engine/modules.js');    // charge tous les systèmes (ils ont besoin de host.ctx)
    M.prepareMenu();
    if (new URLSearchParams(location.search).has('triche')) GS.openCheats();      // cheats.html mène ici
  },
  update(dt) { M.tick(dt); },
  render() { M.beforeRender(); },
});
