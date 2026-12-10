// Deux objets partagés par tous les modules de Goofy.
//  - GS   : état de jeu partagé (anciennes variables globales de la v17 qui changent de valeur : argent, vol, caméra, etc.).
//           Ancien nom v17 `money` = `GS.money`. Dette connue : à découper par système (voir AGENT.md).
//  - host : le contexte du noyau (ctx), renseigné par game.js avant le chargement des autres modules.
export const GS = {};
export const host = { ctx: null, world: null };
