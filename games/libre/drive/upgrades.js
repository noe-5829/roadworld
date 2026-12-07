// Boutique d'améliorations de Libre : quatre pièces, trois niveaux chacune, payées avec l'argent gagné (distance de route, longueur des sauts, tricks).
// Les effets sont appliqués à la voiture par drive/car.js ; ici seulement les fiches, les prix et la sauvegarde (clé « upgrades »).
export const MAX_LEVEL = 3;
export const UPGRADES = {
  tires:  { name: 'Pneus neige', desc: 'Plus de tenue et de vitesse sur la neige, le sable et l’herbe.', price: [120, 300, 650] },
  susp:   { name: 'Suspension', desc: 'Réceptions plus douces : moins de dégâts, atterrissages parfaits plus faciles.', price: [150, 380, 800] },
  engine: { name: 'Moteur', desc: 'Accélération et vitesse maximale en hausse.', price: [200, 500, 1100] },
  boost:  { name: 'Boost', desc: 'Le turbo (Maj) et les plaques de vitesse poussent plus fort et plus longtemps.', price: [100, 260, 560] },
};
export const ORDER = ['tires', 'susp', 'engine', 'boost'];

export function loadUpgrades(save) {
  const raw = save.get('upgrades', {}) || {}, o = {};
  for (const k of ORDER) o[k] = Math.max(0, Math.min(MAX_LEVEL, raw[k] | 0));
  return o;
}
/** Prix du niveau suivant, ou null si au maximum. */
export const nextPrice = (k, lvl) => (lvl >= MAX_LEVEL ? null : UPGRADES[k].price[lvl]);
