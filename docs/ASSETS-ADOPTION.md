# Adoption des assets (consigne de Noé, 14 déc. 2026)

> « Il faut utiliser les assets un maximum, je t'ai donné des assets, ce n'est pas pour rien. »

**Règle d'équipe** : avant de coder un décor, un arbre, une maison, un animal ou un véhicule à la main, on prend le modèle dans `assets/bibliotheque/` (et `assets/models/vehicles-quaternius/`). Un modèle codé à la main n'est accepté que si la bibliothèque n'a rien d'équivalent — et il faut le dire dans `LIVRAISON.md`. Arcade reste voxel codé (indépendant).

**Mesure** : `node tools/assets-usage.mjs` (modèles de la bibliothèque réellement référencés par le code). Départ le 14 déc. : **24 / 316 (8 %)**. **Chaque `LIVRAISON.md` indique la ligne « assets utilisés : N modèles (dossiers…) »** et le coût (triangles, appels de rendu). Cible : ≥ 50 % d'ici la fin de la vague, en priorité les dossiers à 0.

## Qui utilise quoi

| Dossier | Agent | À faire |
|---|---|---|
| `nature-ultimate/` (150), `nature-simple/` (13), `arbres-stylises/` (45) | **1** (monde commun, Libre) | tous les arbres, buissons, rochers, cactus, palmiers, saules (marais), souches, troncs, blé/maïs, fleurs : par biome (bouleaux → `BirchTree_*`, neige → `*_Snow_*`, désert → `Cactus_*`, marais → `Willow_*`, `Lilypad`). Remplace les arbres codés. |
| `village-medieval/` (44), `ferme-batiments/` (13) | **1** | villages et fermes de Libre : maisons, auberge, forge, église, puits, étals, charrettes ; granges, silos, moulins en plaine. Routes et villages ensemble. |
| `train/` (14) | **5** | rails droits/courbes (si la voie suit le relief), wagons : finir le train de Libre. |
| `transports/` (12) | **8** (trafic Libre et Goofy) | bus, bus scolaire, taxi, ambulance, tram, vélos, feux, panneaux, cônes : trafic et décor de ville. |
| `animaux-animes/` (12) | **7** puis **5** (Libre) | Goofy : bêtes animées. Libre : `loadLibrary` puis faune (`games/libre/wildlife`) : cerf, loup, renard, cheval, vache… |
| `animaux-ferme-statiques/` (7), `dinosaures-statiques/` (6) | **7** (Goofy) | décor de fermes ; dinosaures comme monstres/boss de Goofy (animation par le code : balancement, respiration, pas). |
| véhicules (`assets/models/vehicles-quaternius/`) | **4** | déjà utilisés : garder. |

## Contraintes de rendu (ne pas faire ramer le M1)
- Charger chaque GLB **une fois**, puis **`InstancedMesh`** (un lot par modèle et par matériau) : jamais un `clone` par arbre dans la scène.
- Version simplifiée ou billboard au-delà de ~80 m ; pas de chargement au démarrage : après « Jouer », par priorité (agent 9 : banc de chargement).
- Les GLB sont uniquement ceux référencés dans le code (le précache hors connexion les détecte).

## Suivi
Le chef relance `tools/assets-usage.mjs` à chaque livraison et note le pourcentage dans `docs/STATUS.md`.
