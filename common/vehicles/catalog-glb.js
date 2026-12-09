// Modèles qui n'existent QU'avec le pack Quaternius (voitures, style retenu par Noé) : pas de version « blocs ».
// Tant que le .glb n'est pas chargé, ou en style 'voxel', on retombe sur le modèle en code de `base` (silhouette voisine).
export const GLB_ONLY = {
  berline_b: { name: 'Berline familiale', rarity: 'common', kind: 'car', base: 'sedan', stats: { engine: 3, protection: 2, life: 2 } },
  coupe: { name: 'Coupé', rarity: 'rare', kind: 'car', base: 'sport', stats: { engine: 4, protection: 1, life: 2 } },
};
export const GLB_ONLY_IDS = Object.keys(GLB_ONLY);
