// Registre : la liste de toutes les créatures (id, nom français, genre, biomes, variantes). Données pures + les
// fonctions de construction des modèles. Les noms français (sans accents) sont acceptés comme alias.
import * as A from './animals.js';
import * as M from './monsters.js';
import { spider } from './spider.js';

const ALL = ['taiga', 'birch', 'desert', 'plains', 'mountain', 'city'];
// id : [nom, genre, biomes, nb de variantes, échelle par défaut, fabrique]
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
};

export const META = {};
const ALIASES = {};
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
for (const id of Object.keys(TABLE)) {
  const [name, kind, biomes, variants, scale, build] = TABLE[id];
  META[id] = { id, name, kind, biomes, variants, scale, build };
  ALIASES[id] = id; ALIASES[norm(name)] = id;
}
Object.assign(ALIASES, { cerf: 'deer', loup: 'wolf', lievre: 'hare', renard: 'fox', lezard: 'lizard', vache: 'cow', mouton: 'sheep', bouquetin: 'ibex', chien: 'dog', araignee: 'spider', giant_spider: 'spider',
  bouleau: 'cursed_birch', colosse: 'sand_colossus', troll: 'rock_troll', roi_des_rats: 'rat_king', rat: 'rat_king' });

/** Id canonique d'un type (id, nom français, alias) ou null. */
export function resolveType(type) { return ALIASES[norm(type)] || null; }

/** Fiches des créatures : { id, name, kind: 'animal'|'spider'|'monster', biomes, variants }. Filtres : { biome, kind }. */
export function listCreatures(filter) {
  const f = filter || {};
  return Object.values(META).filter((m) => (!f.kind || m.kind === f.kind) && (!f.biome || m.biomes.includes(f.biome)))
    .map((m) => ({ id: m.id, name: m.name, kind: m.kind, biomes: m.biomes.slice(), variants: m.variants }));
}
