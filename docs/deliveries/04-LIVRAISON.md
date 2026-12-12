# Livraison 08-C — véhicules : armes montées (fin de la fiche)

## MESSAGE POUR LE CHEF
1. **Armes montées sur les véhicules** (tâche 3 de `docs/TRAVAIL/agent-8-vehicules.md`) : mitrailleuse, lance-roquettes, canon, lames, pointes ; modèles, points de fixation, tir, rechargement, 5 niveaux. `v.mountWeapon(type, { level })`, `v.upgradeWeapon(type)`. Note pour les jeux : `docs/requests/8-jeux-armes-montees.md` (touches de tir, boutique, cibles du jeu via `weaponSystem(ctx).addTargets`). API existante inchangée ; tout est optionnel.
2. **Fiche terminée** : 1 (trafic Quaternius, liste de ce qui manque) → zip 08-A · 2 (trois looks + Bolide X) → 08-A · 4 (collisions, explosion, réparation) → 08-B · 3 (armes) → ce zip · 5 (air, cascades, rotor) → zip 08 · 6 (`manifest.js` à jour, `AGENT.md` corrigé, réponse dans `9-4-manifeste-modeles.md`) → 08-A.
3. Reste ouvert pour toi : demander à Noé des packs Quaternius de véhicules (`8-chef-packs-vehicules-quaternius.md`), et que les jeux appellent `preloadVehicles` à l'init, `vehicleCollisions(ctx).update(dt)` après les `v.step`, et branchent les touches de tir.

## En clair (pour Noé)
Tes voitures peuvent maintenant porter des armes, achetées et améliorées jusqu'au niveau 5 :
- **mitrailleuse** sur le toit (tourelle qui suit la visée), de plus en plus de canons, de coups par seconde et de balles ;
- **lance-roquettes** sur le capot : salves de 2 à 8 roquettes, qui se guident toutes seules à partir du niveau 3 et soufflent les voisins ;
- **canon** à l'arrière : gros obus qui retombent en arc, avec un gros souffle ;
- **lames** (scies devant les roues) et **pointes** (barre à pointes devant) : elles ne tirent pas, mais font beaucoup plus de dégâts quand on percute (pointes de face, lames de côté).
Chaque arme a son chargeur et se recharge toute seule quand il est vide. Pour essayer : `common/vehicles/demo/index.html` → boutons « Armer niv. 1 », « Améliorer armes », puis F (mitrailleuse), G (roquettes), H (canon), T (recharger). Captures : `common/vehicles/demo/captures/10-*` et `11-*`.

## Fait
`weapons.js` (nouveau : modèles par niveau, points de fixation par emplacement, tourelles, système de projectiles instancié, balles / roquettes / obus à l'arc, souffle, guidage, chargeurs et rechargement, niveaux et prix indicatifs), `vehicle.js` (`mountWeapon`, `unmountWeapon`, `weapon`, `upgradeWeapon`, `fire`, `rearm`, dégâts de bélier par direction), `damage.js` (`v.hurt` : dégâts directs en points de vie), `collisions.js` (avance des projectiles), `fx` (flash de bouche, flammes libres pour les roquettes), démo, `AGENT.md`.

## Mesuré (Three r128 sous Node)
Berline Goofy armée de 5 armes : 18 appels de rendu en tout (7 pour la voiture, 1 à 4 par arme). Mitrailleuse : 9 coups/s niveau 1 (cadence exacte), 91/100 après 1 s, rechargement automatique à vide. Roquettes : cible 265 → 120 PV. Canon : cible 180 → 106 PV et deux voisines à 3 m 180 → 117 et 120 (souffle) ; une destruction par arme notée (`weapon:kill`). Pointes niveau 5 : bélier 154 → 60 PV contre 154 → 154 sans pointes (le tireur garde 154). Les 13 autres essais (39 modèles, cascades, terrains, dégâts, collisions, `.glb`, démo) rejoués : OK. `check-imports` et `check-licenses` : OK.

## Pas fait / limites
Pas de navigateur ni de carte graphique : captures par mon moteur de rendu, tirs et explosions vérifiés par des chiffres, pas à l'œil. Pas de tir sur les piétons tant que le jeu ne les déclare pas (`addTargets`). Les prix de montée sont indicatifs. Aucun son (événements prêts).
