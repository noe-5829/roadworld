// Deux objets partagés par tous les modules de Goofy.
//  - GS   : état de jeu partagé (anciennes variables globales de la v17 qui changent de valeur : argent, vol, caméra, etc.).
//           Ancien nom v17 `money` = `GS.money`. Dette connue : à découper par système (voir AGENT.md).
//  - host : le contexte du noyau (ctx), renseigné par game.js avant le chargement des autres modules.
export const GS = {};
export const host = { ctx: null, world: null };

// Libère ce qui a été envoyé au GPU par un objet retiré de la scène (géométries, matières, textures, étiquettes). Sans cela la mémoire grandit sans limite.
export function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry && o.geometry.dispose) o.geometry.dispose();
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) {
      for (const k of ['map', 'alphaMap', 'emissiveMap', 'envMap', 'normalMap']) if (m[k] && m[k].dispose && !m[k].userData.shared) m[k].dispose();
      if (m.dispose) m.dispose();
    }
  });
}
