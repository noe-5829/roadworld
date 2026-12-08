// Registre : la liste de toutes les créatures (id, nom français, genre, biomes, variantes). Données pures + les
// fonctions de construction des modèles. Les noms français (sans accents) sont acceptés comme alias.
import * as A from './animals.js';
import * as M from './monsters.js';
import * as AM from './ambient-models.js';
import { spider } from './spider.js';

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
const GRAZERS = ['deer', 'cow', 'sheep', 'ibex', 'dahu', 'hare'];             // brouttent au repos

export const META = {};
const ALIASES = {};
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
for (const id of Object.keys(TABLE)) {
  const [name, kind, biomes, variants, scale, build, extra] = TABLE[id];
  META[id] = { id, name, kind, biomes, variants, scale, build, graze: GRAZERS.includes(id), habitat: (extra && extra.habitat) || 'ground', insect: !!(extra && extra.insect), unlit: !!(extra && extra.unlit) };
  ALIASES[id] = id; ALIASES[norm(name)] = id;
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
    .map((m) => ({ id: m.id, name: m.name, kind: m.kind, biomes: m.biomes.slice(), variants: m.variants, habitat: m.habitat, insect: m.insect }));
}
