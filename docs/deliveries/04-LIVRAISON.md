# Livraison 08 — véhicules (retours de Noé du 6 décembre et suivants)

## En clair (pour Noé)
**Ce qui change**
- **Les véhicules sont beaucoup plus solides** : une voiture arcade encaisse environ 4 fois plus qu'avant (berline : 180 PV en Arcade, 200 en Libre, 240 en Goofy, avec des pertes réduites). Réglage par `physics`.
- **La voiture de Libre n'est plus lente** : 224 km/h en pointe, 0 à 100 km/h en 3 secondes. La vraie cause de la lenteur : hors route, la vitesse était plafonnée à 86 km/h ; ce plafond est maintenant de plus de 200 km/h sur l'herbe.
- **Le terrain compte** (route, terre, herbe, sable, neige) : accélération, freinage, glisse, vitesse max et direction changent. Berline en Libre, 12 s plein gaz : route 224 km/h, terre 145, herbe 117, neige 97, sable 81 ; freinage depuis 90 km/h : 18 m sur route, 24 m sur neige.
- **Plus de freinage en l'air**, et des **cascades** : en l'air, Z/S fait un saut périlleux, Q/D un tonneau (Arcade et Goofy). Si on retombe sur le toit, la voiture se remet sur ses roues avec des dégâts. Les points de cascade peuvent se brancher sur l'événement `vehicle:stunt`.
- **L'hélicoptère a son rotor** : 4 pales à pointes rouges, rotor de queue, et un disque flou quand ça tourne vite.
- **La voiture d'évolution de Goofy a ses trois looks** : la verte moche, la rouge, la jaune (réglage `tier`).
- **Les dégâts se voient** : peinture éraflée autour des chocs, vitres fêlées en mosaïque, caisse qui s'affaisse quand une roue part, étincelles quand la voiture est presque morte, en plus des creux nets et des flammes de capot.
- **Les modèles Kenney et Quaternius** sont utilisés en style lowpoly (Libre, Goofy) : 24 modèles du catalogue + 10 nouveaux (SUV de luxe, camion de livraison, camion-poubelle, etc.). Le modèle en code reste en secours. Arcade (blocs) garde ses blocs.
- **Camions** : les roues étaient cachées dans la caisse (camion orange, camion de pompiers rouge) et des faces se superposaient (scintillement) : corrigé sur tous les modèles. Roues en blocs refaites (plus de dalles noires), **kart et moto refaits**.

**Comment l'essayer, sans rien installer** : ouvre `common/vehicles/demo/index.html` (garage : ◀ ▶, boutons Choc, Explosion, Flammes, Vue intérieure, Sapin, bouton « Modèle .glb / code », sable à droite, neige à gauche). Les captures sont dans `common/vehicles/demo/captures/` (9 images).

**Ce que tu as à faire** : rien de plus que donner ce zip au chef. Pour que la voiture du joueur ait le modèle Kenney, Libre et Goofy doivent appeler `preloadVehicles` à l'init (note `docs/requests/8-jeux-preload-modeles-glb.md`).

**Ce que je n'ai pas pu faire**
- Je n'ai pas pu lire la liste de tâches : le lien contenait « NN » à la place du numéro et l'API GitHub n'a rien renvoyé. J'ai traité les tâches de ton message (pas de freinage en l'air, rotation en l'air, rotor, trois looks, dégâts visibles) et celles de l'« Agent 8 ». Si l'issue en contient d'autres, donne-moi son numéro.
- Pas de navigateur ni de carte graphique : les captures viennent de mon petit moteur de rendu (sans ombres ni éclairage du jeu), et je n'ai pas mesuré la fluidité réelle.
- « Un véhicule possédé s'affiche de façon moche dans le garage d'Arcade » : le module ne traite pas un véhicule possédé autrement qu'un autre. Ce que j'ai trouvé de moche : les roues en dalles noires, le kart (plat comme un caddie) et la moto ; tout est refait. Je n'ai pas vu le vrai garage : si c'est encore moche, donne-moi le modèle et la peinture.
- Le « camion à benne orange » et le « camion rouge » : j'ai supposé `truck` et `camion_pompiers` (les deux seuls camions à cette couleur) ; si c'est un autre modèle, dis-lequel.

## Fait (technique)
- `physics.js` : préréglages (`hpMul`, `dmgMul`, `terrain`, `airSpin`…), `realistic` à 76 m/s, sols à 4 coefficients (traction, freinage, glisse, vitesse, traînée), lecture de `world.surface` toutes les 1,2 m, pentes, `state.surface`/`state.grip`, plus de frein/poussée en l'air, compteur de vol.
- `vehicle.js` : assiette en quaternion pendant le vol (`pitch`, `roll`, `yaw`), réalignement et dégâts à l'atterrissage, événement `vehicle:stunt`, affaissement sur roue perdue, `v.evolve(tier)`, disques de rotor, `tier`, `source`, demande en arrière-plan des `.glb`.
- `glb.js` (nouveau) : chargement unique via `ctx.loader`, cuisson des modèles Kenney/Quaternius en couches (peinture repeignable, vitres, feux, vraies roues, débris `debris-*`), `preloadVehicles`, `requestGlb`, événement `vehicles:glb`.
- `catalog-glb.js`, `catalog-evo.js` (nouveaux) ; `catalog-voxel.js` (kart, moto, rotor, feux de l'hélico, vitres) ; `build.js` (roues apparentes, `separateCoplanar`, gabarits par `tier`, source) ; `deform.js` (éraflures) ; `damage.js` (vitres en mosaïque, débris `.glb`, étincelles) ; `interior.js` (habitacle simplifié pour les `.glb`) ; `materials.js` ; `traffic.js` (variété avec les nouveaux modèles) ; démo mise à jour.
- `common/fx` et `common/people` : inchangés (je garde le correctif du chef sur `particles.js`).

## Mesuré (vrai Three r128 sous Node, sans GPU)
- 39 modèles dans le catalogue ; triangles : modèles en code ≤ 18 000 au niveau haut ; `.glb` de 2 800 à 9 100 au niveau normal ; 7 appels de rendu par voiture.
- Cascades (berline Goofy sur rampe) : saut périlleux, tonneau et retombée sur le toit mesurés ; freinage en l'air : 0 image.
- Feux arrière rouges au repos et plus vifs au freinage sur les 39 modèles.
- Tous les modèles se créent en lowpoly et en blocs, avec et sans `.glb` chargé ; dégâts, réparation, explosion, vue intérieure et sapin essayés sur 8 modèles `.glb` ; la démo « garage » a tourné 600 pas avec un faux navigateur.
- `tools/check-imports.mjs` et `tools/check-licenses.mjs` : OK.
- Bogues trouvés et corrigés pendant les essais : roues cachées des camions ; vitres du camion de pompiers qui scintillaient et vitre de la citerne enfouie ; feux de l'hélico flottant sous la queue ; habitacles `.glb` encombrés par ma planche de bord ; capot, feux et pare-chocs enfouis dans le biseau ; creux « bosselés ».

## Demandes ouvertes (`docs/requests/`)
`8-goofy-evolution-tier.md`, `8-jeux-preload-modeles-glb.md`, `8-arcade-solidite-et-garage.md`.

## Écart à la mission
Les `.glb` ne sont utilisés qu'en style lowpoly (Arcade garde ses blocs). Sans `preloadVehicles`, la voiture du joueur créée à l'init garde le modèle en code. Aucun son, hors connexion.
