// Goofy — jeu pour le fun : on fait n'importe quoi, comme si on avait le Bolide X tout le temps.
// Le noyau (common/core) fournit la boucle, le rendu, la pause, la sauvegarde, les réglages et l'interface ; ici : le jeu.
import { defineGame } from '../../common/core/index.js';
import { GS, host } from './engine/shared.js';
import { createWorld } from '../../common/world/index.js';

let M = null;                                   // modules du jeu (chargés dans init)

export default defineGame({
  id: 'goofy',
  title: 'Goofy',
  saveSchema: 1,
  // Goofy repart de zéro : pas de reprise de la sauvegarde de la v17 (décision de Noé).
  bindings: {
    accelerate: ['z', 'ArrowUp'], brake: ['s', 'ArrowDown'], left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight'],         // Z Q S D + flèches, voiture et à pied
    handbrake: [' '], nitro: ['Tab', 'Shift'], cruise: ['a'], fly: ['e'], turbo: ['r'], normal: ['x'],
    dismount: ['f'], recall: ['c'], view: ['v'], garage: ['k'], upgrade: ['u'], confirm: ['Enter'],
    shop1: ['1'], shop2: ['2'], shop3: ['3'], shop4: ['4'], shop5: ['5'], shop6: ['6'], shop7: ['7'], shop8: ['8'], shop9: ['9'], shop0: ['0'],
    pause: ['Escape', 'p'],
  },         // les touches de conduite sont lues au clavier brut (player/30-state.js) : dette, voir AGENT.md
  async init(ctx) {
    host.ctx = ctx;
    // « Effacer la partie » des réglages du noyau appelle save.clear() puis recharge la page : entre les deux, le jeu continue de tourner et
    // réécrivait sa progression (voiture comprise). Dès l'effacement, plus aucune écriture ne passe.
    { const sv = ctx.save, clear = sv.clear.bind(sv), set = sv.set.bind(sv);
      sv.clear = () => { GS.wiping = true; clear(); };
      sv.set = (k, v) => { if (!GS.wiping) set(k, v); }; }
    // Entrée discrète des réglages (carré dans un coin) vers la page de triche, en plus du carré de l'accueil.
    ctx.ui.settings.addHiddenEntry?.({ label: 'Triche', onOpen: () => GS.openCheats() });
    // Le monde est celui de Libre (common/world) : relief, biomes, végétation, routes, villages et villes. Qualité choisie selon la machine.
    const qp = new URLSearchParams(location.search).get('q'), tn = ctx.perf.tier.viewDistance;
    host.world = createWorld(ctx, { quality: ['max', 'standard', 'light'].includes(qp) ? qp : tn >= 700 ? 'max' : tn >= 400 ? 'standard' : 'light' });
    await host.world.load(null, { x: 0, z: -400, r: Math.min(420, tn * 0.85) });
    M = await import('./engine/modules.js');    // charge tous les systèmes (ils ont besoin de host.ctx et host.world)
    await host.world.prebuild(GS.P.x, GS.P.z, Math.min(420, tn * 0.85), null);       // le décor autour du départ est construit AVANT que « Jouer » s'allume
    host.world.loadRest();
    ctx.getShop = () => GS.shopContent();       // onglet Boutique du menu Échap (common/ui)
    M.prepareMenu();
    if (new URLSearchParams(location.search).has('triche')) GS.openCheats();      // cheats.html mène ici
  },
  update(dt) { M.tick(dt); },
  render() { M.beforeRender(); },
});
