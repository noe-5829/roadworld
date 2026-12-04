// Triches de Goofy : posées par cheats.html dans la sauvegarde du jeu (clé « cheats »), lues ici au chargement.
//  - permanentes (restent jusqu'à ce qu'on les retire sur la page) : vitesse max, nitro infini, indestructible, plus de police ;
//  - une seule fois (consommées au prochain « Jouer ») : argent, liste de trucs goofy à faire apparaître.
import { GS, host } from '../engine/shared.js';

GS.cheat = { vmax: 0, nitro: false, god: false, nopolice: false };
let once = { money: null, stuff: [] };
{
  const c = host.ctx.save.get('cheats', null) || {};
  GS.cheat.vmax = Math.max(0, Math.min(1500, +c.vmax || 0));
  GS.cheat.nitro = !!c.nitro; GS.cheat.god = !!c.god; GS.cheat.nopolice = !!c.nopolice;
  once = { money: Number.isFinite(c.money) ? Math.max(0, Math.min(1e6, c.money)) : null, stuff: Array.isArray(c.stuff) ? c.stuff.slice(0, 12) : [] };
  if (once.money != null || once.stuff.length) host.ctx.save.set('cheats', { ...c, money: null, stuff: [] });     // consommées
}
// appelée au moment de « Jouer »
export function applyCheatsOnce() {
  if (once.money != null) { GS.money = once.money; GS.setMoney(); GS.saveSoon(); once.money = null; }
  const list = once.stuff; once.stuff = [];
  list.forEach((id, i) => setTimeout(() => GS.spawnGoofy(id), 1500 + i * 1600));
}
