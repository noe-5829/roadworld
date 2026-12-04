// Caractéristiques des modèles qui ne sont pas dans le garage (police, armée, trafic).
import { VEHICLES } from './vehicles.js';
const STOCK = {
  patrol:       { vmax: 36, acc: 26, turn: 2.6, grip: 5.0, mass: 1500, hp: 90, name: 'Voiture de patrouille', reward: 350, paint: 0xf4f2e9 },
  intercepteur: { vmax: 47, acc: 34, turn: 2.8, grip: 4.8, mass: 1700, hp: 140, name: 'Intercepteur', reward: 700, paint: 0x23242a },
  fourgon_gign: { vmax: 33, acc: 22, turn: 2.0, grip: 4.6, mass: 3200, hp: 300, name: "Fourgon d'intervention", reward: 1400, paint: 0x2d3138 },
  blinde:       { vmax: 30, acc: 20, turn: 1.7, grip: 5.4, mass: 9000, hp: 620, name: 'Blindé Rempart', reward: 3200, paint: 0x4a5a6a },
  camion_armee: { vmax: 27, acc: 16, turn: 1.5, grip: 5.0, mass: 8000, hp: 360, name: "Camion de l'armée", reward: 2400, paint: 0x5d6b3a },
  char:         { vmax: 21, acc: 14, turn: 1.3, grip: 7, mass: 20000, hp: 700, name: "Char d'assaut", reward: 6000, paint: 0x5d6b3a },
  helico:       { vmax: 36, acc: 18, turn: 2.0, grip: 1, mass: 1200, hp: 130, name: 'Hélicoptère', reward: 2600, paint: 0x23242a },
};
export function specFor(model) {
  const v = VEHICLES.find((x) => x.model === model);
  return v || STOCK[model] || VEHICLES[1];
}
export const stockOf = (model) => STOCK[model];
// véhicules du trafic civil : modèle → poids d'apparition selon le biome
export const CIVIL_MODELS = ['citadine', 'berline', 'taxi', 'fourgon', 'pickup', 'coupe', 'suv', 'benne', 'bus', 'tracteur', 'limo', 'buggy'];
export const CIVIL_PAINTS = [0xe26858, 0x57b8f5, 0x61b15b, 0xfad24c, 0xf4f2e9, 0x9aa5a0, 0xf08a2b, 0x7657c6, 0x4ca983, 0xac1f1d, 0x23242a, 0xe8d9b5];
