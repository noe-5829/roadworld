// Catalogue du garage d'Arcade : construit à partir de la gamme du module common/vehicles (style « voxel », physique « arcade »).
// Ajouter un véhicule jouable = rien à faire si le module l'ajoute ; pour en cacher ou en réserver un aux easter eggs : EXCLUDE / SECRET.
import { listVehicles } from '../../../common/vehicles/index.js';

export const RARITIES = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_NAME = { common: 'Commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
export const RARITY_PRICE = { common: 700, rare: 3800, epic: 14500, legendary: 46000 };

// réservés à la police / l'armée : pas dans le garage
const EXCLUDE = new Set(['police_patrol', 'police_interceptor', 'police_swat', 'heli_police', 'camion_militaire', 'ambulance']);
// seulement par easter egg : véhicule → identifiant de l'œuf
const SECRET = { monster: 'ufo', glacier: 'duck', kart: 'cart' };
// armed : 'shell' = obus (appui), 'flame' = jet de feu (maintenu) · crush = écrase / résiste mieux (0–1) · cashMul = bonus d'argent
const EXTRA = { char: { armed: 'shell', crush: 1 }, camion_pompiers: { armed: 'flame', crush: 0.6 }, limousine: { cashMul: 1.15 }, bulldozer: { crush: 1 }, monster: { crush: 1 },
  bus: { crush: 0.7 }, truck: { crush: 0.6 }, blinde: { crush: 0.8 }, citerne: { crush: 0.4 }, tracteur: { crush: 0.4 }, suv: { crush: 0.3 }, camion_militaire: { crush: 0.6 } };

export const VEHICLES = listVehicles().filter((v) => !EXCLUDE.has(v.id)).map((v) => ({
  id: v.id, model: v.id, name: v.name, rarity: v.rarity, paint: v.color, kind: v.kind, stats: v.stats,
  price: v.id === 'compact' ? 0 : SECRET[v.id] ? null : RARITY_PRICE[v.rarity] || 700, egg: SECRET[v.id],
  ...(EXTRA[v.id] || {}),
}));
VEHICLES.sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || (a.price || 1e9) - (b.price || 1e9));
export const VEHICLE_BY_ID = Object.fromEntries(VEHICLES.map((v) => [v.id, v]));
export const START_VEHICLE = 'compact';

/** Stats 0–1 pour les fiches (moteur, protection, vie) avec niveau d'amélioration lvl (0–5). */
export function statsOf(v, lvl = 0) {
  const k = 1 + lvl * 0.06, kh = 1 + lvl * 0.12;
  return { engine: Math.min(1, (v.stats.engine / 5) * k), armor: Math.min(1, (v.stats.protection / 5) * (1 + lvl * 0.04)), health: Math.min(1, (v.stats.life / 5) * kh) };
}
export const UPGRADE_MAX = 5;
export const upgradePrice = (v, lvl) => Math.round(((v.price == null ? 20000 : v.price) * 0.12 + 400) * (lvl + 1));
