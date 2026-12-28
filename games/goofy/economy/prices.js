// Tous les prix et paliers de Chaos Road au même endroit (economy-2/3, player/weapons et tools/simu-progression.mjs les lisent ici).
// Réglage du 23 déc. (décision du chef) : 1re amélioration après 3 à 5 min, un nouveau véhicule toutes les 10 à 15 min, le plus cher après 3 à 4 h,
// pour un gain de référence d'environ 2 000 $/min au niveau 1. Vérifie avec : node games/goofy/tools/simu-progression.mjs
export const LEVEL_AT = [0, 400, 1200, 3000, 7000, 15000, 32000, 70000, 150000, 320000];   // points cumulés pour le niveau 1, 2, 3…
export const rewardK = l => 1 + 0.12 * (l - 1);                                            // les récompenses montent avec le niveau
export const STEP_MAX = 8;
// La 1re est moins chère (robot joueur du 28 déc. : ≈ 1 400 $/min en début de partie, donc ≈ 4 min) ; les suivantes ne changent pas.
export const stepCost = n => n === 0 ? 6000 : Math.round(8000 * Math.pow(1.4, n) / 500) * 500;   // 6 000, 11 000, 15 500 … 84 500
export const TIER_PRICE = { common: 12500, rare: 15500, epic: 19500, mythic: 23000, legendary: 26000 };   // × (0,6 + somme des fiches / 10)
export const TIER_LEVEL = { common: 1, rare: 3, epic: 5, mythic: 7, legendary: 9 };
const sum = f => f.stats.engine + f.stats.protection + f.stats.life;
// Le catalogue (common/vehicles) ne connaît que 4 raretés : ces « légendaires » sont les mythiques de Chaos Road, tant qu'il ne dit pas `mythic` lui-même.
export const MYTHIC_IDS = ['heli_police', 'char', 'bolide'];
export const tierIdOf = f => f.rarity === 'legendary' && MYTHIC_IDS.includes(f.id) ? 'mythic' : (TIER_PRICE[f.rarity] ? f.rarity : 'common');
export const vehiclePrice = f => Math.round(TIER_PRICE[tierIdOf(f)] * (0.6 + sum(f) / 10) / 500) * 500;
export const EQUIP_PRICE = { armor: 10000, engine: 30000, cannon: 60000, lev: 250000, mg: 20000, rocket: 45000 };   // lev = Bolide X
// Récompense de base de chaque dinosaure (× rewardK du niveau) : plus il est gros et solide, plus il paie.
export const DINO_REWARD = { lib_raptor: 600, lib_para: 800, lib_triceratops: 1500, lib_stegosaurus: 1600, lib_trex: 2500, lib_apatosaurus: 4000 };
