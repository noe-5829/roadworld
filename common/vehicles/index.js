// API publique de common/vehicles (contrat §8). Les autres dossiers n'importent QUE ce fichier.
//   createVehicle(ctx, { model, style, color, physics, hp, detail, halos, world }) → véhicule jouable (voir AGENT.md)
//   listVehicles() → fiches du catalogue (garage) · vehicleInfo(id) · createTrafficPicker({ player }) → trafic jamais semblable au joueur
//   makeFir(ctx) → le sapin à suspendre au rétroviseur : vehicle.interior.hang(makeFir(ctx))
import { REGULAR_IDS } from './catalog.js';
import { ORIGINAL_IDS } from './catalog-voxel.js';
import { ALL, MODEL_IDS, resolveSpec } from './build.js';
export { createVehicle } from './vehicle.js';
export { createTrafficPicker, TRAFFIC_COLORS, similarColor } from './traffic.js';
export { makeFir } from './interior.js';
export { PRESETS } from './physics.js';
export { MODEL_IDS, REGULAR_IDS, ORIGINAL_IDS };
export { default as manifest } from './manifest.js';

/** Fiche d'un modèle : { id, name, rarity, kind, defaultStyle, color, stats:{engine,protection,life}, police, siren }. */
export function vehicleInfo(id) {
  const s = resolveSpec(id);
  return { id, name: s.name, rarity: s.rarity || 'common', kind: s.kind || 'car', defaultStyle: ORIGINAL_IDS.includes(id) ? 'voxel' : 'lowpoly', color: s.color, stats: { ...(s.stats || {}) }, police: !!s.police, siren: !!s.siren, original: ORIGINAL_IDS.includes(id) };
}
export function listVehicles() { return MODEL_IDS.map(vehicleInfo); }
