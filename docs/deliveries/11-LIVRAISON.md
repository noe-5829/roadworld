# Livraison — mission 11 · Créatures v3 : animaux réalistes, faune d'ambiance (oiseaux, poissons, insectes), instances + niveaux de détail

Base : `main` au lot 8 (`96cedc5`). Seul `common/creatures/` est modifié ; `games/` et le reste sont intacts. **Ce zip cumule** les deux livraisons précédentes qui ne sont pas encore dans `main` (alias des biomes du monde, `maxThreats`, règle des monstres, animations, foules instanciées, ambiance v1).

## Fait
1. **Animaux réalistes** (`wildlife.js`, nouveau) : troupeaux avec chef et formation (sans se traverser) ; alternance **brouter / se déplacer** ; **regard** (la tête suit le joueur, ±63°, `lookAt`) ; **alerte** (immobiles, tête haute, face à la menace) ; **fuite** de tout le troupeau (réaction décalée, course à l'opposé, virages inclinés, accélération progressive) dont la distance **grandit avec la vitesse du joueur** ; retour au calme ; `scare(x, z, r)` pour un événement brusque. Tempérament par espèce (`BEHAVIOUR` : cerf 28 m, ibex 24, loup 14, vache 9, lézard 6, chien 0). Marche : pas → trot → galop avec la vitesse, corps penché dans les virages. Les plans de `planSpawn` portent maintenant un numéro de troupeau.
2. **Faune d'ambiance de Libre** : oiseaux (5 espèces) et poissons (2), plus **4 insectes** : papillons (vol qui flâne), abeilles (élans et pauses), libellules (au-dessus de l'eau), de jour ; **lucioles** la nuit (matériau non éclairé : elles brillent, clignotent). `createAmbientLife` gère tout, par biome du monde, avec `maxInsects` et `insectRadius`.
3. **Instances + niveaux de détail** (`crowd.js` réécrit) : LOD 0 (modèle complet animé, un appel par pièce), **LOD 1 (modèle fusionné en pose de repos, 1 seul appel par foule, plus d'animation)**, LOD −1 (loin ou **derrière la caméra** : rien). Seuils selon la taille de la bête, hystérésis. **Instances compactées à chaque image** : une instance masquée ne coûte plus rien au GPU. Une foule partagée (`crowds`) sert wildlife et ambient, mise à jour une seule fois par image.
4. Démo : mode **Troupeaux** (le joueur traverse, états calmes/alertes/en fuite affichés, la vitesse du joueur se règle au curseur), ambiance avec étang, insectes et lucioles, compteurs de LOD. `AGENT.md` à jour.

## Mesures (démo, Chromium sans écran, rendu **logiciel**)
| Scénario | Appels de rendu | Triangles | CPU / image |
|---|---|---|---|
| 80 animaux individuels | 428 | 78,8 k | 8,0 ms |
| 80 animaux instanciés + LOD | **73** | 73,6 k | **2,2 ms** |
| 28 animaux en troupeaux (alerte, fuite) | **28** | — | 1,2 ms |
| Ambiance de jour : 24 oiseaux, 40 poissons, 60 insectes | **49** | 45 k | 2,6 ms |
| Même ambiance de nuit (lucioles) | **16** | 21 k | 1,6 ms |
Correction trouvée en route : avant le compactage, les instances « masquées » restaient soumises avec une matrice nulle (le compteur affichait 140 k triangles pour 80 animaux).

## Vérifié
Contrôle visuel (captures jointes à part) : troupeaux, ambiance de jour et de nuit, galerie d'ambiance, foule voxel. Console sans erreur sur 6 pages de démo. Sous Node (Three r128) : **232 variantes de modèle** (30 créatures × 2 styles × variantes × avec et sans maillage), toutes animées à plusieurs vitesses avec regard, alerte, virage et plané : **aucune valeur invalide**, y compris matrices et géométries fusionnées. Scénario chiffré (3 cerfs, joueur à 1,4 m/s) : alerte à 56 m, fuite à 29,6 m, retour au calme à 73 m ; le chien ne fuit pas ; `scare` fait fuir tout le troupeau. Ambiance sur 30 s, 30 s de nuit, retour de jour : espèces qui changent, 0 position invalide. `check-imports` : rien dans `common/creatures/` (plus gros fichier : 217 lignes). Un bug de ma part (pivot d'aile indéfini, insectes) a été trouvé par ce contrôle et corrigé avant livraison.

## Pas fait / limites
- **Pas de mesure sur un vrai M1** : les appels de rendu et les triangles se transposent, pas les millisecondes. À regarder avec F3 dans Libre avant de régler `maxBirds`/`maxFish`/`maxInsects`/`density`.
- Au LOD 1, un animal en mouvement à 40 m+ glisse en pose figée (pas de pas) ; c'est le prix de 1 appel au lieu de 5 à 12. Les seuils se règlent (`near`, `far`).
- Les animaux suivent le relief par la hauteur du sol (`groundAt`) mais ne s'inclinent pas sur la pente ; pas d'évitement d'obstacles hormis `accept(x, z)` (eau, route…). Pas de prédateurs qui chassent, pas de reproduction.
- Les insectes sont très petits (grossis ×1,2 à ×4) : ils se voient à moins de ~30 m. Les oiseaux ne se posent pas (disparaissent loin de l'œil la nuit) ; les poissons ne sautent pas.
- Libre doit fournir `waterAt` (poissons, libellules) et `biomeAt`. Pas de nouvelle faune terrestre pour forêt/savane/jungle/marais.
- Aucun retour d'intégration des agents 1 et 2 n'était disponible.

## Pour le chef / Libre
Libre : un seul `createCrowdSet`, passé à `createWildlife({ crowds })` et `createAmbientLife({ crowds })` ; chaque image : `wild.update(dt, { x, y, z, speed }, monstres)`, `life.update(dt, camera.position, { density: ctx.perf.tier, daylight })`, puis `crowds.update(dt, camera.position, direction de la caméra)`. Goofy : `wild.update` avec la position du monstre en menace pour que les animaux le fuient ; `wild.scare` à l'apparition d'un monstre. Précache : la démo ajoute `wildlife.js`, `ambient.js`, `ambient-models.js`, `crowd.js` (même dossier).
