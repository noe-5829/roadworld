// Libère la mémoire GPU d'un objet. Par défaut ne touche PAS aux matériaux/textures (ils sont partagés entre cellules)
// ni aux géométries marquées `geometry.userData.shared = true` (instances et prototypes réutilisés).
export function disposeObject(obj, { materials = false } = {}) {
  obj.traverse((o) => {
    if (o.geometry && !(o.geometry.userData && o.geometry.userData.shared)) o.geometry.dispose();
    if (materials && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    if (o.isInstancedMesh && o.dispose) o.dispose();
  });
}
