// Modèles qui n'existent QU'avec les packs Kenney / Quaternius (mission 4, 2e passage) : pas de version « blocs ».
// Tant que le .glb n'est pas chargé, ou en style 'voxel', on retombe sur le modèle en code de `base` (silhouette voisine).
export const GLB_ONLY = {
  suv_luxe: { name: 'SUV de luxe', rarity: 'epic', kind: 'car', base: 'suv', stats: { engine: 4, protection: 4, life: 4 }, handling: { speed: 1.02, accel: 1, steer: 0.95, grip: 1, mass: 1.4 } },
  livraison: { name: 'Camion de livraison', rarity: 'common', kind: 'car', base: 'van', stats: { engine: 2, protection: 3, life: 3 } },
  plateau: { name: 'Camionnette plateau', rarity: 'common', kind: 'car', base: 'pickup', stats: { engine: 2, protection: 3, life: 3 } },
  camion_ordures: { name: 'Camion-poubelle', rarity: 'rare', kind: 'car', base: 'truck', stats: { engine: 2, protection: 4, life: 5 }, handling: { speed: 0.72, accel: 0.55, steer: 0.7, grip: 0.8, mass: 3.2 } },
  bolide_futur: { name: 'Bolide du futur', rarity: 'legendary', kind: 'car', base: 'sport', stats: { engine: 5, protection: 1, life: 1 }, handling: { speed: 1.32, accel: 1.35, steer: 1.2, grip: 1.25, mass: 0.5 } },
  tracteur_police: { name: 'Tracteur de la police', rarity: 'rare', kind: 'car', base: 'police_patrol', police: true, siren: true, stats: { engine: 1, protection: 3, life: 4 }, handling: { speed: 0.55, accel: 0.55, steer: 0.9, grip: 1, mass: 2.4 } },
  berline_b: { name: 'Berline familiale', rarity: 'common', kind: 'car', base: 'sedan', stats: { engine: 3, protection: 2, life: 2 } },
  berline_c: { name: 'Berline classique', rarity: 'common', kind: 'car', base: 'sedan', stats: { engine: 3, protection: 2, life: 2 } },
  coupe: { name: 'Coupé', rarity: 'rare', kind: 'car', base: 'sport', stats: { engine: 4, protection: 1, life: 2 } },
  sport_b: { name: 'Sportive orange', rarity: 'rare', kind: 'car', base: 'sport', color: 0xe8793a, stats: { engine: 5, protection: 1, life: 1 } },
};
export const GLB_ONLY_IDS = Object.keys(GLB_ONLY);
