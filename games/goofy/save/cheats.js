// Triches de Goofy : réglées dans le panneau de triche (ui/cheats-ui.js), gardées dans la sauvegarde du jeu (clé « cheats »).
// « Effacer la partie » (réglages du noyau) les efface aussi : tout est réinitialisé.
import { GS, host } from '../engine/shared.js';

GS.cheat = { vmax: 0, nitro: false, god: false, nopolice: false, lev: false };
{
  const c = host.ctx.save.get('cheats', null) || {};
  GS.cheat.vmax = Math.max(0, Math.min(1500, +c.vmax || 0));
  GS.cheat.lev = !!c.lev; GS.cheat.nitro = !!c.nitro; GS.cheat.god = !!c.god; GS.cheat.nopolice = !!c.nopolice;
}
