// API publique du noyau. Les autres dossiers n'importent QUE ce fichier (jamais un fichier interne).
export { boot } from './boot.js';
export { createEventBus } from './events.js';
export { API_VERSION } from './api-version.js';
// Couleurs : règle unique de Road World (voir color.js et docs/requests/1-chef-couleurs.md).
export { color, setColor, colorArray, toScreenHex } from './color.js';

/**
 * Déclare un jeu (voir docs/CONTRACT.md §2). À exporter par défaut depuis games/<id>/game.js.
 * @param {{id:string,title:string,assets?:string[],bindings?:object,saveSchema?:number,saveMigrations?:object,
 *   init:(ctx:object)=>any,start?:()=>void,update:(dt:number)=>void,render?:(alpha:number)=>void}} def
 */
export function defineGame(def) {
  for (const k of ['id', 'title', 'init', 'update']) if (!def[k]) throw new Error('defineGame : « ' + k + ' » manquant');
  return def;
}
