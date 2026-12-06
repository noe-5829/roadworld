# `common/` — le socle commun aux trois jeux

Ici vit tout ce qui sert à **au moins deux jeux**. Règle : si un seul jeu s'en sert, ça reste dans le dossier du jeu.

| Dossier | Mission | Rôle |
|---|---|---|
| `core/` | 1 | boucle, entrées, sauvegarde, réglages, chargeur, performances, origine flottante |
| `ui/` | 2 | jetons de design, composants, HUD, pause, réglages, chargement, polices |
| `sky/` | 3 | ciel, soleil, lune, nuages, jour/nuit, brouillard, lumière |
| `render/` | 3 | chargement par zones, visibilité par direction de caméra, LOD, pools, préchauffage |
| `vehicles/` | 4 | voitures (modèles, physique, dégâts) |
| `people/` | 4 | personnages |
| `fx/` | 4 | particules : flammes, explosions, débris, étincelles |
| `world/` | 5 | monde commun Libre/Goofy : terrain, biomes, routes, villages, végétation, train |
| `creatures/` | 11 | animaux par biome, araignée géante, monstres de biome (à venir) |
| `stunts/` | 12 | sauts, distance, tricks, argent des sauts (à venir) |

Chaque dossier expose **un seul** `index.js` (API publique, `docs/CONTRACT.md`). On n'importe jamais un fichier interne d'un autre dossier. Les stubs v0 présents au départ garantissent que tout s'importe dès maintenant.

Chaque dossier a son `AGENT.md` (la mission de son propriétaire). Lis `../AGENTS.md` et `../OWNERS.md` avant tout.
