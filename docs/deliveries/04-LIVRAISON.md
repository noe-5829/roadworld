# Livraison 08-B — véhicules : collisions, explosions en chaîne, réparation du joueur

## MESSAGE POUR LE CHEF
1. **Collisions voiture contre voiture dans le module** : `vehicleCollisions(ctx).update(dt)` une fois par pas, après les `v.step`. Tous les véhicules créés s'inscrivent seuls ; les deux encaissent (selon masses et vitesse relative). Note aux jeux : `docs/requests/8-jeux-collisions-vehicules.md` (Arcade doit retirer son `cars/collide.js` pour ne pas doubler les dégâts).
2. **Destruction = explosion qui touche les voisins** (jusqu'à 7 m, réaction en chaîne).
3. **Réparation du joueur par pièces** : `v.condition()`, `v.repairCost()`, `v.fix(...)`.
4. API compatible. Reste à faire : **les armes montées** (zip suivant).

## En clair (pour Noé)
Quand deux voitures se rentrent dedans, les deux abîment : la plus lourde souffre moins (un camion écrase une citadine). Une voiture détruite explose et peut en faire exploser d'autres autour. Ta voiture cassée peut être réparée en morceaux (roues, capot et portes, vitres, peinture, tôle, feu) avec un prix pour chaque morceau.
Pour essayer : `common/vehicles/demo/index.html` → boutons « Foncer sur une voiture », « Réparer pièces » (le prix de la réparation est dans la ligne d'info).

## Mesuré (Three r128 sous Node)
Face à face berline 60 m/s contre camion : berline 81/180 PV, camion 375/396 ; les deux se séparent (7 m). Explosion d'une citadine à 3,5 m d'une autre à 6 PV : la voisine explose (2 explosions). Berline abîmée (14 PV, 3 roues perdues, 5 pièces détachées, vitres fêlées, coût 861) → pièces réparées une à une, coût 331 → `fix('all')` coût 0. Tous les autres tests (39 modèles, cascades, terrains, dégâts, `.glb`) rejoués : OK. `check-imports` et `check-licenses` : OK.

## Pas fait / limites
Pas de collision voiture contre piéton dans ce lot (c'est au jeu : `crowd.promote` puis `play('dead')`).
