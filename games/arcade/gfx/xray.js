// La voiture du joueur reste visible derrière les immeubles : une silhouette unie, dessinée seulement là où quelque chose la cache.
// Opaque et dessinée avant la voiture (renderOrder 1, voiture 2) : la voiture ne peut pas se « voir à travers » elle-même.
export function createXray(THREE) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xfad24c, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });
  let cur = null, list = [];
  const clear = () => { for (const s of list) { if (s.parent) { s.parent.renderOrder = 0; s.parent.remove(s); } } list = []; };
  return {
    /** À appeler à chaque image avec la voiture conduite (ou null à pied). */
    follow(v) {
      if (v !== cur) {
        clear(); cur = v;
        if (v) {
          const meshes = [];
          // carrosserie (complète ou allégée : les deux, seule la visible est dessinée) et roues ; pas le bloc d'ombre invisible ni le transparent
          v.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.name !== 'shadow-proxy') meshes.push(o); });
          for (const m of meshes) { const s = new THREE.Mesh(m.geometry, mat); s.renderOrder = 1; s.raycast = () => {}; m.renderOrder = 2; m.add(s); list.push(s); }
        }
      }
      for (const s of list) if (s.geometry !== s.parent.geometry) s.geometry = s.parent.geometry;   // tôle cabossée : géométrie remplacée
    },
  };
}
