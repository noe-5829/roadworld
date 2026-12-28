# Demandes encore ouvertes (regroupées par l'agent 15, à jour du lot 96 ; lignes réglées retirées au lot 103)

« Vérifié » = constaté dans le code ce jour-là. « À vérifier » = non contrôlé, à fermer ou confirmer en jeu. Une demande réglée : supprimer sa ligne. Nouvelle demande : un fichier à part (voir `README.md`).

## Chef / socle
- Modèles encore faits en code : pick-up, camions, moto, tracteur… (packs Quaternius CC0 à demander à Noé ; regarder d'abord `assets/bibliotheque/transports/`). À vérifier.

## Monde et Libre (agents 1, 13)
- Menu triche de Libre (`games/libre/cheats/`) passé de l'agent 5 à l'agent 13 ; garder `sky.horizon.reset()` au voyage ; « Voiture invincible » non testée.
- Journal des œufs : styles en ligne et couleurs en dur (`games/libre/eggs/index.js`). Vérifié.
- Collisions voiture contre voiture : `vehicleCollisions` n'est pas branché dans Libre. Vérifié.
- Poids des véhicules (`vehicle:compact` ≈ 18 000 triangles, agent 8). À vérifier.
- Origine flottante non appliquée (monde et Arcade). Vérifié, confort.

## Chaos Road (agents 2, 10, 14)
- Accueil encore fait main (`#start`), pas `createTitleScreen` ; visuellement épuré et cohérent : à fermer si cela convient. Vérifié (capture).
- Fuite GPU des monstres, boss et étiquettes (dernière mesure du testeur : 13 déc.). À remesurer.

- `games/goofy/economy/wildlife.js` n'est importé par personne : le code actif est sa copie dans `economy-2.js` (agent 7 : choisir laquelle garder). Vérifié.
- Rareté `mythic` à accepter dans le catalogue de `common/vehicles` (`heli_police`, `char`, `bolide`). Vérifié.

## Arcade (agents 3, 12)
- Raretés : champ et tri communs : voir `6-raretes-champ-rarity-agents-2-et-3.md`. Vérifié (`sortByRarity` absent).
- Pas de `ctx.getShop` (boutique dans le menu Échap). Vérifié.
- L’aperçu du garage utilise encore sa propre géométrie de personnage (`personGeo`, `gfx/people.js`), le jeu utilise `createPerson`. Vérifié.
- Tirs : dégâts à régler avec `v.damageScale` si trop faibles (note de l'agent 8). À vérifier.

## Armes (agents 1, 2, 3)
- Chaos Road a sa mitrailleuse et son lance-roquettes (`player/weapons.js`) ; restent lames/pointes et canon amélioré (agent 8, prix et niveau à donner à l'agent 2).
- `weaponSystem` de `common/vehicles` n'est utilisé par aucun jeu. Vérifié.

## Véhicules et rendu (agents 8, 9)
- Brume et apparition du décor : voir `5-9-brume-pop-in.md`.
- Fermeture du garage et des fiches : nœuds DOM retenus (correctif Arcade en place : le renderer n'est plus recréé). À remesurer.
