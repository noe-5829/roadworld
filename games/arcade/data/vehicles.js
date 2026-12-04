// Catalogue des véhicules du joueur (noms et dessins originaux). Ajouter un véhicule = ajouter une ligne ici
// + un modèle dans gfx/models.js. Unités : m/s (×3,6 = km/h), PV, kg (masse relative).
// vmax = vitesse max · acc = accélération · turn = braquage (rad/s) · grip = adhérence latérale (plus haut = moins de dérapage)
export const RARITIES = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_NAME = { common: 'Commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire' };
export const RARITY_PRICE = { common: 600, rare: 3500, epic: 14000, legendary: 45000 };

export const VEHICLES = [
  { id: 'citadine', name: 'Cube-Citadine', rarity: 'common', model: 'citadine', paint: 0xe26858, price: 0, hp: 80, vmax: 30, acc: 24, turn: 2.6, grip: 5.5, mass: 900 },
  { id: 'berline', name: 'Berline Familiale', rarity: 'common', model: 'berline', paint: 0x57b8f5, price: 600, hp: 100, vmax: 32, acc: 22, turn: 2.3, grip: 5.2, mass: 1300 },
  { id: 'taxi', name: 'Taxi Citron', rarity: 'common', model: 'taxi', paint: 0xfad24c, price: 800, hp: 95, vmax: 34, acc: 25, turn: 2.4, grip: 5.0, mass: 1300 },
  { id: 'fourgon', name: 'Fourgonnette Livreur', rarity: 'common', model: 'fourgon', paint: 0xf4f2e9, price: 900, hp: 140, vmax: 28, acc: 17, turn: 2.0, grip: 4.6, mass: 1900 },
  { id: 'tracteur', name: 'Tracteur Moisson', rarity: 'common', model: 'tracteur', paint: 0x61b15b, price: 1200, hp: 230, vmax: 17, acc: 12, turn: 1.8, grip: 6.5, mass: 2800, crush: 0.5 },
  { id: 'pickup', name: 'Pick-up Cabot', rarity: 'rare', model: 'pickup', paint: 0xac1f1d, price: 3500, hp: 170, vmax: 35, acc: 24, turn: 2.2, grip: 4.8, mass: 2100 },
  { id: 'buggy', name: 'Buggy des Dunes', rarity: 'rare', model: 'buggy', paint: 0xf08a2b, price: 4000, hp: 95, vmax: 39, acc: 30, turn: 2.9, grip: 4.2, mass: 800, jump: 1.25 },
  { id: 'coupe', name: 'Coupé Sprint', rarity: 'rare', model: 'coupe', paint: 0x4a6cf0, price: 4500, hp: 90, vmax: 43, acc: 30, turn: 2.6, grip: 4.6, mass: 1100 },
  { id: 'benne', name: 'Camion-Benne', rarity: 'rare', model: 'benne', paint: 0xfad24c, price: 5200, hp: 320, vmax: 25, acc: 14, turn: 1.5, grip: 4.4, mass: 6500, crush: 0.7 },
  { id: 'suv', name: '4x4 Mammouth', rarity: 'epic', model: 'suv', paint: 0x2e6b4f, price: 14000, hp: 240, vmax: 37, acc: 27, turn: 2.2, grip: 5.0, mass: 2600, crush: 0.3 },
  { id: 'dragster', name: 'Dragster Éclair', rarity: 'epic', model: 'dragster', paint: 0xe24b4b, price: 16000, hp: 70, vmax: 58, acc: 42, turn: 1.7, grip: 3.6, mass: 900, nitro: 1.8 },
  { id: 'bus', name: 'Bus Ligne 7', rarity: 'epic', model: 'bus', paint: 0xf08a2b, price: 15000, hp: 420, vmax: 24, acc: 13, turn: 1.3, grip: 4.2, mass: 9000, crush: 0.8 },
  { id: 'limo', name: 'Limousine Palace', rarity: 'epic', model: 'limo', paint: 0x23242a, price: 17000, hp: 180, vmax: 36, acc: 21, turn: 1.5, grip: 4.2, mass: 2800, cashMul: 1.15 },
  { id: 'char', name: 'Char Pachyderme', rarity: 'legendary', model: 'char', paint: 0x6b7a3f, price: 48000, hp: 650, vmax: 21, acc: 14, turn: 1.3, grip: 7, mass: 20000, crush: 1.0, armed: 'shell' },
  { id: 'monstre', name: 'Camion Monstre', rarity: 'legendary', model: 'monstre', paint: 0x7657c6, price: 52000, hp: 460, vmax: 31, acc: 22, turn: 1.7, grip: 4.4, mass: 7000, crush: 1.0, jump: 1.2 },
  { id: 'bolide', name: 'Bolide Comète', rarity: 'legendary', model: 'bolide', paint: 0x47d6fd, price: 58000, hp: 120, vmax: 64, acc: 46, turn: 2.4, grip: 4.0, mass: 1000, nitro: 1.7 },
  // véhicules secrets : seulement par easter eggs (egg = id de l'œuf)
  { id: 'ovni', name: 'Soucoupe Zog', rarity: 'legendary', model: 'ovni', paint: 0x8fe4c2, price: null, egg: 'ufo', hp: 260, vmax: 40, acc: 30, turn: 2.8, grip: 3.0, mass: 1200, jump: 1.8 },
  { id: 'canard', name: 'Canard à Pédales', rarity: 'epic', model: 'canard', paint: 0xfad24c, price: null, egg: 'duck', hp: 140, vmax: 30, acc: 24, turn: 2.8, grip: 5.0, mass: 1000 },
  { id: 'caddie', name: 'Caddie Turbo', rarity: 'rare', model: 'caddie', paint: 0xc9ced4, price: null, egg: 'cart', hp: 50, vmax: 45, acc: 40, turn: 3.4, grip: 3.2, mass: 300, nitro: 1.6 },
];
export const VEHICLE_BY_ID = Object.fromEntries(VEHICLES.map((v) => [v.id, v]));

/** Stats 0–1 pour les fiches (moteur, protection, vie) avec niveau d'amélioration lvl (0–5). */
export function statsOf(v, lvl = 0) {
  const k = 1 + lvl * 0.08, kh = 1 + lvl * 0.12;
  return {
    engine: Math.min(1, (v.vmax * k) / 66 * 0.6 + (v.acc * k) / 48 * 0.4),
    armor: Math.min(1, Math.log10(v.mass) / 4.4),
    health: Math.min(1, (v.hp * kh) / 700),
  };
}
export const UPGRADE_MAX = 5;
export const upgradePrice = (v, lvl) => Math.round(((v.price == null ? 20000 : v.price) * 0.12 + 400) * (lvl + 1));
