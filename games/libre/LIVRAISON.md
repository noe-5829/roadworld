# Livraison — Libre (mission 5), version modèles GLB + module véhicules

## Fait
- **Ville et villages avec les modèles** `assets/models/roads` (tuiles de route, carrefours, lampadaires, panneaux), `buildings` (21 maisons, clôtures, jardinières, arbres de jardin) et `nature` (arbres, buissons, rochers, cactus). Grille de rues de 60 m (une tuile = 10 m), îlots : centre = grosses maisons agrandies, couronne = maisons, banlieue = maisons avec jardins, parcs. Villages : maisons tournées vers la place, « mairie », pierre, lampadaires. Les anciens blocs en code (`cities/code.js`, `vegetation/templates.js`) ne servent plus que de **modèle de secours** si un GLB manque.
- **Chargement une seule fois** (`models/index.js` : `ctx.loader`, cache) ; chaque GLB est converti en gabarit (couleur de la palette Kenney cuite dans les sommets) puis **recopié dans la géométrie de la cellule** : routes + maisons + arbres + relief = toujours le même appel de rendu par cellule.
- **Allègement automatique** (`game.js`) : toutes les 3 s, si moins de 30 images/s, le jeu réduit le nombre d'objets (arbres des nouvelles cellules, faune, trafic) jusqu'à 25 %, sans toucher à la qualité ; il remonte quand ça va mieux (> 52 i/s).
- **Voitures du module 4** : `createVehicle` (lowpoly, physique réaliste, détail haut, halos) pour le joueur : sauts sur les rampes, collisions avec le monde (`v.world` : sol, obstacles avec normale, surface : route / herbe / sable / neige / eau), dégâts nets, **feux arrière visibles**, phares la nuit ; vue intérieure du module (pavillon, montants fins, tableau de bord bas, rétroviseur, **sapin**), préchauffée à la création. Mon ancienne physique, mon habitacle et mes feux sont supprimés.
- **Trafic** (`traffic/index.js`) : voitures du module (`createTrafficPicker`, `detail: 'low'`, jamais le modèle ni la couleur du joueur) qui roulent à droite sur les grandes routes, gardent leurs distances, s'allument la nuit ; choc avec le joueur via `ram` ; au plus `tier.maxCars` (10 max) × allègement ; retirées au-delà de la distance de vue.
- À pied : `createPerson`. Touches Z Q S D + flèches. Aucun son. Aucune triche. Hors connexion.

## Pas fait / à savoir
- **Rien n'a été testé dans un navigateur** (consigne). Syntaxe vérifiée (`node --check`) et `tools/check-imports.mjs` : aucune erreur dans `games/libre` (les 2 erreurs signalées sont dans `games/goofy`).
- Les routes en dehors des villes restent les rubans en code (elles suivent le relief) ; les tuiles Kenney ne servent que dans les villes. Les rues de ville sont plates (le sol est aplati autour).
- Orientation des tuiles / maisons déduite des fichiers (routes le long de X, façades vers +Z) ; échelles : tuile 10 m, arbres Kenney nature ×5. Si l'aspect est faux, tout se règle dans `models/catalog.js`.
- Pas de gratte-ciel dans les packs : le centre-ville utilise des maisons agrandies (×2,4 à 3,2).
- Le trafic ne tient pas compte des carrefours de ville ni des tremplins ; il ne roule que sur les grandes routes.
- Train : non commencé (`docs/requests/5-chef-train.md`).
