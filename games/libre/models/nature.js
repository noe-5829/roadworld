// Remplace les arbres, buissons, rochers et cactus construits en code par les modèles GLB « nature » (quand ils sont chargés).
// Même forme que vegetation/templates.js : T[espèce] = [3 variantes] avec r (rayon de collision) et h (hauteur).
const MAP = {
  oak: ['oak', 'oakDark', 'tree'], birch: ['treeTall', 'treeThin', 'simple'], pine: ['pineA', 'pineB', 'pineC'],
  snowpine: ['pineRound', 'pineRoundB', 'pineSmall'], acacia: ['plateau', 'treeFat', 'tree'], jungle: ['treeDark', 'oakDark', 'treeFat'],
  palm: ['palm', 'palmTall', 'palm'], cactus: ['cactus', 'cactusShort', 'cactus'], bush: ['bush', 'bushLarge', 'bushDetailed'],
  drybush: ['grass', 'bushSmall', 'grass'], rock: ['rockL_a', 'rockL_b', 'rockT_a'],
};
const TRUNK = { oak: 0.5, birch: 0.4, pine: 0.4, snowpine: 0.4, acacia: 0.5, jungle: 0.5, palm: 0.35, cactus: 0.5, bush: 0, drybush: 0, rock: 1 };

/** Modifie T en place ; une espèce dont les modèles manquent garde sa version en code. */
export function applyNature(T, models) {
  for (const [sp, names] of Object.entries(MAP)) {
    const list = names.map((n) => models.get(n));
    if (list.some((t) => !t)) continue;
    T[sp] = list.map((t) => ({ ...t, r: sp === 'rock' ? Math.min(t.w, t.d) * 0.35 : TRUNK[sp], h: t.h }));
  }
}
