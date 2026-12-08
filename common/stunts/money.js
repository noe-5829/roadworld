// Calcul de l'argent (fonctions pures, sans état) : plus le saut est long et plus il y a de tricks, plus on gagne.
// Les résultats sont des nombres bruts : le tracker applique le multiplicateur et arrondit.

/** Argent d'un saut : longueur (courbe croissante : un saut deux fois plus long rapporte plus du double), temps en l'air, hauteur. */
export function jumpReward(cfg, { distance = 0, airTime = 0, height = 0 }) {
  return jumpRewardRaw(cfg, distance, airTime, height);
}
/** Même calcul sans objet en argument (le tracker l'appelle à chaque image : aucune allocation). */
export function jumpRewardRaw(cfg, distance, airTime, height) {
  const m = cfg.money;
  return Math.pow(Math.max(0, distance), m.jumpExponent) * m.jumpPerMeter + Math.max(0, airTime) * m.airPerSecond + Math.max(0, height) * m.heightPerMeter;
}

/** Argent des tricks : points × bonus d'enchaînement × tarif du jeu. */
export function trickReward(cfg, points, comboMult = 1) {
  return Math.max(0, points) * comboMult * cfg.money.trickPerPoint;
}

/** Argent de la route : mètres parcourus × tarif du jeu. */
export function roadReward(cfg, meters) {
  return Math.max(0, meters) * cfg.money.roadPerMeter;
}

/** Bonus d'enchaînement : 1 pour un seul type de trick, +comboStep par type de plus. */
export function comboMultiplier(cfg, distinctTypes) {
  return distinctTypes > 1 ? 1 + cfg.tricks.comboStep * (distinctTypes - 1) : 1;
}
