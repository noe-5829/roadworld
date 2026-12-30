// Interface de Road World (mission 2) : API du contrat §5 + ajouts rétro-compatibles (card, garage, settings, controls, photo, panel).
// Tout est du DOM/CSS : on ne touche ni à la boucle ni au rendu 3D. Voir AGENT.md.
import { createHud } from './hud.js';
import { createOverlays } from './overlays.js';
import { createPause } from './pause.js';
import { createBanknotes } from './money.js';
import { createCard } from './card.js';
export { RARITY, RARITY_ORDER, rarityKey, sortByRarity } from './card.js';
import { createGarage } from './garage.js';
import { applyMotion } from './settings.js';
import { createShop } from './shop.js';
import { root } from './dom.js';

export { icon, iconNames } from './icons.js';
export { PALETTE } from './garage.js';
// Cycle entre deux panneaux (touche H de Goofy) : voir panels.js.
export { createPanelCycle, PANEL_STATES } from './panels.js';
// Écran-titre commun (accueil des jeux et du menu) : voir title.js.
export { createTitleScreen } from './title.js';
// Boutique (liste d'achats dans une fenêtre) : voir shop.js.
export { createShop } from './shop.js';
// Étoiles de police (vraies étoiles, Goofy 0–5, Arcade 0–6) : voir stars.js.
export { createStars } from './stars.js';
export { buildVehicleSheet, vehicleSheetNodes, VEHICLE_STATS } from './vehicle-sheet.js';
import { createPadNav } from './padnav.js';
export { topScope } from './padnav.js';

export function createUI(ctx) {
  root();
  if (ctx.settings) {
    applyMotion(ctx.settings);
    ctx.events && ctx.events.on && ctx.events.on('settings:change', (e) => { if (!e || e.key === 'reducedMotion' || e.key === '*') applyMotion(ctx.settings); });
  }
  const overlays = createOverlays(ctx);
  if (!ctx.padNav) ctx.padNav = createPadNav();   // manette dans les menus ; ne tourne que si une manette est branchée
  const ui = {
    hud: createHud(ctx),
    pause: createPause(ctx, overlays),
    loading: overlays.loading,
    toast: overlays.toast,
    modal: overlays.modal,
    gameOver: overlays.gameOver,
    banknote: createBanknotes(ctx),
    // ---- ajouts rétro-compatibles ----
    card: createCard(),
    shop: createShop(ctx),
    garage: createGarage(),
    settings: {
      open(onClose) { ui.pause.openSettings(onClose || (ctx.paused ? undefined : () => {})); },   // hors pause (écran-titre), « Retour » referme au lieu d'ouvrir la Pause
      /** Entrée discrète de l'écran des réglages (un petit carré presque invisible, en bas à droite). Réservée à Goofy (page de triche). */
      addHiddenEntry(entry) { (ctx.hiddenSettingsEntries = ctx.hiddenSettingsEntries || []).push(entry); },
    },
    controls: { open() { ui.pause.openControls(); } },
  };
  // la fenêtre modale et le garage ont besoin de ctx.ui (toast, modal) : on le branche si le noyau ne l'a pas encore fait
  if (!ctx.ui) ctx.ui = ui;
  return ui;
}
