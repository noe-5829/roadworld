// API publique de common/vehicles (contrat §8). Les autres dossiers n'importent QUE ce fichier.
//   createVehicle(ctx, { model, style, color, physics, hp, detail, halos, world }) → véhicule jouable (voir AGENT.md)
//   listVehicles() → fiches du catalogue (garage) · vehicleInfo(id) · createTrafficPicker({ player }) → trafic jamais semblable au joueur
//   makeFir(ctx) → le sapin à suspendre au rétroviseur : vehicle.interior.hang(makeFir(ctx))
//   preloadVehicles(ctx, ids|'all', onProgress) → charge UNE fois les modèles Kenney/Quaternius (style lowpoly) ; sinon le modèle en code sert de secours
import { REGULAR_IDS } from './catalog.js';
import { ORIGINAL_IDS } from './catalog-voxel.js';
import { ALL, MODEL_IDS, resolveSpec } from './build.js';
import { GLB_ENTRIES } from './glb.js';
import { EVOLUTION } from './catalog-evo.js';
export { createVehicle } from './vehicle.js';
export { createTrafficPicker, TRAFFIC_COLORS, similarColor } from './traffic.js';
export { makeFir } from './interior.js';
export { vehicleCollisions } from './collisions.js';
export { weaponSystem, WEAPON_TYPES, WEAPON_STATS, DEFAULT_SLOT } from './weapons.js';
export { preloadVehicles, hasGlb, GLB_ENTRIES } from './glb.js';
export { PRESETS } from './physics.js';
export { MODEL_IDS, REGULAR_IDS, ORIGINAL_IDS };
export { default as manifest } from './manifest.js';

/** Fiche d'un modèle : { id, name, rarity, kind, defaultStyle, color, stats:{engine,protection,life}, police, siren }. */
export function vehicleInfo(id, tier = 0) {
  const s = resolveSpec(id, tier);
  return { id, name: s.name, rarity: s.rarity || 'common', kind: s.kind || 'car', glb: !!GLB_ENTRIES[id], defaultStyle: ORIGINAL_IDS.includes(id) ? 'voxel' : 'lowpoly', color: s.color, stats: { ...(s.stats || {}) }, police: !!s.police, siren: !!s.siren, original: ORIGINAL_IDS.includes(id), tier: s.tier ?? 0, tiers: EVOLUTION[id] ? EVOLUTION[id].tiers.map((t, i) => ({ tier: i, name: t.tierName, color: t.color ?? ALL[t.base]?.color, stats: t.stats })) : undefined };
}
export function listVehicles() { return MODEL_IDS.map(vehicleInfo); }
export { createArsenal } from './arsenal.js';
export { staticVehicle } from './glb.js';
