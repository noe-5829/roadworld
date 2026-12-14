// Forme naturelle du monde : relief, climat, biomes. Fonctions pures de (x, z), en mètres. Source : la carte de Goofy (voir relief.js).
import { LIFT, mountainRise, BW, ss, mixv, baseHeight, reliefHeight, mountainMass, biomeWeights, dominant, B_TUNDRA, B_TAIGA, B_PLAINS, B_FOREST, B_JUNGLE, B_SAVANNA, B_DESERT, B_BADLANDS, B_SWAMP, B_BIRCH } from './relief.js';

export const SEA = 0;                       // niveau de l'eau (m)
export const BIOMES = ['ocean', 'beach', 'plains', 'forest', 'birch', 'taiga', 'desert', 'savanna', 'jungle', 'snow', 'badlands', 'swamp'];
export const BIOME_FR = { ocean: 'Lac', beach: 'Plage', plains: 'Plaine', forest: 'Forêt', birch: 'Bois de bouleaux', taiga: 'Taïga', desert: 'Désert', savanna: 'Savane', jungle: 'Jungle', snow: 'Neige', badlands: 'Badlands', swamp: 'Marais' };
const NAME = [];                            // indice de biome de Goofy → nom
NAME[B_TUNDRA] = 'snow'; NAME[B_TAIGA] = 'taiga'; NAME[B_PLAINS] = 'plains'; NAME[B_FOREST] = 'forest'; NAME[B_JUNGLE] = 'jungle';
NAME[B_SAVANNA] = 'savanna'; NAME[B_DESERT] = 'desert'; NAME[B_BADLANDS] = 'badlands'; NAME[B_SWAMP] = 'swamp'; NAME[B_BIRCH] = 'birch';

/** Relief naturel (sans routes ni villes). */
export const naturalHeight = reliefHeight;

/** Hauteur « de route » : relief très doux, jamais sous 1,4 m. Les routes suivent cette courbe. */
export function smoothHeight(x, z) { return Math.max(1.4, baseHeight(x, z) * 0.85 + 1.5) + mountainRise(x, z); }   // + la montée des massifs : la route les franchit en douceur

/** Les routes existent PARTOUT et sont continues (elles montent sur les massifs, traversent les lacs sur une digue). */
export function roadAllowed() { return 1; }
/** 1 sur terrain plat et sec (villes, villages, tremplins, trains, monuments), 0 en montagne et sur les lacs. */
export function flatLand(x, z) { return (1 - mountainMass(x, z)) * ss(3, 8, baseHeight(x, z)); }

/** Altitude à partir de laquelle la neige couvre le sol (plus bas dans les biomes froids) ; BW doit être à jour. */
export const snowLine = () => mixv(96, 26, BW[B_TUNDRA] + BW[B_TAIGA]) + LIFT;

/** Biome (nom) selon la hauteur h. */
export function biomeAt(x, z, h) {
  if (h < SEA - 0.2) return 'ocean';
  biomeWeights(x, z);
  if (h < SEA + 2.5 && dominant() !== B_SWAMP) return 'beach';           // une rive de marais reste « Marais »
  if (h > snowLine() + 6) return 'snow';
  return NAME[dominant()];
}
export { biomeWeights };
