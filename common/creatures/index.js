// API publique de common/creatures (mission 11). Les autres dossiers n'importent QUE ce fichier.
//   createCreature(type, { style:'lowpoly'|'voxel', variant, scale })  → créature animée (group, play, update…)
//   spawnForBiome(biome, context)                                       → ce qui apparaît dans le biome (créatures prêtes)
//   createCrowdSet / createCrowd                                        → foules INSTANCIÉES (budget M1)
//   createAmbientLife(...)                                              → oiseaux et poissons d'ambiance (Libre)
// Module indépendant des jeux : une seule dépendance, ../render/index.js (lot de pièces rigides, agent 9) ; ni core, ni vehicles, ni fx ; pas de son, pas de réseau, pas de fichier à charger.
// Voir AGENT.md pour les détails et la consommation attendue.
import { listCreatures as listAll } from './registry.js';
import { resolveBiome } from './biomes.js';

export { createCreature, disposeCreatureCaches, bakedModels } from './creature.js';
export { spawnForBiome, planSpawn, monsterChance, spiderChance, explainChance, createBiomeTracker, createRng } from './spawn.js';
export { createCrowd, createCrowdSet } from './crowd.js';
export { createWildlife, BEHAVIOUR } from './wildlife.js';
export { LIBRARY, loadLibrary, isLoaded, libraryInfo, loadedCount, disposeLibrary } from './glb.js';
export { createCombat, buildZones, zoneWorld } from './combat.js';
export { createGore } from './gore.js';
export { createThreats, AI } from './threats.js';
export { createAmbientLife, AMBIENT_BIRDS, AMBIENT_INSECTS } from './ambient.js';
export { BIOMES, TUNING, resolveBiome, setBiomeAlias } from './biomes.js';
export { resolveType } from './registry.js';

/** Fiches des créatures { id, name, kind, biomes, variants }. Filtres : { biome (id ou nom français), kind: 'animal'|'spider'|'monster' }. */
export function listCreatures(filter) {
  const f = Object.assign({}, filter);
  if (f.biome !== undefined) f.biome = resolveBiome(f.biome) || '?';
  return listAll(f);
}
/** Les identifiants des biomes gérés, dans l'ordre : taïga, bouleaux, désert, plaine, montagne, ville. */
export const BIOME_IDS = ['taiga', 'birch', 'desert', 'plains', 'mountain', 'city'];
