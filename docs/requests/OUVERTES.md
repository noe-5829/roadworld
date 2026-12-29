# Demandes encore ouvertes (agent 15, mises à jour au lot 107)

« Vérifié » = constaté dans le code ou à l'écran. « À vérifier » = non contrôlé. Une demande réglée : supprimer sa ligne. Nouvelle demande : un fichier à part (voir `README.md`).

## Chef / socle
- Adopter ou non le test d'interface `6-test-interface.py` dans `tools/` (`6-test-interface-agent-1.md`).
- Pause (agent 10) : « Touches » depuis l'accueil ouvre encore le menu « Pause » ; l'ouvrir sur un onglet éviterait que la carte grandisse. Vérifié (`common/ui/pause.js`).
- Modèles encore faits en code : pick-up, camions, moto, tracteur (regarder d'abord `assets/bibliotheque/transports/`). À vérifier.
- `chef/obj2glb.py` : vitres découpées sur `Bus.glb` (contourné) ; contrôler `SchoolBus`. À vérifier.

## Monde et Libre (agents 1, 5, 13)
- Vu de très haut, le sol lointain reste en grandes bandes floues (`common/sky/horizon.js`, agent 5 ; amélioré au lot 105, demande fermée par le chef). Vérifié (capture).
- Poids des véhicules (`vehicle:compact` ≈ 18 000 triangles). À vérifier.
- Cascades : après un atterrissage, les textes en haut à droite se superposent (`common/stunts/hud.js`). À vérifier.
- Origine flottante non appliquée (monde et Arcade). Vérifié, confort.

## Chaos Road (agents 2, 8, 10, 14)
- Boutique « Véhicules », panneau de droite à 1366×768 : la valeur après la flèche (« 53 → … ») est cachée par la barre de défilement (`common/ui`, agent 6). Vérifié (capture agrandie).
- Accueil fait main (`#start`), pas `createTitleScreen` : à fermer si cela convient. Vérifié.
- Nuit : personnage à pied comme éclairé de l'intérieur. À vérifier.
- Boutique : blindage, moteur renforcé et canon automatique listés à la fois dans « Équipements » et « Articles ». Vérifié.
- Arme sur le toit : chaque boîte projette une ombre, un appel de dessin chacune (`player/weapons.js`). Vérifié.
- Armes : les lames existent dans `common/vehicles` mais ne sont pas proposées. À vérifier.
- Fuite GPU des monstres, boss et étiquettes (dernière mesure : 13 déc.). À remesurer.

## Arcade (agents 3, 12)
- Raretés : `ui.garage.show` reçoit `rarity` mais pas `sortByRarity` (`6-raretes-champ-rarity-agents-2-et-3.md`). Vérifié.
- Pas de `ctx.getShop` (boutique dans le menu Échap). Vérifié.
- Personnages : `personGeo` sert encore au garage et aux piétons sans modèle. Vérifié.
- Tirs : régler `v.damageScale` si les dégâts sont trop faibles. À vérifier.

## Plus tard
- Fiche de voiture commune (`buildVehicleSheet`, `6-fiche-voiture-agents-2-3.md`) : à adopter hors de la boutique garage.
- Brume et apparition du décor : `5-9-brume-pop-in.md`.
- Fermeture du garage et des fiches : nœuds DOM retenus ? À remesurer.
