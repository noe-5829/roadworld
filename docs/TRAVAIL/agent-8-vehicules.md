# Agent 8 — Véhicules (`common/vehicles/`)
**Livre petit et souvent** : dès qu'une chose marche, zip avec `MESSAGE POUR LE CHEF` en haut. Economise tes forces : une étape = un zip, pas un gros paquet.

## À faire (dans cet ordre)
0. **Loi de vol + gravité (décision du 9 déc.)** : applique `common/stunts/demo/patches/loi-de-vol-physics.patch` (`git apply`) et mets `realistic.gravity = 16` (arcade 30 et goofy 32 inchangés). Dis à l'agent 9 la valeur finale pour `ramps.js`. Cela règle « collé au sol en pente », « sauts plus faciles » et « on traverse le sol » (vérifier).
1. **Voitures du trafic moches** : choisis les plus jolis modèles déjà dans `assets/models/vehicles*/` ; retire les laids ; liste ce qui manque et dis au chef quels packs demander (CC0).
2. **Trois looks de la voiture de Goofy** : verte moche → rouge → jaune ; puis **Bolide X** (voiture finale).
3. **Armes montées sur la voiture** : mitrailleuse, lance-roquettes, lames et pointes, canon : modèles, points de fixation, tir, rechargement, amélioration par niveaux.
4. **Collisions** : choc voiture/voiture = dégâts pour les deux ; destruction = explosion ; casse de la voiture du joueur (réparation par le joueur).
5. Pas de freinage en l'air, rotation en l'air, rotor.
6. Tout le reste de `docs/requests/4-*` et `9-4-manifeste-modeles.md`.
