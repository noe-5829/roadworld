// Registre : la liste de toutes les créatures (id, nom français, genre, biomes, variantes). Données pures + les
// fonctions de construction des modèles. Les noms français (sans accents) sont acceptés comme alias.
import * as A from './animals.js';
import * as M from './monsters.js';
import * as AM from './ambient-models.js';
import { spider } from './spider.js';
import { LIBRARY } from './glb.js';

const ALL = ['taiga', 'birch', 'desert', 'plains', 'mountain', 'city'];
// id : [nom, genre, biomes, nb de variantes, échelle par défaut, fabrique, options { graze, habitat }]
const TABLE = {
  // animaux
  deer: ['Cerf', 'animal', ['taiga'], 2, 1, A.deer], wolf: ['Loup', 'animal', ['taiga'], 3, 1, A.wolf],
  hare: ['Lièvre', 'animal', ['birch'], 2, 1, A.hare], fox: ['Renard', 'animal', ['birch'], 2, 1, A.fox],
  lizard: ['Lézard', 'animal', ['desert'], 2, 1.2, A.lizard], scorpion: ['Scorpion', 'animal', ['desert'], 2, 1.2, A.scorpion],
  cow: ['Vache', 'animal', ['plains'], 2, 1, A.cow], sheep: ['Mouton', 'animal', ['plains'], 3, 1, A.sheep],
  dahu: ['Dahu', 'animal', ['mountain'], 1, 1, A.dahu], ibex: ['Bouquetin', 'animal', ['mountain'], 2, 1, A.ibex],
  dog: ['Chien', 'animal', ['city'], 3, 1, A.dog], pigeon: ['Pigeon', 'animal', ['city'], 3, 1.5, A.pigeon],
  // araignée géante (tous les biomes)
  spider: ['Araignée géante', 'spider', ALL, 3, 1, spider],
  // un monstre par biome
  wendigo: ['Wendigo', 'monster', ['taiga'], 1, 1, M.wendigo], cursed_birch: ['Bouleau maudit', 'monster', ['birch'], 1, 1, M.cursedBirch],
  sand_colossus: ['Colosse de sable', 'monster', ['desert'], 1, 1, M.sandColossus], mutant_cow: ['Vache mutante', 'monster', ['plains'], 1, 1, M.mutantCow],
  rock_troll: ['Troll des roches', 'monster', ['mountain'], 1, 1, M.rockTroll], rat_king: ['Roi des rats', 'monster', ['city'], 1, 1, M.ratKing],
  // faune d'ambiance (Libre) : pas rattachée à un biome du module (voir ambient.js) ; habitat 'air' ou 'water'
  sparrow: ['Oiseau chanteur', 'ambient', [], 3, 1, AM.sparrow, { habitat: 'air' }], crow: ['Corbeau', 'ambient', [], 2, 1, AM.crow, { habitat: 'air' }],
  gull: ['Mouette', 'ambient', [], 1, 1, AM.gull, { habitat: 'air' }], eagle: ['Aigle', 'ambient', [], 1, 1, AM.eagle, { habitat: 'air' }],
  parrot: ['Perroquet', 'ambient', [], 3, 1, AM.parrot, { habitat: 'air' }],
  butterfly: ['Papillon', 'ambient', [], 3, 1.2, AM.butterfly, { habitat: 'air', insect: true }], bee: ['Abeille', 'ambient', [], 1, 1.6, AM.bee, { habitat: 'air', insect: true }],
  dragonfly: ['Libellule', 'ambient', [], 2, 1.2, AM.dragonfly, { habitat: 'air', insect: true }], firefly: ['Luciole', 'ambient', [], 1, 4, AM.firefly, { habitat: 'air', insect: true, unlit: true }],
  fish_small: ['Poisson', 'ambient', [], 3, 1, AM.fishSmall, { habitat: 'water' }], fish_big: ['Grand poisson', 'ambient', [], 2, 1, AM.fishBig, { habitat: 'water' }],
};
// animaux de la bibliothèque (modèles GLB animés, chargés à la demande : voir glb.js)
for (const [id, L] of Object.entries(LIBRARY)) TABLE[id] = [L.name, L.kind || 'animal', L.biomes, 1, 1, null, { glb: true, glbStatic: !!L.static }];
const GRAZERS = ['deer', 'cow', 'sheep', 'ibex', 'dahu', 'hare'];             // brouttent au repos


// Combat : points de vie, couleur du sang/de la matière, résistances par type de coup (bullet, rocket, blade, ram), masse (choc),
// hit = agrandissement des zones de touche (les animaux sont plus faciles à toucher que les monstres), corpse = secondes avant disparition.
const RED = 0xa01818;
const COMBAT = {
  deer: { hp: 45, mass: 90 }, wolf: { hp: 50, mass: 45 }, hare: { hp: 8, mass: 4 }, fox: { hp: 16, mass: 9 }, lizard: { hp: 5, mass: 1 }, scorpion: { hp: 6, mass: 1, blood: 0xc8d83a },
  cow: { hp: 110, mass: 600 }, sheep: { hp: 55, mass: 70 }, ibex: { hp: 60, mass: 80 }, dahu: { hp: 55, mass: 70 }, dog: { hp: 45, mass: 25 }, pigeon: { hp: 3, mass: 0.4 },
  sparrow: { hp: 2, mass: 0.05 }, crow: { hp: 4, mass: 0.5 }, gull: { hp: 4, mass: 0.8 }, eagle: { hp: 12, mass: 4 }, parrot: { hp: 3, mass: 0.4 },
  fish_small: { hp: 2, mass: 0.3, blood: 0xb02020 }, fish_big: { hp: 8, mass: 6 }, butterfly: { hp: 1, mass: 0, blood: 0xd8d84a }, bee: { hp: 1, mass: 0, blood: 0xd8d84a },
  dragonfly: { hp: 1, mass: 0, blood: 0xd8d84a }, firefly: { hp: 1, mass: 0, blood: 0xd8f040 },
  // boss et monstres : plus résistants, matière propre, zones de touche à taille réelle
  spider: { hp: 320, mass: 300, blood: 0xb8d030, hit: 1, corpse: 12, resist: { bullet: 0.8 } },
  wendigo: { hp: 140, mass: 120, blood: 0x4a0f12, hit: 1, corpse: 10, resist: {} },
  cursed_birch: { hp: 220, mass: 350, blood: 0xd99a2a, hit: 1, corpse: 10, resist: { bullet: 0.8, rocket: 1.3, blade: 1.2, ram: 0.8 } },
  sand_colossus: { hp: 420, mass: 900, blood: 0xe0b060, hit: 1, corpse: 10, resist: { bullet: 0.35, rocket: 1.1, blade: 0.6, ram: 0.5 } },
  mutant_cow: { hp: 260, mass: 800, blood: 0x7bd13a, hit: 1, corpse: 10, resist: { bullet: 0.9 } },
  rock_troll: { hp: 360, mass: 700, blood: 0x7a8a78, hit: 1, corpse: 10, resist: { bullet: 0.5, rocket: 1, blade: 0.7, ram: 0.6 } },
  rat_king: { hp: 95, mass: 60, blood: RED, hit: 1, corpse: 10, resist: {} },
};

export const META = {};
const ALIASES = {};
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
for (const id of Object.keys(TABLE)) {
  const [name, kind, biomes, variants, scale, build, extra] = TABLE[id];
  META[id] = { id, name, kind, biomes, variants, scale, build, graze: GRAZERS.includes(id), habitat: (extra && extra.habitat) || 'ground', insect: !!(extra && extra.insect), unlit: !!(extra && extra.unlit), glb: !!(extra && extra.glb), glbStatic: !!(extra && extra.glbStatic) };
  const cb = COMBAT[id] || {}, monster = kind === 'monster' || kind === 'spider';
  Object.assign(META[id], LIBRARY[id] ? { behaves: LIBRARY[id].behaves, legacy: LIBRARY[id].legacy, graze: !!LIBRARY[id].graze } : {});
  Object.assign(META[id], { hp: LIBRARY[id] ? LIBRARY[id].hp : cb.hp || 10, mass: LIBRARY[id] ? LIBRARY[id].mass : cb.mass === undefined ? 10 : cb.mass, blood: (LIBRARY[id] && LIBRARY[id].blood) || cb.blood || RED, resist: (LIBRARY[id] && LIBRARY[id].resist) || cb.resist || null, hit: cb.hit || (kind === 'animal' ? 1.4 : kind === 'ambient' ? 1.7 : 1), corpse: cb.corpse || (monster ? 10 : 12) });
  ALIASES[id] = id; if (!ALIASES[norm(name)]) ALIASES[norm(name)] = id;      // un nom français garde l'animal codé d'origine ; la bibliothèque s'appelle par son id (lib_…)
}
Object.assign(ALIASES, { cerf: 'deer', loup: 'wolf', lievre: 'hare', renard: 'fox', lezard: 'lizard', vache: 'cow', mouton: 'sheep', bouquetin: 'ibex', chien: 'dog', araignee: 'spider', giant_spider: 'spider',
  oiseau: 'sparrow', moineau: 'sparrow', corbeau: 'crow', mouette: 'gull', aigle: 'eagle', perroquet: 'parrot', poisson: 'fish_small', papillon: 'butterfly', abeille: 'bee', libellule: 'dragonfly', luciole: 'firefly', grand_poisson: 'fish_big',
  bouleau: 'cursed_birch', colosse: 'sand_colossus', troll: 'rock_troll', roi_des_rats: 'rat_king', rat: 'rat_king' });

/** Id canonique d'un type (id, nom français, alias) ou null. */
export function resolveType(type) { return ALIASES[norm(type)] || null; }

/** Fiches des créatures : { id, name, kind: 'animal'|'spider'|'monster'|'ambient', biomes, variants, habitat }. Filtres : { biome, kind, habitat }. */
export function listCreatures(filter) {
  const f = filter || {};
  return Object.values(META).filter((m) => (!f.kind || m.kind === f.kind) && (!f.biome || m.biomes.includes(f.biome)) && (!f.habitat || m.habitat === f.habitat) && (f.insect === undefined || m.insect === f.insect))
    .map((m) => ({ id: m.id, name: m.name, kind: m.kind, biomes: m.biomes.slice(), variants: m.variants, habitat: m.habitat, insect: m.insect, glb: m.glb }));
}
