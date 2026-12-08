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
| ambiance (Libre) | `sparrow` `crow` `gull` `eagle` `parrot` (oiseaux), `fish_small` `fish_big` (poissons) | — |

Animations (toutes par code) : trot qui passe au **galop** avec la vitesse (suspension), pattes qui se replient en avançant, poids qui passe d'un côté à l'autre, tête qui compense le tangage, queue qui traîne ; bond (lièvre), bipède (monstres, torsion du buste), oiseau (tête qui avance), rampant (lézard, scorpion, araignée : tétrapodes alternés) ; vol (ailes, virage `bank`, tangage `pitch`, plané `glide`) ; nage (ondulation, nageoires). Au repos : respiration, tête qui cherche, et les herbivores (cerf, vache, mouton, bouquetin, dahu, lièvre) **broutent** de temps en temps.

## Apparition (le jeu fournit les facteurs)
`context` : `hour` (0–24) **ou** `daylight` (0–1, ciel) · `speed` (m/s) · `research` (0–6) · `money` · `difficulty` (0…1+) · `tuning` (surcharge de `TUNING`).
- `monsterChance(biome, ctx)` / `spiderChance(biome, ctx)` → `{ chance, base, factors }` : `base × heure × vitesse × recherche × difficulté × argent`, plafonné à 0,8. Facteur absent = neutre. Réglages dans `biomes.js` (`BIOMES[x].base`, `timeBias`, `TUNING`). Le désert préfère le jour, les autres la nuit.
- `planSpawn(biome, ctx)` : données seules (types, positions, lacets), sans THREE. `spawnForBiome(biome, ctx)` : pareil + créatures construites (`plan.creatures`, `plan.threat.creature`) ; `ctx.parent` les ajoute à la scène. Autres options : `anchor {x,z}`, `heading` (yaw du joueur), `groundAt(x,z)`, `accept(x,z)` (refuser route/eau), `density`, `maxAnimals`, `animalRange`, `threatRange`, `threat: 'auto'|'none'|'monster'|'spider'` (Libre : `'none'`), `maxThreats` (défaut 1 ; Goofy : jusqu'à 1 + ⌊difficulté × `TUNING.extraThreats`⌋ menaces, `plan.threats`), `animals: false`, `style`, `rng`.
- **Une menace au plus** par tirage : le monstre du biome, sinon l'araignée. Elle apparaît devant le joueur et regarde vers lui.
- `createBiomeTracker({ cooldown, delay })` : `update(dt, { biome, … })` → événements `enter` (entrée dans un biome) et `threat` (un tirage **par traversée**, délai aléatoire, repos entre deux menaces).
- Biomes de `common/world` : `snow`→`mountain`, `badlands`→`desert`, `forest`→`birch`, `savanna`→`plains` (alias intégrés, `resolveBiome`). **Sans faune ni monstre** : `ocean`, `beach`, `jungle`, `swamp` (`setBiomeAlias(...)` pour les rattacher côté jeu). La **ville** n'est pas un biome du monde (`biomeOf` ne la renvoie pas) : le jeu passe `'city'` quand le joueur est dans un « settlement ». `createRng(seed)` donne un tirage reproductible.

## Règle des monstres (claire, une seule)
Un monstre (ou l'araignée) n'apparaît **que** par un tirage : *tirage < chance*, **un tirage par traversée de biome** (`createBiomeTracker`, avec repos entre deux menaces). `chance = base du biome × heure × vitesse × recherche × difficulté × argent`, plafonnée (`TUNING.maxChance`, 0,8). `explainChance(biome, ctx)` écrit la règle et les facteurs en une phrase ; chaque menace d'un plan porte `reason` (`'tirage'`, `'tracker'`, `'forcé'`) et `rule`. **Impossible de forcer sans le dire** : `threat: 'monster'` est ignoré sauf `force: true` (debug, marqué « forcé ») ; `monsters: false` (Libre) supprime toute menace. Difficulté : en plus de la chance, `maxThreats` > 1 autorise jusqu'à 1 + ⌊difficulté × `extraThreats`⌋ menaces à la fois.

## Budget M1 : instanciation (`crowd.js`)
`createCrowdSet({ THREE, style, parent })` → `acquire(type, variante)` rend un **membre** (une vraie créature « sans maillage » : `group`, `play`, `setSpeed`, `face`, `dispose`…) ; le jeu déplace `member.group` comme d'habitude et appelle `crowds.update(dt, camera.position)` une fois par image. Toute la foule d'un type/variante est dessinée avec **un `InstancedMesh` par pièce du modèle** (4 à 12 appels pour toute la foule). Loin de la caméra (`near` 45 m) l'animation se recalcule une image sur trois ; au-delà de `far` (140 m) le membre n'est ni animé ni dessiné. Pas d'ombres projetées par défaut (`shadows: true` pour en avoir). `spawnForBiome(..., { crowds })` met les **animaux** en foule ; menaces et araignée restent individuelles (peu nombreuses, ombres, détails). Appels de rendu = types × variantes × pièces : garder peu de variantes par foule. Les membres ne sont **pas** dans la scène : ne pas déplacer `crowd.group`, garder-le à l'origine du monde (`rebase(dx, dz)` décale tout).
Mesure (démo `?mode=crowd`, 80 animaux, rendu logiciel) : **428 appels / 10,5 ms CPU** individuels → **107 appels / 2,7 ms** instanciés (lowpoly 94 k triangles, voxel 55 k).

## Faune d'ambiance (Libre) : `createAmbientLife` (`ambient.js`)
```js
const life = createAmbientLife({ THREE, style, parent: scene, radius: 120, maxBirds: 24, maxFish: 40,
  biomeAt: (x, z) => biomeIdDuMonde, groundAt: (x, z) => hauteurDuSol, waterAt: (x, z) => altitudeDeLaSurfaceOuNull });
life.update(dt, { x, y, z } /* caméra */, { density: ctx.perf.tier…, hour | daylight });
```
Oiseaux par biome du monde (`AMBIENT_BIRDS` : moineaux, corbeaux, mouettes sur les côtes, aigles en montagne/désert/savane, perroquets en jungle) en volées qui suivent leur chef, tournent, planent ; **moins la nuit** (−70 %). Poissons (petits, grands au large) en bancs qui restent dans l'eau (`waterAt`), font demi-tour à la rive et fuient le joueur à moins de 8 m ; sans `waterAt`, pas de poissons. Les animaux naissent et disparaissent entre 0,3 et 1,3 × `radius` autour de la caméra, jamais devant l'œil. Deux variantes de couleur par espèce au plus. `life.stats()` donne oiseaux, poissons, appels de rendu. Mesure (démo `?mode=ambient`) : **24 oiseaux + 41 poissons = 35 appels de rendu**, ~45 k triangles. Libre n'appelle jamais `spawnForBiome` avec menaces : `monsters: false`.

## Coût (mesuré sous Node, Three r128)
Animal : 550 à 1 600 triangles (lowpoly), 350 à 1 000 (voxel), 4 à 7 appels de rendu (scorpion 12). Monstre : 290 à 2 000 triangles, 6 à 7 appels. Araignée : 2 800 (lowpoly) / 3 500 (voxel), 11 appels. Géométries cuites **une fois** par type/style/variante ; aucune allocation dans `update`. Le jeu doit cacher ou retirer les créatures hors du champ (`rebase`, `dispose`) et lire `ctx.perf.tier` pour `density`/`maxAnimals`.

## Fichiers
`index.js` (API) · `creature.js` (assemblage, animation, mode sans maillage) · `crowd.js` (foules instanciées) · `ambient.js` + `ambient-models.js` (oiseaux, poissons) · `geo.js` (formes, deux styles) · `rigs.js` (gabarits quadrupède/bipède) · `animals.js` · `monsters.js` · `spider.js` · `registry.js` (liste, noms, alias) · `biomes.js` (faune, chances, réglages) · `spawn.js` (chances, plan, tracker) · `demo/` (`index.html`, `?biome=taiga&style=voxel&anim=walk&mode=field&hour=0…` ; voir l'en-tête de `demo.js`).

## Non essayé / à surveiller
Rendu GPU et fluidité sur MacBook Air M1 non mesurés (captures en rendu logiciel, Chromium sans écran). Les tailles sont « dessin animé » (pigeon, lézard, scorpion agrandis) : `scale` ajuste. Le comportement (fuite, poursuite, dégâts, mort) reste au jeu : le module ne déplace ni ne simule rien.
