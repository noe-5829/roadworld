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
| ambiance (Libre) | `sparrow` `crow` `gull` `eagle` `parrot` (oiseaux), `fish_small` `fish_big` (poissons), `butterfly` `bee` `dragonfly` `firefly` (insectes) | — |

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

## Comportement réaliste des animaux (`wildlife.js`)
```js
const wild = createWildlife({ THREE, style, parent: scene, crowds /* partagé, optionnel */, groundAt, accept, radius: 160 });
wild.addPlan(planSpawn('plains', { monsters: false, anchor, heading }));          // ou wild.spawn('plains', ctx)
wild.update(dt, { x, y, z, speed }, [{ x, z }] /* menaces : monstre, véhicule… */);  wild.scare(x, z, rayon);
```
Les animaux vivent en **troupeaux** (un chef, les autres suivent à leur place sans se traverser) qui alternent **brouter** (immobiles, tête basse, certains regardent le joueur) et **se déplacer** vers un point de passage proche de leur zone. À l'approche du joueur : **alerte** (immobiles, tête haute, face à la menace, regard fixé), puis **fuite** de tout le troupeau d'un coup (léger décalage de réaction, course dans la direction opposée, virages inclinés, accélération progressive) quand la distance passe sous le seuil de l'espèce — qui **grandit avec la vitesse du joueur** (`BEHAVIOUR` : cerf 28 m, ibex 24, loup 14, vache 9, lézard 6, chien 0 : il ne fuit pas). Retour au calme (3,5 s hors de portée) puis nouveau point de passage. Côté créature : `lookAt(x, z, poids)` / `lookOff()` (la tête suit ±63°), `alert` (0–1 : tête haute, plus de balancement), `bank` (le corps se penche dans les virages) ; la marche passe du pas au trot puis au galop avec la vitesse. `wild.stats()` : troupeaux, animaux, calmes/alertes/en fuite.

## Budget M1 : instances + niveaux de détail (`crowd.js`)
`createCrowdSet({ THREE, style, parent })` → `acquire(type, variante)` rend un **membre** (une vraie créature « sans maillage » : `group`, `play`, `setSpeed`, `lookAt`, `dispose`…) ; le jeu déplace `member.group` comme d'habitude et appelle **une fois par image** `crowds.update(dt, camera.position, cameraForward)` (un seul appel même si `wildlife` et `ambient` partagent l'ensemble). Trois niveaux :
- **LOD 0 (près)** : modèle complet animé, un `InstancedMesh` par pièce (4 à 12 appels pour toute la foule) ; à mi-distance l'animation ne se recalcule qu'une image sur deux ;
- **LOD 1 (moyen)** : tout le modèle fusionné en pose de repos, **un seul `InstancedMesh`** (1 appel), plus d'animation ;
- **LOD −1** : loin (`far`) ou derrière la caméra (au-delà de 20 m, grâce à `forward`) → ni animé ni dessiné.
Seuils selon la taille (`far` = longueur × 80, entre 28 et 220 m ; `near` = 0,4 × `far`), avec hystérésis. Les instances sont **compactées à chaque image** (`count` exact) : une instance masquée ne coûte rien au GPU. Pas d'ombres projetées par défaut. `spawnForBiome(..., { crowds })` met les animaux en foule ; menaces et araignée restent individuelles. Appels de rendu = types × variantes × pièces au LOD 0 + 1 par foule au LOD 1 : peu de variantes par foule. Les membres ne sont **pas** dans la scène : garder `crowd.group` à l'origine du monde (`rebase(dx, dz)` décale tout).
Mesure (démo, 80 animaux, rendu logiciel) : **428 appels / 79 k triangles / 8,0 ms CPU** individuels → **73 appels / 74 k triangles / 2,2 ms** instanciés avec LOD. Troupeaux (28 animaux) : 28 appels.

## Faune d'ambiance (Libre) : `createAmbientLife` (`ambient.js`)
```js
const life = createAmbientLife({ THREE, style, parent: scene, crowds /* optionnel, partagé */, radius: 120, maxBirds: 24, maxFish: 40, maxInsects: 40, insectRadius: 38,
  biomeAt: (x, z) => biomeIdDuMonde, groundAt: (x, z) => hauteurDuSol, waterAt: (x, z) => altitudeDeLaSurfaceOuNull });
life.update(dt, { x, y, z, forward } /* caméra */, { density: ctx.perf.tier…, hour | daylight });
```
- **Oiseaux** par biome du monde (`AMBIENT_BIRDS` : moineaux, corbeaux, mouettes sur les côtes, aigles en montagne/désert/savane, perroquets en jungle) en volées qui suivent leur chef, tournent et planent ; −70 % la nuit.
- **Poissons** (petits, grands au large) en bancs qui restent dans l'eau (`waterAt`), font demi-tour à la rive et fuient le joueur à moins de 8 m ; sans `waterAt`, pas de poissons.
- **Insectes** (`AMBIENT_INSECTS`) : papillons (vol qui flâne, plané), abeilles (élans et pauses), libellules (au-dessus de l'eau, élans fulgurants), le jour ; **lucioles** la nuit (matériau non éclairé : elles brillent, et clignotent). Chacun flâne autour d'un foyer ; le jour/la nuit remplace progressivement les espèces.
- Naissances/disparitions entre 0,3 et 1,3 × rayon autour de la caméra, jamais devant l'œil. Deux variantes de couleur par espèce au plus. `life.stats()` : oiseaux, poissons, insectes, appels de rendu, LOD. Mesure (démo) : 24 oiseaux + 40 poissons + 60 insectes = **49 appels** de jour, **16** de nuit. Libre n'appelle jamais `spawnForBiome` avec menaces : `monsters: false`.

## Coût (mesuré sous Node, Three r128)
Animal : 550 à 1 600 triangles (lowpoly), 350 à 1 000 (voxel), 4 à 7 appels de rendu (scorpion 12). Monstre : 290 à 2 000 triangles, 6 à 7 appels. Araignée : 2 800 (lowpoly) / 3 500 (voxel), 11 appels. Géométries cuites **une fois** par type/style/variante ; aucune allocation dans `update`. Le jeu doit cacher ou retirer les créatures hors du champ (`rebase`, `dispose`) et lire `ctx.perf.tier` pour `density`/`maxAnimals`.

## Fichiers
`index.js` (API) · `creature.js` (assemblage, animation, mode sans maillage) · `crowd.js` (foules instanciées + LOD) · `wildlife.js` (troupeaux : regard, alerte, fuite) · `ambient.js` + `ambient-models.js` (oiseaux, poissons) · `geo.js` (formes, deux styles) · `rigs.js` (gabarits quadrupède/bipède) · `animals.js` · `monsters.js` · `spider.js` · `registry.js` (liste, noms, alias) · `biomes.js` (faune, chances, réglages) · `spawn.js` (chances, plan, tracker) · `demo/` (`index.html`, `?biome=taiga&style=voxel&anim=walk&mode=field&hour=0…` ; voir l'en-tête de `demo.js`).

## Non essayé / à surveiller
Rendu GPU et fluidité sur MacBook Air M1 non mesurés (captures en rendu logiciel, Chromium sans écran). Les tailles sont « dessin animé » (pigeon, lézard, scorpion agrandis) : `scale` ajuste. Le comportement (fuite, poursuite, dégâts, mort) reste au jeu : le module ne déplace ni ne simule rien.
