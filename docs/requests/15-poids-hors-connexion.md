# Poids du téléchargement hors connexion (agent 15, lot 88, après les suppressions)

521 fichiers, **45,9 Mo** sur disque, environ 10,8 Mo une fois compressés en gzip (à vérifier : ce que GitHub Pages compresse vraiment pour les `.glb`). `assets/bibliotheque/` en fait 38,1.

## Quoi faire, du plus rentable au moins rentable
1. **Compresser les animaux** (`chef/compress_glb.mjs`, décodeur déjà branché) : **22,7 → 10,8 Mo** mesuré sur une copie (12 fichiers réécrits). Ils n'ont aucune texture, donc le blocage noté dans `PERFORMANCE.md` (UV et `KHR_texture_transform`) ne devrait pas les toucher. **Rendu non vérifié**, et l'outil signale des squelettes élagués : regarder chaque animal en mouvement avant d'activer. Propriétaire : agent 9.
2. **À défaut, retirer les animations jamais jouées** : au moins 4,9 Mo (`Attack_Kick`, `Gallop_Jump`, `Idle_2_HeadLow`, `Idle_Headlow`, `Idle_HitReact2`, `Jump_toIdle` / `Jump_ToIdle`), d'après la table `CLIPS` de `common/creatures/glb.js`. Git garde les originaux. Propriétaire : agent 7.
3. **Choix de Noé** : un seul cheval au lieu de deux (−2,2 Mo).
4. **Train et village** : 0,1 à 0,3 Mo chacun une fois en gzip. Rien à faire de plus.
5. `three.min.js` : à garder.

## Les 30 plus gros fichiers (Mo bruts, Mo gzip)
| brut | gzip | fichier (`assets/bibliotheque/` sauf mention) |
|---|---|---|
| 2.22 | 0.62 | `animaux-animes/Horse.glb` |
| 2.21 | 0.62 | `animaux-animes/Horse_White.glb` |
| 2.18 | 0.60 | `animaux-animes/Donkey.glb` |
| 2.04 | 0.54 | `animaux-animes/Stag.glb` |
| 2.01 | 0.51 | `animaux-animes/Deer.glb` |
| 1.92 | 0.54 | `animaux-animes/Cow.glb` |
| 1.92 | 0.55 | `animaux-animes/Wolf.glb` |
| 1.92 | 0.54 | `animaux-animes/Bull.glb` |
| 1.91 | 0.54 | `animaux-animes/Fox.glb` |
| 1.85 | 0.51 | `animaux-animes/Husky.glb` |
| 1.75 | 0.47 | `animaux-animes/ShibaInu.glb` |
| 1.13 | 0.13 | `train/Locomotive_Front.glb` |
| 0.78 | 0.29 | `animaux-animes/Alpaca.glb` |
| 0.68 | 0.08 | `train/CargoTrain_Front.glb` |
| 0.60 | 0.15 | `vendor/three/three.min.js` |
| 0.59 | 0.07 | `village-medieval/Mill.glb` |
| 0.59 | 0.05 | `train/CargoTrain_Wagon.glb` |
| 0.56 | 0.07 | `village-medieval/Inn.glb` |
| 0.56 | 0.08 | `village-medieval/Blacksmith.glb` |
| 0.55 | 0.05 | `train/Locomotive_Wagon.glb` |
| 0.52 | 0.07 | `village-medieval/House_2.glb` |
| 0.45 | 0.06 | `village-medieval/Stable.glb` |
| 0.42 | 0.05 | `village-medieval/House_1.glb` |
| 0.36 | 0.05 | `train/HighSpeed_Front.glb` |
| 0.36 | 0.05 | `train/HighSpeed_Wagon.glb` |
| 0.34 | 0.04 | `village-medieval/House_3.glb` |
| 0.32 | 0.03 | `train/CargoTrain_Container.glb` |
| 0.32 | 0.04 | `village-medieval/Sawmill.glb` |
| 0.25 | 0.02 | `train/Locomotive_PassengerWagon.glb` |
| 0.24 | 0.04 | `assets/models/vehicles-quaternius/SUV.glb` |
