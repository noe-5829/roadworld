// Groupe de modules (cheats.js) : moins de requêtes au chargement. Voir AGENT.md.
import { GS, host } from '../engine/shared.js';

// ======== save/cheats.js ========
GS.cheat = { vmax: 0, nitro: false, god: false, nopolice: false, fly: false };
{
  const c = host.ctx.save.get('cheats', null) || {};
  GS.cheat.vmax = Math.max(0, Math.min(1500, +c.vmax || 0));
  GS.cheat.nitro = !!c.nitro; GS.cheat.god = !!c.god; GS.cheat.nopolice = !!c.nopolice; GS.cheat.fly = !!c.fly;
}
