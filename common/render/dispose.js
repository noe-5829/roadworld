// Libère la mémoire GPU d'un objet. Par défaut ne touche PAS aux matériaux/textures (ils sont partagés entre cellules)
// ni aux géométries marquées `geometry.userData.shared = true` (instances et prototypes réutilisés).
export function disposeObject(obj, { materials = false } = {}) {
  obj.traverse((o) => {
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();     // texture d'os (une par clone animé) : sinon elle reste en mémoire graphique
    if (o.isSprite) {                                             // la géométrie des sprites est commune à tous : on libère l'étiquette, pas elle
      if (materials && o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      return;
    }
    if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
    if (materials && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    if (o.isInstancedMesh && o.dispose) o.dispose();
  });
}
