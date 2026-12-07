# Mission 11 — Créatures (`common/creatures/`) — état : v1 livrée

Propriétaire : mission 11 (Agent 7). API publique = `index.js`. **Aucune dépendance** (ni `core`, ni `vehicles`, ni `fx`), **aucun son, aucun fichier à charger, aucun réseau** : tous les modèles sont construits par code. Le module ne connaît aucun jeu : le jeu fournit le contexte, le module décide et fabrique.

## Utilisation
```js
import { createCreature, spawnForBiome, createBiomeTracker, listCreatures } from '../../common/creatures/index.js';

const c = createCreature('deer', { style: 'lowpoly', variant: 0 });      // ou createCreature(ctx, 'deer', { style }) ; THREE global ou { THREE }
scene.add(c.group); c.group.position.set(x, y, z); c.face(dx, dz);        // l'avant du modèle est −Z
c.play('walk');                                                          // 'idle' | 'walk' | 'run' | { speed: m/s }
c.update(dt);                                                            // à chaque pas ; le JEU déplace le groupe
```
`type` : id (`deer`), nom français (`'Cerf'`, `'araignée géante'`) ou alias. `style` : `'lowpoly'` (Libre, Goofy) ou `'voxel'` (Arcade). `variant` : couleur/motif (voir `listCreatures()`), `scale`, `shadows` (défaut `true`). Une créature expose `group, id, name, kind, biomes, speed, info { height, length, radius, triangles, drawCalls, walkSpeed, runSpeed }`, `play`, `setSpeed`, `face`, `rebase(dx, dz)` (origine flottante), `update`, `dispose()`. Géométries et matériau sont **partagés** entre instances (`disposeCreatureCaches(THREE)` pour tout libérer).

## Les créatures (`listCreatures({ biome, kind })`)
| Biome | Animaux | Monstre |
|---|---|---|
| `taiga` | `deer` Cerf (mâle/biche) · `wolf` Loup (gris/sombre/blanc) | `wendigo` Wendigo |
| `birch` | `hare` Lièvre (bondit) · `fox` Renard | `cursed_birch` Bouleau maudit |
| `desert` | `lizard` Lézard · `scorpion` Scorpion | `sand_colossus` Colosse de sable |
| `plains` | `cow` Vache · `sheep` Mouton | `mutant_cow` Vache mutante |
| `mountain` | `ibex` Bouquetin · `dahu` Dahu (pattes de droite plus courtes) | `rock_troll` Troll des roches |
| `city` | `dog` Chien · `pigeon` Pigeon | `rat_king` Roi des rats |
| tous | `spider` Araignée géante (3 variantes) | — |

Marche : trot (quadrupèdes), bond (lièvre), bipède (monstres), oiseau (tête qui avance), rampant (lézard, scorpion, araignée : tétrapodes alternés). Tout par code, au repos : respiration et tête qui bouge.

## Apparition (le jeu fournit les facteurs)
`context` : `hour` (0–24) **ou** `daylight` (0–1, ciel) · `speed` (m/s) · `research` (0–6) · `money` · `difficulty` (0…1+) · `tuning` (surcharge de `TUNING`).
- `monsterChance(biome, ctx)` / `spiderChance(biome, ctx)` → `{ chance, base, factors }` : `base × heure × vitesse × recherche × difficulté × argent`, plafonné à 0,8. Facteur absent = neutre. Réglages dans `biomes.js` (`BIOMES[x].base`, `timeBias`, `TUNING`). Le désert préfère le jour, les autres la nuit.
- `planSpawn(biome, ctx)` : données seules (types, positions, lacets), sans THREE. `spawnForBiome(biome, ctx)` : pareil + créatures construites (`plan.creatures`, `plan.threat.creature`) ; `ctx.parent` les ajoute à la scène. Autres options : `anchor {x,z}`, `heading` (yaw du joueur), `groundAt(x,z)`, `accept(x,z)` (refuser route/eau), `density`, `maxAnimals`, `animalRange`, `threatRange`, `threat: 'auto'|'none'|'monster'|'spider'`, `animals: false`, `style`, `rng`.
- **Une menace au plus** par tirage : le monstre du biome, sinon l'araignée. Elle apparaît devant le joueur et regarde vers lui.
- `createBiomeTracker({ cooldown, delay })` : `update(dt, { biome, … })` → événements `enter` (entrée dans un biome) et `threat` (un tirage **par traversée**, délai aléatoire, repos entre deux menaces).
- Biomes du monde non couverts (`forest`, `snow`, `savanna`, `jungle`, `beach`, `ocean`) : aucune apparition. `setBiomeAlias('snow', 'taiga')` les rattache sans toucher à ce dossier. `createRng(seed)` donne un tirage reproductible.

## Coût (mesuré sous Node, Three r128)
Animal : 550 à 1 600 triangles (lowpoly), 350 à 1 000 (voxel), 4 à 7 appels de rendu (scorpion 12). Monstre : 290 à 2 000 triangles, 6 à 7 appels. Araignée : 2 800 (lowpoly) / 3 500 (voxel), 11 appels. Géométries cuites **une fois** par type/style/variante ; aucune allocation dans `update`. Le jeu doit cacher ou retirer les créatures hors du champ (`rebase`, `dispose`) et lire `ctx.perf.tier` pour `density`/`maxAnimals`.

## Fichiers
`index.js` (API) · `creature.js` (assemblage, animation) · `geo.js` (formes, deux styles) · `rigs.js` (gabarits quadrupède/bipède) · `animals.js` · `monsters.js` · `spider.js` · `registry.js` (liste, noms, alias) · `biomes.js` (faune, chances, réglages) · `spawn.js` (chances, plan, tracker) · `demo/` (`index.html`, `?biome=taiga&style=voxel&anim=walk&mode=field&hour=0…` ; voir l'en-tête de `demo.js`).

## Non essayé / à surveiller
Rendu GPU et fluidité sur MacBook Air M1 non mesurés (captures en rendu logiciel, Chromium sans écran). Les tailles sont « dessin animé » (pigeon, lézard, scorpion agrandis) : `scale` ajuste. Le comportement (fuite, poursuite, dégâts, mort) reste au jeu : le module ne déplace ni ne simule rien.
