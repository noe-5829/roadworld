# Modèles 3D (GLB) — fournis par Noé, tous CC0

| Dossier | Pack | Contenu | Pour |
|---|---|---|---|
| `vehicles/` | Kenney Car Kit 3.1 | 50 GLB : `sedan sedan-sports hatchback-sports suv suv-luxury van truck truck-flat delivery delivery-flat taxi police ambulance firetruck garbage-truck race race-future tractor tractor-police tractor-shovel kart-*`, roues `wheel-*`, débris `debris-*` (pare-chocs, portes, pneu…), `box`, `cone`. Texture partagée `Textures/colormap.png`. | agent 4 (véhicules, dégâts), 6, 7 |
| `vehicles-quaternius/` | Quaternius Realistic Car Pack (converti OBJ→GLB par `chef/obj2glb.py`) | `Cop NormalCar1 NormalCar2 SUV SportsCar SportsCar2 Taxi` — couleurs unies par matériau, **pas de texture**, pas de roues séparées. 1 unité = 1 m, Y vers le haut. | variété du trafic, police Arcade |
| `roads/` | Kenney City Kit Roads | 95 GLB : routes droites/virages/carrefours, trottoirs, ponts, feux, panneaux, barrières. `Textures/colormap.png` | agent 5 (Libre), 7 (Arcade) |
| `buildings/` | Kenney City Kit Suburban 2.0 | 40 GLB : maisons `building-type-*`, allées `driveway-*`, clôtures, arbres. | agent 5, 7 |
| `nature/` | Kenney Nature Kit (sous-ensemble : 173 sur 329) | `tree_* rock_* stone_* plant_* flower_* grass* log* stump_* cactus* mushroom* fence_*` | agent 5, 6 |

Les 329 modèles complets, les falaises, ponts, tentes… restent chez Noé (jeux aset.zip) : demande-les au chef si besoin.

## Utilisation
- Chargement : `vendor/three/GLTFLoader.js` (voir `docs/requests/1-chef-gltfloader.md`). Charge **une fois** puis `scene.clone(true)` pour chaque instance (trafic, arbres…).
- Chemin relatif au site : `assets/models/vehicles/sedan.glb`. Le jeu doit rester **jouable hors connexion** : jamais d'URL externe ; ces fichiers sont dans `precache.json` (le chef le régénère).
- Les modèles Kenney regardent vers **+Z** et mesurent environ 1 à 1,6 unité de large ; **vérifie l'échelle et l'orientation** de chaque famille avant de l'intégrer, et sers-toi des matériaux `colormap` pour **repeindre** (cloner le matériau, changer `color`).
- Couleurs : respecter la règle sRGB du projet (`common/core/color.js`, `docs/ARCHITECTURE.md`) : les teintes sont fidèles seulement si le rendu est configuré comme le reste du projet.
- Quand un modèle n'est pas disponible (chargement en cours/échec), garde le modèle de secours en code pour ne jamais bloquer le jeu.

## Bibliothèque Quaternius (10 déc.)
Les packs de Noé (nature, arbres, fermes, village médiéval, train, animaux animés, dinosaures) sont dans `assets/bibliotheque/` (voir son `README.md`). Seuls les modèles référencés par le code partent hors connexion.

