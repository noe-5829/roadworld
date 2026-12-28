# Agent 1 (mission 5) — Monde commun (`common/world/`) — état : v2 (base Goofy)

Propriétaire : agent 5. API publique = `index.js` (seul fichier que les jeux importent). Conception et API : `docs/requests/5-monde-commun.md`.
**Aucune règle de jeu ici.** Hors connexion : aucun CDN, seulement des fichiers locaux (`assets/models/roads|buildings|nature`).

```js
import { createWorld } from '../../common/world/index.js';
const world = createWorld(ctx, { seed: 0, quality: 'max', features: {}, hooks: { decorate(env, h) { /* monuments du jeu */ } } });
await world.load(); await world.prebuild(x, z, 420);  // puis, à chaque image : world.update(camPos, fwd, dt, time, daylight)
```
| Fichier / dossier | Rôle |
|---|---|
| `index.js` | `createWorld`, `QUALITY`, exports utiles aux jeux |
| `relief.js` | PORT DE GOOFY : bruit de Goofy, 10 biomes (température × humidité), relief (montagnes, dunes, terrasses, marais), remonté de 13 m (la mer est à 0) |
| `noise.js` `shape.js` `terrain.js` | graine, noms de biomes, hauteur finale (routes : profil en travers plat ; villes aplaties) et couleur du sol de Goofy, champs peints (`isField`, mêmes endroits que les touffes de `crops.js`) |
| `roads.js` | réseau infini de routes, villes/villages aux carrefours, tremplins et plaques (géométrie) |
| `cell.js` | construction d'une cellule de 128 m (un maillage), par tranches ; profil de qualité, `features`, crochet `decorate` |
| `colliders.js` | collisions par cellule (cercles, boîtes, rampes) : `push`, `surface` |
| `builder.js` | `MeshBuilder` et primitives (boîte, cylindre, blob, toit, rampe) |
| `cities/` | villes et villages : `index.js` avec les modèles GLB, `code.js` en repli |
| `models/` | catalogue GLB, chargement unique, conversion en gabarits (couleur de palette cuite dans les sommets), arbres/rochers |
| `city-lights.js` | feux tricolores du centre des villes ; `lightState(dx, dz)` pour le trafic |
| `models/tree-lod.js` | arbres et buissons simplifiés au loin (fabriqués depuis le modèle). `cell.js` range la géométrie en [végétation détaillée en 4 quarts, reste en 4 quarts, végétation simplifiée en 4 quarts] ; `index.js` choisit par quart selon la distance, saute les quarts hors champ juste avant chaque rendu (`scene.onBeforeRender`, groupes de la géométrie) et met tout en simplifié dans le reflet de l'eau. Les bâtiments et objets passent par `placeModel` : au loin, leurs petites pièces (< 80 cm) ne gardent que la face visible (`midLod`) |
| `lod-fade.js` | fondu de ~0,5 s (trame) entre versions détaillée et simplifiée d'un quart : matériaux copiés du matériau du monde, indices utilisés par `lodGroups` |
| `fields.js` | campagne : touffes de blé et de maïs (dessinées par `crops.js`), bottes de foin, clôtures et fermes isolées cuites dans les cellules (`makeFields`, `makeFarm`) |
| `village-life.js` | fumée des cheminées et bêtes dans les enclos (animées près de la caméra) ; `addChimney` et `makePen` appelés par les villages et les fermes |
| arrivée des cellules | `appear` (`index.js`) : fondu de 0,6 s à la première apparition ; `nearDone` retient la vue lointaine jusqu'à la fin |
| `models/hidden.js` | triangles invisibles de tout angle, retirés au chargement (`models/index.js`) ; ignoré si le nombre de triangles du modèle change |
| fenêtres la nuit | maillage `win` + matériau `windows` (`index.js`). Maisons : `panes` (`models/tree-lod.js`) copie les vitres 747474 ; un bleu < 0,25 = visible la nuit seulement |
| `vegetation/goofy.js` | arbres, rochers, fleurs, herbes de Goofy (modèles et règles de placement portés, même graine par cellule) ; `templates.js` = repli des villes |
| `sites.js` `water.js` `vehicle-world.js` | petits sites isolés, eau (miroir seulement si de l'eau à moins de 250 m est visible), monde vu par `createVehicle` |

Vue lointaine : deux anneaux de cellules de 128 m. Autour de la voiture : tout le détail (`nearR` ≈ 55 % de la distance de vue × `view`, 140–420 m). Au-delà jusqu'au brouillard : relief grossier 8×8 sans objets (`farStreamer`). `prebuild` a un budget de temps (8 s) ; le reste arrive en jouant.

Qualités : `max` (relief 32×32, 100 % végétation), `standard` (16×16, 70 %, vue ×0,8), `light` (12×12, 40 %, vue ×0,6). `setThin(k)` allège en cours de partie.
Vérifié à l'écran sur un grand écran : `max`, `standard`, `light` (chargement 0,2 à 0,6 s de calcul sans carte graphique). Petit écran : à regarder quand Goofy adoptera le monde commun.


## Exports de `common/world/index.js` (v2)
**Pour les jeux** : `createWorld(ctx, opts)` (→ `load`, `prebuild(x, z, rayon, onProgress, budgetMs)`, `update`, `heightAt`, `groundAt`, `padAt`, `vehicleWorld({solid})`, `setThin`, `streamer`, `farStreamer`, `water`), `QUALITY` (`max` / `standard` / `light`), `heightAt`, `biomeOf`, `biomeAt`, `normalAt`, `BIOME_FR`, `SEA`, `CELL`, `S`, `HWY_HALF`, `LANE_HALF`, `isHwy`, `roadX`, `roadZ`, `roadTangent`, `nearestRoad`, `roadAllowed`, `halfWidth`, `settlementAt`, `settlementNear`, `settlementWeight`.
**Internes (outils de construction, pour les extensions du monde seulement)** : `WARP`, `roadFeatures`, `MeshBuilder`, `template`, `box`, `cyl`, `blob`, `gable`, `wedge`, `lin`, `mix`, `shade`, `hash2`, `noise2`, `fbm`, `rng`.

## Distance de vue
Autour de la voiture : `min(viewDistance, 0,55 × viewDistance × vue)` borné à 140–420 m (tout le détail). Relief grossier jusqu'à `0,95 × viewDistance` (là où le brouillard finit). `vue` vaut 1 (`max`), 0,8 (`standard`), 0,6 (`light`).

## Villes et clôtures de Goofy
`cities/goofy.js` : la ville de Goofy (avenue, rues, îlots de 64 m, tours, immeubles, commerces à néon, parcs) construite en code, 720 × 744 m, posée aux croisements de grandes routes (`kind: 'city'`, rayon plat 470 m). `picketFence` : clôture blanche devant les maisons des villages. Les villages gardent les modèles Kenney.

`cities/open-space.js` : terrains libres de la ville le long des deux grandes routes (qui serpentent) : pavé qui suit la courbe, raccord des rues à l'avenue, parkings, jardins, placettes, kiosques, arbres et lampadaires d'alignement. Petits détails dessinés de près seulement (mêmes quarts de cellule que les arbres).

`landmarks.js` : repères visibles de loin (moulins, éoliennes, phares, clochers, châteaux d'eau). Positions tirées de la carte seule (`landmarksNear`, `landmarkAt`), pièces fixes cuites dans les cellules proches et lointaines, ailes / feux / faisceau animés par `createLandmarkLife`. Option `features.landmarks`.

`seaside.js` : bord de mer (ports avec ponton praticable en voiture, plages, bateaux animés). Positions tirées de la carte seule (`seasideNear`). Option `features.seaside`.
`check-pentes.mjs` : contrôle sans navigateur du terrain au bord des routes (`node common/world/check-pentes.mjs`, à relancer après tout changement de `terrain.js`).

Profil des routes (`terrain.js`, `roadProfile`) : plates au carrefour (jusqu'au bord du village), puis pente limitée (`GRADE`) jusqu'au relief. Talus jusqu'à 200 m en montagne.

`cliffs.js` : falaises de la côte. `cliffLift` relève le terrain (14 m au plus) sur les portions de côte tirées par `cliffZone`, loin des routes ; `makeCliffRocks` pose des dalles rocheuses en strates sur la pente (silhouettes simplifiées au loin). Option `features.cliffs`.

`viewpoints.js` : belvédères au bord des routes, sur les points hauts avec vue (un au plus par carré de 640 m, position tirée de la carte seule : `viewpointNear`, `viewpointAt`). Aire de gravier aplatie au niveau de la route, garde-corps solide, bancs, longue-vue, table, panneau, lampe. Glissières, maisons, panneaux, lieux et repères les évitent. Option `features.viewpoints`.

Piège three r128 : ne jamais partager un matériau entre des `InstancedMesh` avec et sans couleurs d'instance (`setColorAt`) : le rendu plante. Copier le matériau (`seaside.js`).
