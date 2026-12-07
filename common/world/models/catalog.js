// Modèles GLB du monde commun (Kenney, CC0) : dossier, échelle (les modèles mesurent ~1 unité = une tuile ; 1 tuile de route = 10 m) et rôle.
// Les trois familles regardent vers +Z. Les ids sont « dossier/nom » ; les fichiers sont dans assets/models/.
export const TILE = 10;                                   // une tuile de route / une maison Kenney ≈ 10 m dans le monde commun

const R = (n, s = TILE) => ['roads', n, s], B = (n, s = TILE) => ['buildings', n, s], N = (n, s) => ['nature', n, s];

/** nom court → [dossier, fichier, échelle] */
export const MODELS = {
  // routes
  straight: R('road-straight'), crossroad: R('road-crossroad'), bend: R('road-bend'), tee: R('road-intersection'), crossing: R('road-crossing'),
  endcap: R('road-end'), lamp: R('light-square'), lampDouble: R('light-square-double'), trafficLight: R('traffic-light'),
  stopSign: R('road-sign-stop'), streetSign: R('road-sign-street'), pole: R('electricity-pole-single'),
  // maisons et jardins
  house_a: B('building-type-a'), house_b: B('building-type-b'), house_c: B('building-type-c'), house_d: B('building-type-d'), house_e: B('building-type-e'),
  house_f: B('building-type-f'), house_g: B('building-type-g'), house_h: B('building-type-h'), house_i: B('building-type-i'), house_j: B('building-type-j'),
  house_k: B('building-type-k'), house_l: B('building-type-l'), house_m: B('building-type-m'), house_n: B('building-type-n'), house_o: B('building-type-o'),
  house_p: B('building-type-p'), house_q: B('building-type-q'), house_r: B('building-type-r'), house_s: B('building-type-s'), house_t: B('building-type-t'),
  house_u: B('building-type-u'),
  fence: B('fence'), fenceLow: B('fence-low'), planter: B('planter'), driveway: B('driveway-short'), path: B('path-short'),
  gardenTree: B('tree-large'), gardenTreeSmall: B('tree-small'),
  // nature
  oak: N('tree_oak', 5), oakDark: N('tree_oak_dark', 5), fall: N('tree_oak_fall', 5), tree: N('tree_default', 5), treeDark: N('tree_default_dark', 5),
  treeTall: N('tree_tall', 5), treeFat: N('tree_fat', 5), treeThin: N('tree_thin', 5), simple: N('tree_simple', 5),
  pineA: N('tree_pineTallA', 5), pineB: N('tree_pineTallB', 5), pineC: N('tree_pineTallC', 5), pineRound: N('tree_pineRoundA', 5), pineRoundB: N('tree_pineRoundC', 5),
  pineSmall: N('tree_pineSmallA', 5), palm: N('tree_palm', 5), palmTall: N('tree_palmTall', 5), plateau: N('tree_plateau', 5),
  bush: N('plant_bush', 5), bushLarge: N('plant_bushLarge', 5), bushSmall: N('plant_bushSmall', 5), bushDetailed: N('plant_bushDetailed', 5),
  rockL_a: N('rock_largeA', 5), rockL_b: N('rock_largeB', 5), rockL_c: N('rock_largeC', 5), rockT_a: N('rock_tallA', 5), rockT_b: N('rock_tallB', 5),
  rockS_a: N('rock_smallA', 5), rockS_b: N('rock_smallB', 5), stoneL: N('stone_largeA', 5), stoneS: N('stone_smallA', 5),
  cactus: N('cactus_tall', 5), cactusShort: N('cactus_short', 5), grass: N('grass_large', 4), flowerR: N('flower_redA', 3), flowerY: N('flower_yellowA', 3), flowerP: N('flower_purpleA', 3),
  log: N('log', 5), stump: N('stump_old', 5), mushroom: N('mushroom_redGroup', 4),
};
export const HOUSES = 'abcdefghijklmnopqrstu'.split('').map((c) => 'house_' + c);
