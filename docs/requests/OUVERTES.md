# Demandes encore ouvertes (agent 15, vérifiées sur le lot 106)

« Vérifié » = constaté dans le code ou à l'écran. « À vérifier » = non contrôlé. Une demande réglée : supprimer sa ligne. Nouvelle demande : un fichier à part (voir `README.md`).

## Chef / socle
- Libre sans icône d'onglet : ajouter dans `games/libre/index.html` la ligne `<link rel="icon" …>` d'Arcade (`menu/icon/favicon.svg`). Vérifié.
- Adopter ou non le test d'interface `6-test-interface.py` dans `tools/` (`6-test-interface-agent-1.md`).
- Pause (agent 10) : « Touches » depuis l'accueil ouvre encore le menu « Pause » ; l'ouvrir sur un onglet éviterait que la carte grandisse. Vérifié (`common/ui/pause.js`).
- Modèles encore faits en code : pick-up, camions, moto, tracteur (regarder d'abord `assets/bibliotheque/transports/`). À vérifier.
- `chef/obj2glb.py` : vitres découpées sur `Bus.glb` (contourné) ; contrôler `SchoolBus`. À vérifier.

## Monde et Libre (agents 1, 5, 13)
- Arbres lointains de Libre trop lourds (`9-1-arbres-lointains-libre.md`, agent 1). Ouverte (mesure de l’agent 9).
- Vu de très haut, le sol lointain reste en grandes bandes floues (`common/sky/horizon.js`, agent 5 ; amélioré au lot 105, demande fermée par le chef). Vérifié (capture).
- Voitures garées hors de la route en ville (`1-chef-voitures-garees-ville.md`, agent 13). Vérifié.
- Journal des œufs : styles en ligne et couleurs en dur (`games/libre/eggs/index.js`). Vérifié.
- Collisions voiture contre voiture : `vehicleCollisions` non branché. Vérifié.
- Poids des véhicules (`vehicle:compact` ≈ 18 000 triangles). À vérifier.
- Cascades : après un atterrissage, les textes en haut à droite se superposent (`common/stunts/hud.js`). À vérifier.
- Origine flottante non appliquée (monde et Arcade). Vérifié, confort.

## Chaos Road (agents 2, 8, 10, 14)
- Le simulateur de gains applique `rewardK` à tous les gains, pas le jeu (`t-2-equilibre-gains.md`, agent 2). À vérifier.
- Accueil fait main (`#start`), pas `createTitleScreen` : à fermer si cela convient. Vérifié.
- Verrou du Bolide X : « 0.0 h » au lieu de « 0,0 h » (`cannon/cannon.js`). Vérifié.
- Boutique : « Rien à réparer » puis « Verrouillé » ; « Argent » deux fois dans « Articles » ; blindage, moteur et canon listés dans deux onglets. À vérifier.
- Nuit : sapins proches surexposés par les phares (`sky/sky.js`, intensité 7, essayer 5) ; personnage à pied comme éclairé de l'intérieur. À vérifier.
- Arme sur le toit : chaque boîte projette une ombre, un appel de dessin chacune (`player/weapons.js`). Vérifié.
- Armes : lames et pointes existent dans `common/vehicles` mais ne sont pas proposées. À vérifier.
- Fuite GPU des monstres, boss et étiquettes (dernière mesure : 13 déc.). À remesurer.

## Arcade (agents 3, 12)
- Personnage à 1920×1000 : « Astronaute » déborde et « Robot R-8 » est coupé ; M ouvre la carte sans la refermer (`t-12-arcade-personnage-et-carte.md`, agent 12). Vérifié.
- Raretés : `ui.garage.show` reçoit `rarity` mais pas `sortByRarity` (`6-raretes-champ-rarity-agents-2-et-3.md`). Vérifié.
- Légende sous les cases du HUD, redondante avec les icônes (`6-legende-cases-arcade-agents-3-et-12.md`). Vérifié.
- Pas de `ctx.getShop` (boutique dans le menu Échap). Vérifié.
- Personnages : `personGeo` sert encore au garage et aux piétons sans modèle. Vérifié.
- Tirs : régler `v.damageScale` si les dégâts sont trop faibles. À vérifier.

## Plus tard
- Fiche de voiture commune (`buildVehicleSheet`, `6-fiche-voiture-agents-2-3.md`) : à adopter hors de la boutique garage.
- Brume et apparition du décor : `5-9-brume-pop-in.md`.
- Fermeture du garage et des fiches : nœuds DOM retenus ? À remesurer.
