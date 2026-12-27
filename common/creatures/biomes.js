// Biomes gérés par le module : faune, monstre du biome et paramètres de sa chance d'apparition.
// Réglages en un seul endroit : on change un nombre ici, pas dans le code de spawn.js.
//   animals : [type, poids, [taille min du groupe, taille max]]
//   base    : chance de base (0–1) qu'un monstre apparaisse pendant UNE traversée du biome
//   timeBias: > 0 préfère la nuit, < 0 préfère le jour (−1 … 1)
//   dino    : monstre alternatif (dinosaure de la bibliothèque), utilisé quand le jeu passe dinos:true ; mêmes chances que `monster`
//   spiderBase : chance de base de l'araignée géante (si aucun monstre n'est apparu)
export const BIOMES = {
  taiga: { label: 'Taïga', animals: [['deer', 3, [1, 4]], ['wolf', 2, [1, 3]]], monster: 'wendigo', dino: 'lib_trex', base: 0.16, timeBias: 0.7, spiderBase: 0.05 },
  birch: { label: 'Forêt de bouleaux', animals: [['hare', 3, [1, 3]], ['fox', 2, [1, 2]]], monster: 'cursed_birch', dino: 'lib_raptor', base: 0.14, timeBias: 0.5, spiderBase: 0.07 },
  desert: { label: 'Désert', animals: [['lizard', 3, [1, 3]], ['scorpion', 2, [1, 3]]], monster: 'sand_colossus', dino: 'lib_stegosaurus', base: 0.15, timeBias: -0.6, spiderBase: 0.05 },
  plains: { label: 'Plaine', animals: [['cow', 3, [2, 4]], ['sheep', 3, [3, 6]]], monster: 'mutant_cow', dino: 'lib_triceratops', base: 0.12, timeBias: -0.2, spiderBase: 0.03 },
  mountain: { label: 'Montagne', animals: [['ibex', 3, [1, 3]], ['dahu', 2, [1, 2]]], monster: 'rock_troll', dino: 'lib_apatosaurus', base: 0.18, timeBias: 0.3, spiderBase: 0.07 },
  city: { label: 'Ville', animals: [['dog', 2, [1, 3]], ['pigeon', 4, [3, 7]]], monster: 'rat_king', base: 0.12, timeBias: 0.8, spiderBase: 0.04 },
};

/** Réglages communs de la chance d'apparition (surchargeables : context.tuning). */
export const TUNING = {
  // rencontre rare (« alpha ») : part des monstres tirés au sort qui sont un grand spécimen unique, et ce qu'il a de plus
  rareChance: 0.07, rareScale: 1.45, rareHp: 2.5, rareReward: 4,
  maxChance: 0.8,          // plafond absolu
  timeStrength: 0.8,       // amplitude du facteur « heure » (×(1 ± 0,8 × timeBias))
  speedRef: 30,            // vitesse (m/s) à partir de laquelle le facteur vitesse est à son niveau « normal »
  speedGain: 0.5,          // +50 % à speedRef, plafonné à 1,5 × speedRef
  researchGain: 0.12,      // +12 % par niveau de recherche (0–6) → +72 % au maximum
  difficultyGain: 0.8,     // +80 % à difficulté 1
  moneyGain: 0.25,         // +25 % à moneyRef (échelle logarithmique)
  moneyRef: 1e7,
  extraThreats: 2,         // menaces en plus par unité de difficulté, si le jeu autorise maxThreats > 1
};

const ALIASES = {
  taiga: 'taiga', birch: 'birch', bouleaux: 'birch', foret_de_bouleaux: 'birch', birch_forest: 'birch',
  desert: 'desert', plains: 'plains', plain: 'plains', plaine: 'plains', plaines: 'plains', grassland: 'plains',
  mountain: 'mountain', mountains: 'mountain', montagne: 'mountain', montagnes: 'mountain',
  city: 'city', ville: 'city', town: 'city', urban: 'city',
  // biomes de common/world (shape.js) rattachés aux six biomes du module ; ocean, beach, jungle, swamp : pas de faune
  snow: 'mountain', badlands: 'desert', forest: 'birch', savanna: 'plains',
};
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Id canonique d'un biome (id, nom français, alias) ou null si le module ne gère pas ce biome. */
export function resolveBiome(name) {
  if (name === undefined || name === null) return null;
  return ALIASES[norm(name)] || null;
}
/** Associe un biome du jeu à un biome du module (ex. setBiomeAlias('snow', 'taiga')) sans modifier ce dossier. */
export function setBiomeAlias(name, biomeId) {
  if (!BIOMES[biomeId]) throw new Error('setBiomeAlias : biome inconnu « ' + biomeId + ' »');
  ALIASES[norm(name)] = biomeId;
}
