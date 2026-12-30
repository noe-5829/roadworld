# Mission 11 — Créatures (`common/creatures/`) — état : v1 livrée

Propriétaire : mission 11 (Agent 7). API publique = `index.js`. **Une seule dépendance : `../render/index.js`** (lot de pièces rigides, agent 9 ; ni `core`, ni `vehicles`, ni `fx`), **aucun son, aucun fichier à charger, aucun réseau** : tous les modèles sont construits par code. Le module ne connaît aucun jeu : le jeu fournit le contexte, le module décide et fabrique.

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

## Budget M1 : chargement paresseux, instances, niveaux de détail (`crowd.js`)
**Paresseux** : rien n'est construit avant le premier usage (`bakedModels(THREE)` = 0 au chargement du module ; un modèle n'est cuit qu'au premier animal de ce type/style/variante demandé) ; une foule n'existe que tant qu'elle a des membres : vide depuis `pruneAfter` s (30 par défaut) elle est libérée, et la redemander ne re-cuit rien (cache partagé). On n'enlève aucun animal ni effet : on les charge quand on en a besoin.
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

## Combat : menaces, armes, gore, animaux tuables (`threats.js`, `combat.js`, `gore.js`)
```js
const gore = createGore({ game: 'goofy', THREE, parent: scene, style, quality: ctx.perf.tier…, groundAt });   // Goofy SEULEMENT ; gore.update(dt) à chaque image
const combat = createCombat({ gore });                                                              // dégâts + sang
const threats = createThreats({ THREE, style, parent: scene, groundAt, accept, combat, onHitPlayer, onKill, onEffect });
threats.addFromPlan(plan);                  // le plan de planSpawn / du tracker : le chemin NORMAL
threats.update(dt, { x, y, z, vx, vz, speed, radius }, { difficulty });                              // la voiture, à chaque image
// armes (agent 8 / jeu) : toujours sur les mêmes cibles
const cibles = threats.targets().concat(wild.targets(), life.targets());
combat.shoot(cibles, p0, p1, { damage: 14 });            // balle : premier touché sur le segment ; { pierce: true } traverse
combat.explode(cibles, centre, 6, { damage: 90 });        // roquette : tout ce qui est dans le rayon, dégâts qui décroissent ; r.knock = poussée
combat.slash(cibles, a, b, { damage: 30, radius: 0.8 });  // lame, pointe : capsule a → b
const r = combat.ram(cibles, a, b, 1.1, vitesse);          // voiture : r.selfDamage = ce que la voiture encaisse (selon la masse)
```
- **Règle (« aucun monstre sans règle claire »)** : `threats.add(type, { reason })` n'accepte que `'tirage'` / `'tracker'` (venant de planSpawn) ou `'joueur'` (boss déclenché par le joueur : `addBoss`) ; sinon il renvoie `null`. `'forcé'` n'existe que si `allowForced: true` (démo/debug) et est compté à part (`stats().byReason`). 9 monstres actifs au plus (`maxActive`), disparition à `activeRadius` (240 m).
- **Dégâts sur la voiture** : `onHitPlayer({ damage, kind, monster, type, point, dir, knock })`, damage sur 100 PV de voiture, × `damageScale` × (1 + 0,4 × difficulté). Les `kind` : `claw` (wendigo 14), `swing` (bouleau 20), `slam` (colosse 32, zone), `charge` (vache mutante 24), `smash` (troll 26) et `rock` (rocher lancé 18), `bite` (roi des rats 9, répété), araignée : `leap` 16 puis `bite` 3 + 40 %·12 par 0,5 s, et `collision` quand la voiture les percute (selon masse × vitesse). `onEffect({ kind: 'web', factor: 0.6, duration: 2 })` : l'araignée ralentit la voiture (au jeu de l'appliquer).
- **Intelligence** : chaque monstre intercepte la voiture (position + vitesse), contourne par un côté (flanquement), s'écarte des autres (séparation + vitesses ±12 % + tailles ±7 % : on ne les confond plus) et a un style : wendigo rôde puis bondit puis recule ; bouleau guette immobile et bondit à 26 m ; colosse frappe le sol après 1 s de préavis ; vache mutante racle le sol puis charge en ligne droite (se décaler suffit) ; troll lance des rochers à distance et frappe de près ; roi des rats zigzague et mord ; araignée rôde, s'accroupit, saute sur la voiture puis mord, plus vite sous 50 % de vie. Blessés à moins de 25 %, les malins reculent 3,5 s. Tout coup est précédé d'un **préavis** (alerte + regard) : on peut l'esquiver.
- **Zones de touche** : chaque modèle a des zones (tête ×2, corps ×1, jambes ×0,7, point faible du colosse ×2,4, abdomen/thorax de l'araignée) ; les animaux ont des zones ×1,4 (insectes ×1,7), les monstres ×1. **Résistances** : colosse balles ×0,35, troll balles ×0,5, bouleau roquettes ×1,3 / lames ×1,2…
- **Animaux tuables** : `wild.targets()` (troupeaux), `life.targets()` (oiseaux, poissons, insectes). Une bête touchée fait fuir tout son troupeau ; `evasion` (0–1, défaut 0,5) règle l'esquive (réaction plus lente, virages moins vifs : on peut les toucher) ; les cadavres restent `corpse` s (12 s) puis disparaissent ; oiseaux et insectes tombent, poissons remontent. `onKill(créature)` prévient le jeu.
- **Gore (Goofy uniquement, violent et réaliste, règle de Noé du 9 déc.)** : `createGore({ game: 'goofy', … })` ; **sans `game: 'goofy'` on obtient une version inerte** (mêmes méthodes, ne dessine rien : Libre et Arcade ne peuvent pas en afficher par erreur, les bêtes y meurent sans rien). Dans Goofy : **jets de sang qui giclent par saccades** à la blessure, gouttes qui retombent et tachent, **blessés qui saignent en marchant** (traînée de gouttes et de taches), **flaques qui s'agrandissent** sous les corps, éclaboussures en éventail, **viscères et os** qui giclent, **membres, tête, queue arrachés** (même sans mort si le coup est très fort : plus de 30 % des PV) qui volent, rebondissent, saignent en vol et tachent à l'atterrissage ; plus lourd pour roquette, lame et choc. Couleur propre à chaque créature (rouge, sève ambrée du bouleau, poussière du colosse, bave verte de la vache mutante, ichor de l'araignée). **Coût borné** (on optimise, on ne retire rien) : un `InstancedMesh` pour toutes les gouttes, un pour toutes les taches (deux anneaux : grandes flaques / petites traces), 8 morceaux au plus ; ~0,1 ms/image ; `quality` (0,15–1) réduit les nombres selon `ctx.perf.tier`.
- **Marche alternée** : pas à quatre temps (gauche arrière, gauche avant, droite arrière, droite avant) à basse vitesse, trot (diagonales), puis galop (paires).
- **Niveau de détail des monstres** (individuels) : `createCreature(..., { lod: true })` + `creature.detailByDistance(d)` (threats le fait) : complet < 70 m, **fusionné = 1 appel de rendu** < 260 m, masqué au-delà.
- Créature : `hp`, `maxHp`, `dead`, `removable`, `damage(montant, info)`, `kill()`, `detach(i)`, `zones`, `resist`, `mass`, `onDamage`, `onDeath`.

## Branchement dans Goofy (vague D)
Le pont est dans `games/goofy/bosses/bosses.js` (section « créatures du module ») : `threats` (IA), `combat` (armes), `gore` (`game: 'goofy'`), `croot` (repère monde, décalé comme le rendu). Les monstres de biome tirés par le tracker d'economy-2 passent par `pushCreature('wildmon', …)` qui les confie au module ; `spawnBoss` (monstre du biome, ×2,2 PV, ×1,35 taille) et `spawnSpider` sont des déclencheurs du joueur (`reason: 'joueur'`) ; Gabriel Vatal reste fait main. Chaque monstre a un **proxy dans `ents`** (x, y, z, r, hp « d'avant ») : canon, explosions et météores de l'agent 8 continuent de marcher via `hurtEnt` (1 tir = 1/3 des PV d'un monstre, 1/14 d'un boss, 1/22 de l'araignée), et passent par `combat.hit` (zones, résistances, gore). Exposé pour les armes : `GS.combat`, `GS.creatureTargets()`, `GS.gore`, `GS.threats`. Dégâts voiture : `onHitPlayer` → `GS.hurtPlayer`, poussée (`knock`), toile d'araignée → ralentit la voiture (`GS.webT`). En poursuite les monstres marchent sur la route (seule l'eau les arrête). Options du module apparues pour Goofy : `hpMul`, `scaleMul`, `boss`, `addFromPlan(plan, extra)`, `ramDamage`, `spiders: false` (l'araignée ne sort pas du tirage au sort) ; une créature individuelle est désormais **un seul appel de rendu** (lot rigide de l'agent 9, `../render/index.js`).

## Bibliothèque : animaux animés (`glb.js`)
Les 12 animaux animés du pack Quaternius (`assets/bibliotheque/animaux-animes/`, squelette et 12–13 animations conservées : Idle, Walk, Gallop, Eating, Attack, HitReact, Death) existent comme créatures `lib_cow`, `lib_bull`, `lib_deer`, `lib_stag`, `lib_horse`, `lib_horse_white`, `lib_donkey`, `lib_alpaca`, `lib_fox`, `lib_wolf`, `lib_husky`, `lib_shiba` (`LIBRARY`). Même interface que les autres (`group`, `play`, `setSpeed`, `update`, `face`, `damage`, `kill`, `zones`, `detailByDistance`, `info`) : wildlife, combat, gore marchent sans changement. **Chargement paresseux et non bloquant** (~2 Mo par espèce) :
```js
await loadLibrary(THREE, ['lib_cow', 'lib_deer']);          // promesse ; isLoaded(THREE, id), libraryInfo, loadedCount, disposeLibrary
const vache = createCreature('lib_cow', { THREE });          // lève une erreur claire si le modèle n'est pas chargé
```
Les maillages à squelette d'un animal sont **fusionnés en un seul** (couleurs de matériau cuites dans les sommets, un matériau Lambert) : **1 appel de rendu par animal** (repli automatique sur les maillages d'origine si les os ne correspondent pas). Taille, centrage et orientation (avant = −Z) sont calculés au chargement ; chaque copie a son propre squelette ; mort = animation Death du pack (reste couchée, disparaît après 12 s) ; pas de membre arraché (gore : gerbes et flaques). **Un animal à squelette ne s'instancie pas** (Three r128) mais ne coûte que 1 appel de rendu : à limiter quand même (Goofy : 14 au plus) ; le niveau de détail fige l'animation à plus de 70 m et masque au-delà de 200 m. Les chemins `assets/bibliotheque/…` sont écrits en entier dans `glb.js` (précache). Les animaux de ferme et les dinosaures de la bibliothèque sont des modèles SANS squelette : à venir (étape suivante), animés par code. Démo : onglet « Bibliothèque ».

## Coût (mesuré sous Node, Three r128)
Animal : 550 à 1 600 triangles (lowpoly), 350 à 1 000 (voxel), 4 à 7 appels de rendu (scorpion 12). Monstre : 290 à 2 000 triangles, 6 à 7 appels. Araignée : 2 800 (lowpoly) / 3 500 (voxel), 11 appels. Géométries cuites **une fois** par type/style/variante ; aucune allocation dans `update`. Le jeu doit cacher ou retirer les créatures hors du champ (`rebase`, `dispose`) et lire `ctx.perf.tier` pour `density`/`maxAnimals`.

## Fichiers
`index.js` (API) · `creature.js` (assemblage, animation, mode sans maillage) · `crowd.js` (foules instanciées + LOD) · `wildlife.js` (troupeaux : regard, alerte, fuite) · `threats.js` (IA des monstres et dégâts voiture) · `combat.js` (zones de touche, balles, roquettes, lames, chocs) · `gore.js` (sang, taches, morceaux) · `glb.js` (animaux animés de la bibliothèque) · `ambient.js` + `ambient-models.js` (oiseaux, poissons) · `geo.js` (formes, deux styles) · `rigs.js` (gabarits quadrupède/bipède) · `animals.js` · `monsters.js` · `spider.js` · `registry.js` (liste, noms, alias) · `biomes.js` (faune, chances, réglages) · `spawn.js` (chances, plan, tracker) · `demo/` (`index.html`, `?biome=taiga&style=voxel&anim=walk&mode=field&hour=0…` ; voir l'en-tête de `demo.js`).

## Non essayé / à surveiller
Rendu GPU et fluidité sur MacBook Air M1 non mesurés (captures en rendu logiciel, Chromium sans écran). Les tailles sont « dessin animé » (pigeon, lézard, scorpion agrandis) : `scale` ajuste. Le comportement (fuite, poursuite, dégâts, mort) reste au jeu : le module ne déplace ni ne simule rien.


## Modèles de la bibliothèque SANS squelette : ferme et dinosaures (`glb.js`, étape B2)
Packs `assets/bibliotheque/animaux-ferme-statiques/` (`lib_sheep` `lib_pig` `lib_llama` `lib_zebra` `lib_pug`) et `dinosaures-statiques/` (`lib_para` animal ; monstres `lib_trex` `lib_raptor` `lib_triceratops` `lib_stegosaurus` `lib_apatosaurus`). Chaque modèle est fondu en **un seul maillage coloré** (couleurs de matériau cuites dans les sommets), donc **instanciable** (`crowd.js`), et animé par code : `gait: 'sway'` (dandinement) ou `'hop'` (bonds, vélociraptor). Ils se créent comme n'importe quelle créature (`createCreature('lib_trex', { THREE })`) **après** `await loadLibrary(THREE, ['lib_trex'])`.
- **Orientation** : les modèles de ces packs regardent vers **+Z** (mesuré sur la géométrie : l'extrémité +Z est plus détaillée et plus haute, côté tête) ; `flip: Math.PI` (défaut de `S(...)`) les retourne pour que l'avant soit −Z. Non vérifié à l'écran : si un modèle marche à reculons, changer `flip` de cette espèce dans `LIBRARY`. Le cochon est le moins net (à vérifier en premier).
- **Dinosaures = monstres de biome** (Goofy) : `BIOMES[x].dino` (taïga `lib_trex`, bouleaux `lib_raptor`, plaine `lib_triceratops`, désert `lib_stegosaurus`, montagne `lib_apatosaurus`). `planSpawn(biome, { dinos: true })` remplace le monstre du biome par le dinosaure ; **même règle de tirage, mêmes chances** (aucun monstre sans règle). IA dans `threats.js` (table `AI`). Le jeu charge le modèle (`loadLibrary`) avant de construire la menace.

### Pattes alternées des animaux de ferme (`glb.js`, `splitLegs`)
Mouton, cochon, lama, zèbre, carlin (`legs: 0.28` dans `LIBRARY`) : au chargement, les triangles sous 28 % de la hauteur sont regroupés en composantes connexes (sommets soudés) ; les 4 plus grosses qui touchent le sol deviennent 4 membres (`role: 'leg'`, pivot à la hanche, avant = −Z, diagonales en phase), le reste forme le corps. Ce sont les mêmes membres que ceux des bêtes codées à la main : galop, instanciation (`crowd.js`), niveau de détail, arrachage au gore marchent donc sans rien changer. Si on ne trouve pas exactement 4 pattes comparables, `splitLegs` renvoie `null` et l'animal garde le dandinement. Pour une autre espèce à 4 pattes : ajouter `legs: <fraction de hauteur>` (vérifier à quelle hauteur on obtient 4 composantes sol) et `legAmp` si besoin.

### Niveau de détail des modèles sans squelette (`decimateGeo` dans `glb.js`)
Au chargement, chaque modèle sans squelette reçoit un **maillage lointain** (≈ 25–40 % des triangles : regroupement de sommets sur une grille, couleurs et normales moyennées ; boîte englobante à 3 % près). Il sert de `lod1` : `createCreature(id, { lod: true })` puis `cr.detailByDistance(distance)` (0 complet animé, 1 lointain figé, −1 masqué), et aussi le niveau moyen des foules (`createCrowd`). Les seuils par défaut grandissent avec la taille de la bête (`near = max(70, 6 × longueur)`, `far = max(260, 22 × longueur)`) : un apatosaure de 20 m garde son détail jusqu'à 120 m. Les créatures du module (`threats.js`, `wildlife.js`) appelaient déjà `detailByDistance` avec `lod: true` ; Goofy (`animals/animals.js`) créait ses animaux sans `lod`, donc l'appel ne faisait rien : corrigé.

### Évitement d'obstacles des monstres (`threats.js`, `steer`)
Si le jeu donne `accept(x, z, rayon)` à `createThreats`, les monstres contournent ce que `accept` refuse (eau, gros obstacles…) : sondes devant eux (portée 14–40 m selon taille et vitesse), plus proche direction libre en gardant le même côté ~5 s, sortie engagée (~2 s, direction libre la plus longue sur tout le cercle) dans un cul-de-sac ou si la bête n'avance plus, et mur dur : un pas qui mènerait en terrain interdit est annulé. Sans `accept`, rien ne change (Libre). Limite connue : une barrière plus large que la portée de vue (≈ 50 m) en creux peut retenir un monstre un long moment. Goofy : `monsterCanStand` (`bosses/bosses.js`) refuse l'eau et les obstacles solides de rayon ≥ 0,9 ; les arbres sont piétinés.

### Queue et morsure des dinosaures (`flex.js`)
Les modèles sans squelette **et sans pattes découpées** (dinosaures, parasaurolophus) reçoivent une géométrie propre à chaque créature, déformée en continu quand on la voit de près (détail 0) : la queue ondule à la marche et au repos, et `cr.strike(windup)` arme la tête pendant `windup` s puis frappe (0,18 s) et revient (0,45 s). Poids par sommet calculés par espèce (`makeFlex`) : tête en avant du pied le plus avancé, queue derrière le pied le plus reculé, donc les pieds ne bougent jamais et il n'y a pas de fente. `threats.js` appelle `strike` à l'entrée des états `attack` / `telegraph`. Coût : une boucle CPU sur ~4 000 à 7 000 sommets par dinosaure proche et par image.

### Grands détours (`path.js`) et apparitions dans Goofy
Quand la ligne droite vers la cible est coupée (`accept` refuse), `threats.js` suit un chemin A* sur une grille (≤ 56×56, refait toutes les 1,6 à 2,4 s, 2 à 5 ms) puis l'évitement local : les grandes étendues d'eau (testé jusqu'à 100 m) sont contournées. Goofy : les gros herbivores (`animals.js`, `HEAVY`) abîment la voiture quand elle les écrase ; l'araignée tirée au sort apparaît (`economy-2.js`, `spawnMonsters`) ; PV des dinosaures monstres dans `bosses.js` (`DINO_HP`).

### Blessures visibles (`wounds.js`)
Sous 50 % de vie : ralentit (jusqu'à −40 %), boite (le corps s'affaisse un pas sur deux, posé sur `model`), tête basse pour les dinosaures. Sous 12 % : s'enfuit 8 s (une fois). Barre de vie au-dessus des monstres et de l'araignée de 3 m ou plus, dès le premier coup ; couleurs corrigées pour les jeux en sortie sRGB.

### Budget de performance
Queue et morsure : déformation à chaque image sous 30 m, une image sur deux jusqu'à 60 m, figée au-delà (sauf pendant une attaque). Chemins (`path.js`) : au plus un calcul par image pour tous les monstres.

### Nuit
Monstres : `threats.update(dt, cible, { night })` (0 jour … 1 nuit) : repèrent jusqu'à 35 % plus loin, 12 % plus rapides. Goofy : `night = 1 − GS.daylight` ; trois bêtes sur quatre dorment la nuit (`herd.js`, `sleepStep`), réveillées par la voiture qui roule à moins de 22 m ou toute approche à moins de 6 m, debout 25 s.

### Rencontres rares (« alpha »)
7 % des monstres tirés au sort (`TUNING.rareChance`) : un seul, 45 % plus grand, PV × 2,5, récompense × 4, nom « … alpha ». `planSpawn` pose `threat.rare` (`rare: true/false` force ou interdit) ; `threats.add(..., { rare })` applique taille et PV ; Goofy : `bosses.js` (nom, PV, récompense), `economy-2.js` (vient seul, annonce).

### Test automatique
`node common/creatures/demo/test.mjs` (sans navigateur, vrais .glb, quelques secondes à quelques minutes) : toutes les espèces (création, blessure, mort), apparitions par biome, pattes, maillage lointain, morsure, contournement de l'eau, nuit, alphas, troupeaux. Code de sortie 1 si un contrôle échoue. À lancer après toute fusion qui touche `common/creatures/` ou `games/goofy/animals/`. Ne vérifie pas le rendu à l'écran.

## Autres exports de `index.js`
- `buildZones(def, hitScale)` : zones de touche d'un modèle ; `zoneWorld(cr, i, out)` : position et rayon de la zone `i` d'une créature, sans allocation.
