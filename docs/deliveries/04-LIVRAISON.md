# Livraison 04 — véhicules, dégâts, personnages et effets (mission 4)

## En clair (pour Noé)
**Ce que tu reçois**
- **28 véhicules** jouables : 13 de la route (citadine, berline, taxi, sportive, SUV, pick-up, fourgonnette, ambulance, camion, bus, patrouille, intercepteur, fourgon d’intervention) et **15 originaux en blocs** pour Arcade (hélico de police, char, camion militaire, buggy, moto, tracteur, bouteur, camion de pompiers, citerne, limousine, monster truck, kart, blindé, bolide, camion à glaces). Tous existent en style lowpoly **et** en style blocs.
- **Les dégâts** : creux **plats et nets** (j’ai refait la déformation après ton retour : plus de bosses au hasard, des plis légers, mieux vaut peu que moche), capot / portières / pare-chocs / rétroviseurs qui s’arrachent, vitres fêlées, roues qui partent, puis **flammes sur le capot** quand la vie est basse, explosion, et une **épave** qui brûle un moment.
- **Les flammes** : de vraies **langues de feu** orange et jaunes, accrochées au capot, qui vivent et s’effilent — **aucune sphère qui gonfle**, aucune fumée qui vient vers l’écran.
- **Les feux arrière sont toujours allumés** (rouges) sur tous les véhicules, **plus vifs au freinage** ; phares, feux de recul, gyrophares.
- **La vue intérieure** : pavillon (plafond) gris, **pare-brise dégagé**, montants fins, tableau de bord bas, volant qui tourne, **rétroviseur intérieur avec un crochet où pend le sapin** (il se balance quand on freine ou qu’on tourne).
- **Un trafic qui ne ressemble jamais au joueur** : modèle différent, peinture différente, pas de répétition.
- **Des personnages** (civils variés, policier, GIGN, joueur) qui marchent, courent, sautent, tirent et tombent (ragdoll léger), et **une foule de passants** très légère.
- **Aucun son** et **rien à télécharger** : tout est fabriqué par le code, ça marche hors connexion.

**Comment l’essayer, sans rien installer** : la page `common/vehicles/demo/index.html` (garage : ◀ ▶ pour changer de véhicule, boutons pour abîmer, enflammer, faire exploser, vue intérieure, sapin ; conduite sur un terrain d’essai avec murs, rampe, voitures garées et passants ; `?model=sport&style=voxel`). Et les images `apercu-04-gamme.png`, `apercu-04-creux.png`, `apercu-04-flammes.png`, `apercu-04-interieur.png` (voir « ce qui n’est pas fait » : ce sont des aperçus approximatifs).

**Ce que tu as à faire** : donner ce zip tel quel à l’IA « chef ». Les fichiers `docs/requests/4-*.md` sont des notes pour d’autres IA.

**Ce qui n’est pas fait** : je n’ai eu ni carte graphique ni navigateur. Je n’ai donc **pas pu voir le rendu réel** ni mesurer la fluidité sur ton Mac ; les images d’aperçu viennent d’un petit moteur de rendu que j’ai écrit pour vérifier les formes (sans ombres ni éclairage du jeu). Les flammes sont montrées avec leur vraie texture mais posées à la main sur l’image. Les modèles Kenney / Quaternius n’étaient pas dans le zip : tout est fait en code.

## Fait (technique)
- `common/vehicles/` : `createVehicle`, `listVehicles`, `vehicleInfo`, `createTrafficPicker`, `makeFir` ; 3 maillages fusionnés par véhicule (carrosserie repeignable, éléments fixes, feux) + roues ; un matériau par couleur ; physique `arcade` / `realistic` / `goofy` (rampes et envol, nitro, saut, vol et turbo en Goofy, hélico, chenilles + tourelle) ; collisions par cercles contre `world.blocked` ; dégâts, PV, détachement, roues, flammes, explosion, épave, réparation ; vue intérieure ; `ram` (la masse compte : la police fait mal). Détail dans `AGENT.md`.
- `common/people/` : `createPerson` (civil ×12 variantes, cop, swat, player ; lowpoly et voxel ; 7 animations par code), `createCrowd` (instancié, 2 poses de marche, `promote` vers un vrai personnage).
- `common/fx/` : `createFx` (une instance par `ctx`), explosion `normal` / `cubes`, étincelles, débris, flammes attachées, fumée sûre, marques de pneus, brûlures.
- `common/vehicles/demo/` : garage jouable. `manifest.js` vide (aucun fichier à charger).
- Corrections demandées : déformation nette, flammes belles sans sphère, trafic différent du joueur, vue intérieure propre avec pavillon et rétroviseur à crochet, feux arrière toujours allumés, aucun son.

## Mesuré (vrai Three r128 sous Node, sans GPU)
- Triangles par véhicule : **niveau haut (joueur) 18 000 au plus (réel : 17 302 max, 10 073 en moyenne)** ; normal 9 432 au plus ; bas (trafic) 4 396 au plus (2 432 en moyenne). Budget de la mission (≤ 20 000) tenu : les mailles grossissent d’elles-mêmes pour y rentrer.
- Appels de rendu : **7 par voiture** (3 maillages + 4 roues), 5 pour l’hélico, 4 pour le char ; effets : **7 au plus** en tout (5 réserves de particules + 2 de marques au sol) ; foule : 2 par variante présente.
- Personnages : 324 triangles (civil), 540 (policier), 492 (GIGN), 420 (joueur) ; voxel environ moitié moins.
- Conduite : berline réaliste, vitesse max 52 m/s, freinage de 52 m/s à l’arrêt en ≈ 35 m ; rampe → 62 images en l’air, 4,8 m d’altitude max ; hélico en vol stationnaire à 10 m ; char à 16 m/s, tourelle sur sa visée ; vol Goofy à 149 m.
- Déformation : déplacement toujours borné (≤ 0,24 m), aucun sommet invalide ; fond de creux plat (le gros des sommets déplacés est à la profondeur voulue).
- Trafic : 20 tirages, jamais la berline du joueur, jamais une peinture voisine du bleu du joueur.
- Feux arrière : rouges au repos et plus vifs au freinage sur les **28 modèles**.

## Contrôles faits
`tools/check-imports.mjs` et `tools/check-licenses.mjs` : OK. Fabrication des 28 modèles dans les deux styles et trois niveaux de détail ; mur à 70 m/s (crash, PV, creux, explosion, épave, événements `vehicle:crash` / `vehicle:destroyed`) ; réparation et remise à neuf ; marche arrière ; rampe ; hélico, char, Goofy, réaliste ; vue intérieure et pendule du sapin ; trafic ; effets et personnages (ragdoll, foule, `promote`) ; la démo « garage » exécutée 600 pas avec un faux navigateur. Aperçus relus : la gamme, les creux (avant / après, 1 à 4 chocs), les flammes, l’intérieur de quatre voitures.
**Bogues trouvés par ces tests et corrigés** : lien manquant entre véhicule et dégâts ; capot, feux et pare-chocs enfouis dans le biseau de la tôle ; bandes de la police qui dépassaient ; creux « bosselés » (bruit supprimé, fond plat, bords lissés sous 22° seulement) ; flammes blanchâtres en plein jour (fusion normale au lieu d’additive) ; yeux du conducteur à hauteur du bandeau de toit (habitacle relevé de 25 %, tableau de bord abaissé, pavillon gris) ; feux de freinage de l’hélico ; tracteur aux roues démesurées.

## Demandes ouvertes (`docs/requests/`, pour d’autres IA)
- `4-chef-contrat-ajouts.md` : inscrire au §8 les ajouts (options, commandes, événements, foule, vue intérieure).
- `4-jeux-integration-vehicules.md` : recette pour brancher le tout (pas de simulation, monde, origine flottante, collisions, trafic, vue intérieure, sons).
- `4-chef-licences-kenney-quaternius.md` : retirer les deux lignes de packs non utilisés si aucun lot ne les ajoute.

## Écart à la mission
- Les modèles GLB (Kenney, Quaternius) n’étant pas fournis, **les véhicules sont construits par code** (profils extrudés en lowpoly, mêmes profils « voxélisés » en blocs) ; `manifest.js` est prêt pour des GLB si on en ajoute.
- **Aucun son** (demande de Noé) : ce lot n’appelle jamais `ctx.audio` ; les événements permettent de brancher le son ailleurs.
