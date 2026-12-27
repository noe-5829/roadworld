// Police de Chaos Road : les données (étoiles, effectifs, véhicules, tenues). Aucune logique ici.
import { LOOK_COP, LOOK_SWAT } from '../people/people.js';

export const STAR_AT = [18, 50, 100, 170, 260];   // points de recherche pour 1 à 5 étoiles
export const HEAT_MAX = 340;
export const STAR_MAX = STAR_AT.length;
export const MAX_CARS = 6;                        // voitures de poursuite (barrages et hélico à part)
export const MAX_OFFICERS = 10;                   // agents à pied en même temps : au-delà, ça coûte trop d'appels de rendu
export const ESCAPE_BONUS = [0, 200, 600, 1500, 3500, 8000];   // prime quand on sème la police, selon le pire niveau atteint

// effectif visé par niveau : blanche et bleue → SWAT → BRI → armée
export const WANT = [[],
  ['patrol'],
  ['patrol', 'patrol'],
  ['swat', 'patrol', 'interceptor'],
  ['bri', 'swat', 'bri', 'interceptor'],
  ['blinde', 'army', 'tank', 'blinde', 'bri', 'swat']];

// véhicules de barrage selon le niveau (à partir de 3 étoiles)
export const BLOCK = { 3: ['patrol', 'patrol'], 4: ['swat', 'bri'], 5: ['blinde', 'blinde'] };

const BRI = { ...LOOK_SWAT, top: 0x22262b, pants: 0x30353c, vest: 0x101114, hat: 'cap', hatColor: 0x0d0e10, hairStyle: 'short', patch: 0xf2c21b };
const ARMY = { ...LOOK_SWAT, top: 0x4a5636, pants: 0x3f4a2e, vest: 0x2f3822, hatColor: 0x3f4a2e, patch: 0 };

// model = identifiant du catalogue common/vehicles · bar = rampe de gyrophares · decal = inscription POLICE
export const TYPES = {
  patrol:      { name: 'Voiture de police',     model: 'police_patrol',      v: 37, hp: 70,  pow: 1.0,  crew: 2, rew: 500,   rifle: false, bar: true,  decal: true,  look: LOOK_COP,  agent: 'Agent' },
  interceptor: { name: 'Intercepteur',          model: 'police_interceptor', color: 0x1c2026, v: 49, hp: 100, pow: 1.35, crew: 2, rew: 1000, rifle: false, bar: true, decal: true, look: LOOK_COP, agent: 'Agent' },
  swat:        { name: 'Fourgon du SWAT',       model: 'police_swat',        color: 0x23262b, v: 33, hp: 260, pow: 2.0, crew: 3, rew: 2800, rifle: true, bar: true, decal: true, look: LOOK_SWAT, agent: 'Agent du SWAT' },
  bri:         { name: 'Voiture de la BRI',     model: 'suv',                color: 0x15171c, v: 45, hp: 220, pow: 1.8, crew: 3, rew: 3800, rifle: true, bar: true, look: BRI, agent: 'Agent de la BRI' },
  blinde:      { name: 'Blindé',                model: 'blinde',             color: 0x2f3b33, v: 30, hp: 520, pow: 3.0, crew: 4, rew: 6000, rifle: true, bar: true, look: LOOK_SWAT, agent: 'Agent du SWAT' },
  army:        { name: 'Camion de l’armée',     model: 'camion_militaire',   v: 31, hp: 400, pow: 2.6, crew: 4, rew: 5000,  rifle: true,  look: ARMY, agent: 'Soldat' },
  tank:        { name: 'Char',                  model: 'char',               v: 15, hp: 800, pow: 3.5, crew: 0, rew: 12000, rifle: true,  look: ARMY, agent: 'Soldat', gun: true },
  heli:        { name: 'Hélicoptère de police', model: 'heli_police',        color: 0x1d3a8a, v: 95, hp: 320, pow: 1.0, crew: 0, rew: 8000, rifle: true, air: true },
};
