# Livraison — mission 7, Arcade (v2)

## Fait
- **Branché sur la mission 4** : tous les véhicules viennent de `common/vehicles` (`style: 'voxel'`, `physics: 'arcade'`) — conduite, dérapage, nitro, dégâts nets, flammes de capot, **feux arrière visibles** (vifs au freinage et en marche arrière), hélicoptère de police, chars, blindés, camions de l'armée, voitures de police. La gamme du module remplace mes modèles (22 véhicules jouables dont 3 secrets, rareté et caractéristiques du module). Les **passants** sont la foule du module (`createCrowd`), les **agents et soldats** sont des `createPerson`. Les **effets** (explosions, étincelles, débris, fumée) viennent de `common/fx`.
- **Ville en modèles GLB** (`assets/models/roads`, `buildings`, `nature`) à la place des blocs en code : tuiles de route avec trottoirs et marquages (droites, virages, T, croisements, bouts, variantes à barrières pour les autoroutes), maisons Kenney en couronne autour des blocs, lampadaires, plots, bennes, arbres, cactus, rochers, clôtures. **Chargés une fois, instanciés** (un `InstancedMesh` par modèle pour toute la scène) : ≈ 130-145 appels de rendu.
- **Touches : Z Q S D + flèches** (au volant et à pied), pas de W/A. Aucun son. Aucune triche intégrée. Hors connexion.
- Tout le jeu précédent est conservé : conduite arcade, police 0-6 (barrages, herses, hélicos, chars, soldats), à pied + vol de véhicules, Char qui tire, garage et personnages, 29 types de missions × 3 paliers, 38 easter eggs (cachettes accessibles par rampe), défis à balise, écrans titre / missions / fin de partie, HUD `arcade`.

## Vérifié (Chromium sans carte graphique, rendu logiciel)
Titre, garage (véhicules du module), partie, conduite sur les tuiles de route, collisions avec bâtiments et décor, police niveau 5 et 6 (poursuite, tirs), sortie / montée à pied, tir du char, easter egg ramassé, tableau des missions, fin de partie, 5 biomes visités, robot au clavier : **aucune erreur console**. `node tools/check-imports.mjs` : aucune erreur dans `games/arcade/`.

## Pas fait / limites
- **Pas testé sur une vraie carte graphique**, ni au tactile / à la manette (le bouton rouge répond au toucher, mais pas de stick virtuel).
- Les modèles de maisons Kenney sont des **maisons de banlieue** : la « ville » est une ville basse et dense (pas de gratte-ciel dans le kit). Les toits des maisons ne sont pas atterrissables.
- Resté en code : sol en aplats, rampes, plateformes d'easter eggs, station-service, port, piste, derrick (pas de modèles équivalents dans les kits fournis).
- Les personnages **jouables** (12, avec chapeaux et avantages) et les animaux gardent leurs modèles en blocs d'Arcade : le module `people` n'a pas ces variantes.
- Pas d'agents qui remontent dans les véhicules ; pas de mission « sauver quelqu'un » ; pas de ponts au-dessus des routes (seulement au-dessus de la mer, tuiles de route sur l'eau).
- `precache.json` / `sw.js` (chef d'orchestre) doivent inclure `games/arcade/` pour le hors-ligne.
- Équilibrage (prix, difficulté, fréquence des défis) à ajuster en jouant.
