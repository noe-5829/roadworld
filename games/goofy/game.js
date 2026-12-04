// Goofy — jeu pour le fun : on fait n'importe quoi, comme si on avait le Léviathan tout le temps.
// Le noyau (common/core) fournit la boucle, le rendu, la pause, la sauvegarde, les réglages et l'interface ; ici : le jeu.
import { defineGame } from '../../common/core/index.js';
import { GS, host } from './engine/shared.js';
import { importV17 } from './save/v17-import.js';

let M = null;                                   // modules du jeu (chargés dans init)

export default defineGame({
  id: 'goofy',
  title: 'Goofy',
  saveSchema: 1,
  bindings: { pause: ['Escape', 'p'] },         // les touches de conduite sont lues par engine/… (clavier de la v17) : dette, voir AGENT.md
  async init(ctx) {
    host.ctx = ctx;
    importV17(ctx);                             // reprise de la progression de la v17 (une seule fois)
    M = await import('./engine/modules.js');    // charge tous les systèmes (ils ont besoin de host.ctx)
    M.prepareMenu();
  },
  update(dt) { M.tick(dt); },
  render() { M.beforeRender(); },
});
