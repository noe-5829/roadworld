# Historique du projet (journal du chef, décembre 2026 — archive)

Journal daté, non tenu à jour depuis le lot 97 : les chemins qu'il cite ont pu changer. L'état actuel est dans `STATUS.md`.

Tenu à jour par le chef. Direction décidée le 5 décembre : voir `DIRECTION.md` (Arcade à part ; Libre et Goofy sur un monde commun, **la base est la carte de Goofy**).

## En ligne
`main` = menu Road World + Libre, Goofy, Arcade. Mode hors connexion vérifié le 5 décembre **pour les trois jeux** (réseau coupé : ils démarrent). L'ancienne v17 a été supprimée du dépôt (il reste `legacy/src/` comme réserve de code pour Goofy).

## Modèles 3D
Les packs Kenney et Quaternius sont dans `assets/models/` (galerie : `assets/models/galerie.html`, en local). Libre et Arcade les utilisent ; Goofy n'en charge aucun pour l'instant.

## Missions
| # | Mission | État |
|---|---|---|
| 1 | Socle (noyau) | Livrée. Son désactivé. Demandes de la revue : `createSettings`, `legacySave`/effacer, `audio.beep` (`docs/requests/9-1-*`). |
| 2 | Interface et identité | Livrée. Défaut : ligature « fi » de Pixelify Sans (`9-2-ligature-fi`). |
| 3 | Ciel, météo, rendu | Livrée. |
| 4 | Véhicules, personnages, effets | Livrée. Utilisée par Libre et Arcade ; Goofy doit la brancher. |
| 5 | Monde commun + Libre (Agent 1) | **Étape 3 fusionnée (6 déc.)** : carte et 10 biomes de Goofy dans `common/world/`, chargement par morceaux (< 1 s de calcul, 8 s de budget), 3 niveaux de qualité, montagnes lisses, routes qui ne volent plus, argent (distance + sauts), départ sûr, **premier train** (rails, pas encore montable). Testé à l'écran (max et léger). Reste : villes de Goofy, clôtures, train montable, sauts et tricks (Agent 9). |
| 6 | Goofy | Version sérieuse à brancher sur la mission 4 (agent relancé avec le dépôt à jour). À corriger : Z Q S D (`9-6-touches-zqsd`), 437 appels de rendu. Jeu à finir en premier. |
| 7 | Arcade | **v2 fusionnée (6 déc.)** : branché sur le module véhicules (22 véhicules), foule et effets du module, ville en modèles GLB, Z Q S D, testé sans erreur (titre, partie, mission réussie). Reste : vérifier que la progression est bien sauvegardée en cours de partie (`9-7-sauvegarde-perdue`), pas testé sur carte graphique. |
| 8 | Testeur (Agent 4) | Passe du 6 déc. fusionnée : 0 erreur ; Goofy 409 appels (budget 350), chargements tous < 4 s. |
| 10 | Noyau et interface (Agent 6) | **Livré et fusionné (6 déc.)** : réglages du menu sauvegardés, « Effacer la partie » efface tout, ligature « fi » corrigée, thème Goofy violet, composant `createPanelCycle`. |
| 9 | Relecteur (Agent 5) | Revue du 6 déc. fusionnée : 41 points ouverts (2 bloquants), `docs/REVUE.md`. |

## Règles du projet (décisions de Noé)
- **Aucun son** pour l'instant, dans aucun jeu.
- **Jouable hors connexion** : seulement des fichiers du dépôt, aucun CDN. Bouton « Télécharger pour jouer hors connexion » dans le menu.
- Une **sauvegarde par jeu**, dans le navigateur, avec export/import de fichier ; pas de compte.
- **Triche seulement dans Goofy** (page cachée, bouton discret dans les réglages).
- Licence **MIT**. PC uniquement. Un push par version ; `main` ne change que sur ordre de Noé.

## Liste des choses à faire (dans l'ordre de Noé)
1. Livraison mission 4 → fusion. Puis 5, 6 (sérieuse), 7.
2. Goofy phase B : vrais véhicules de la mission 4, déformation réaliste, vue intérieure (sapin au rétroviseur, un seul compteur d'argent), page de triche, design de l'interface.
3. Libre jouable (monde infini, jour/nuit, easter eggs) ; Arcade jouable (recherche 0–6, missions, garage).
4. Mise en ligne : fusion de `next` dans `main`, test de GitHub Pages, test du bouton hors connexion en https.
5. Optimisation sur MacBook M1 (Zen / Helium) : mesures réelles par Noé.
6. Plus tard : son (priorité la plus basse), train, passerelles entre jeux.
Les idées des amis vont dans `IDEES-AMIS.md`, le détail des demandes dans `BACKLOG.md`.

## Pour les agents
Lire `AGENTS.md`, puis le `AGENT.md` de ton dossier ; ne pas sortir de ton dossier (`OWNERS.md`) ; demander par `docs/requests/`.

## 7 déc. — lot 4 fusionné
Fusionné : Goofy progression (niv. 1–10, violet), Arcade v3, Monde commun + villes + train, Noyau/interface (DA, écran titre), Cascades (`common/stunts/`), Revue 2, Créatures (`common/creatures/`, démo OK). Racine : 626 fichiers hors connexion, 16,4 Mo. check-imports et check-licenses OK.
À faire : Goofy/Libre branchent monde commun + créatures + cascades ; train = décor seulement (à dire à l'agent 1) ; nettoyer fichiers morts Goofy/Arcade.

## 7 déc. (11 h 30) — lot 5 fusionné
Fusionné : revue 3 (agent 5), vague B agent 6 (noyau/interface). Menu, Libre, Goofy testés sans erreur. check-imports et check-licenses OK, racine 626 fichiers.
Vague B lancée (issues #28–#36 + docs/CONSIGNES-VAGUE-B.md). En attente de : agent 1 (train décor, créatures/cascades/boutique Libre), agent 2 (Goofy sur monde commun), agent 3 (Arcade), agent 8 (véhicules en l'air), agent 9 (doc cascades).

## 7 déc. (11 h 45) — lot 6
Fusionné : agent 1 (train décor, `world.surface()`, créatures animaux, cascades, boutique B dans Libre) et agent 9 (contrat des cascades §10, précache vérifié). Libre testé : conduite sans erreur. Reste à régler en jouant : effets de la boutique, saut de rampe, animaux de près.

## 7 déc. (15 h) — lot 7
Fusionné : rapport du testeur (agent 4) : 0 erreur sur toutes les pages, chargement ≤ 3,4 s, Goofy 241 appels / 478 k triangles (budget OK). Demande précache : déjà corrigée. Reste ouvert : Arcade, le bas du hub dépasse à 800×450 (agent 3).

## 8 déc. (7 h 30) — lot 9
Fusionné : créatures v2 (+ ambiance, foule), Goofy évolution de la voiture (verte → rouge → jaune, améliorer U), revue 5, Libre réalisme (agent 1), Arcade (issue #30), cascades v1.1 (repères de rampe). Menu/Libre/Goofy/Arcade/démos créatures et cascades : 0 erreur. Racine : 636 fichiers, 16,5 Mo ; check-imports et check-licenses OK.

## 8 déc. (9 h) — lot 10
Fusionné : agent 1 (textures du sol, panneaux, villageois, reflets du ciel dans l'eau) et agent interface (boutique commune `shop.js`, messages d'erreur, import/export de sauvegarde sécurisés ; mesures de chargement : pages sous 10 s). Menu et Libre : 0 erreur. Racine : 640 fichiers, 16,7 Mo ; check-imports et check-licenses OK.
Points signalés : bande de sol rayée à grande vitesse (z-fighting entre vue lointaine et proche, à vérifier sur ton Mac) ; panneau de village sans texte ; préchargement des modèles .glb à faire par les jeux.

## 8 déc. (15 h) — lot 11
Fusionné : créatures v3 (`wildlife.js`), Libre : voitures garées (collision, position fixe), reflets dans l'eau (arbres/montagnes), relief 3D des routes (bordures), fumée des cheminées ; demande de l'agent interface au socle (textures partagées des .glb, à traiter par l'agent 6 : `docs/requests/10-socle-chargeur-textures.md`). Libre, démo créatures, Goofy : 0 erreur. Racine : 641 fichiers, 16,7 Mo ; check-imports et check-licenses OK.

## 8 déc. (15 h 30) — lot 12
Fusionné : agent 6 (socle) : textures partagées dans `common/core/loader.js` (1 requête par image). Mesures gzip réseau lent : Arcade 27,5 → 21,3 s, Libre 29,4 → 25,5 s. **Encore au-dessus de 10 s** : reste à faire par les jeux (charger seulement la zone de départ, le reste après « Jouer ») et Goofy (118 requêtes). Menu, Libre, Goofy, Arcade : 0 erreur.

## 8 déc. (21 h) — lot 13
Fusionné : agent 1 (Libre : écran jouable d'abord, modèles de la zone de départ puis `world.loadRest()` en arrière-plan). Mesure agent 1 : jouable ≈ 12 s à 1,6 Mb/s bridé (≈ 6 s sans bridage). Reste > 10 s sur réseau lent ; poids restant : moteur `three.min.js`. Le zip était nommé « 06-chargement » mais c'est le travail de l'agent 1 (mission 5). Libre et Goofy : 0 erreur. Fichiers de travail par agent : `docs/TRAVAIL/`.

## 9 déc. (8 h) — lot 14
Fusionné : agent 8 (véhicules : plus solides, terrain qui compte, pas de freinage en l'air, cascades en l'air, rotor, 3 looks de la voiture de Goofy, dégâts visibles, 10 nouveaux modèles), agent interface (menu : carte cliquable, bouton Réglages cubique, barre hors connexion, favicon R jaune sur bleu ; HUD VIE/NITRO, pause à onglets, boutique, gains compacts), agent 1 (maisons par biome, sol de la physique = sol dessiné, carte retirée). Menu, Libre, Goofy, Arcade, démo véhicules : 0 erreur. Racine : 645 fichiers, 16,8 Mo.
Reste : Libre et Goofy doivent appeler `preloadVehicles` (`docs/requests/8-jeux-preload-modeles-glb.md`) ; Goofy affiche encore « Léviathan » dans la boutique (agent 2) ; accueils, boutique réelle, remorquage dépendent des agents 1, 2 et 3.

## Lot 17 — version « double-clic » (9 déc.)
- `portable/` (généré par `chef/build_portable.mjs`) : les 3 jeux et le menu marchent en ouvrant `index.html` depuis le disque (file://), sans serveur ni internet. Pages empaquetées en scripts classiques, modèles/textures embarqués (`rw-pack.js`) et servis par `rw-shim.js`. Le bouton « Télécharger le jeu en .zip » du menu télécharge ce dossier.
- **À relancer à chaque changement de jeu** : `python3 chef/build_root.py && node chef/build_portable.mjs`.
- Goofy : livraison regroupée (modules `economy-1..3`…), anciens fichiers numérotés retirés.

## 9 déc. (soir) — nouveau chef, vague D
Passation reprise. Décisions déléguées par Noé : gravité Libre 16, étoiles de police gardées (vraies étoiles), zips supprimés après 72 h par Noé Project Manager, JSON du gestionnaire validé (`chef/project.json`). Ordre de priorité et consignes : `docs/CONSIGNES-VAGUE-D.md`.

## 9 déc. (soir) — lot 18
Fusionné : **Arcade v5** (agent 3 : monde en blocs voxel construit en code, plus aucun modèle `assets/models/`, accueil 800×450, police d'office, 31 types de missions essayés, 2 bugs corrigés), **Libre nuits** (agent 1 : cycle de 10 min, tombée de la nuit ≈ 1 min, météo qui change toutes les 100–280 s), analyse de l'accueil de Goofy (agent interface : migration bloquée tant que Goofy ne déclare pas ses touches dans `bindings` → à faire par l'agent 2 d'abord). Déjà dans `main` (rien à refaire) : Libre commandes A/Tab/E (agent 1), cascades et rendu lot 1 (agent 9). Passation 1 : liste maîtresse `docs/NOE/DEMANDES-NOE.md` + dictées brutes `docs/NOE/DICTEES/`. Racine : 650 fichiers, 17,0 Mo ; check-imports et check-licenses OK ; Arcade et Libre : 0 erreur (captures vues).
Reste pour Arcade : `repair` sans libellé propre (noyau), dérogation « origine flottante » à confirmer.

## 9 déc. (soir) — répartition du travail et assets
`games/goofy/` est découpé par sous-dossier entre les agents 1, 2, 3, 5, 6, 7, 8, 9 (`OWNERS.md`) ; chaque fichier `docs/TRAVAIL/agent-N.md` a une section « Vague D ». Règle « assets d'abord » dans `AGENTS.md` ; qui utilise quel pack : `docs/CONSIGNES-VAGUE-D.md`. `.gitignore` corrigé : les zips d'`assets-a-trier/` étaient ignorés (`*.zip`), d'où « 0 changed files » dans GitHub Desktop. En attente : Noé pousse les packs, puis « go » → le chef trie dans `assets/models/` et écrit les licences.

## 10 déc. — assets triés
Les 11 packs de Noé sont dans le dépôt. Triés en `assets/bibliotheque/` (10 dossiers, 300+ modèles GLB, CC0, licences ajoutées) : `chef/obj2glb.py` (couleurs unies) et nouveau `chef/gltf2glb.py` (animaux animés, 12 animations conservées). Hors connexion : seuls les modèles **référencés par le code** sont ajoutés (`chef/build_root.py`, `utilises.txt`) → la racine reste à 17 Mo. Écartés / à faire : Public Transport Pack (OBJ sans couleurs), animations des dinosaures et des animaux de ferme (FBX non converti : pas de convertisseur disponible ici). Arbres teintés avec la couleur moyenne de leurs textures. Les zips restent dans `assets-a-trier/` (ignorés par la build).

## 10 déc. — lot 19
Fusionnés : créatures v5 (agent 7), rendu et cascades lot 2 (agent 9 : proxy lointain, page de mesure M1 `common/render/demo/mesure-m1.html`), véhicules 08-B (agent 8 : collisions, explosions en chaîne, réparation par pièces), carrefours (agent 1), testeur zip 2 (agent 4). **Bug bloquant corrigé par le chef** : Goofy ne se relançait pas après une première partie (`PLAYER_MODEL`, deux fichiers). Smoke : Goofy, Libre, Arcade 0 erreur, rechargement après partie OK. **Décision gravité révisée** : Libre g = 14 (la mesure de l'agent 9 donne 33 % de décollages à g = 16, 47 % à 14). Reste ouvert (agent 4) : fuite GPU de Goofy avec monstres, Arcade lent en réseau lent, fuite DOM du garage.

## 10 déc. (matin) — transports
Public Transport Pack récupéré (`assets/bibliotheque/transports/` : bus, bus scolaire, taxi, ambulance, tram, vélos, feux, panneaux), couleurs choisies par nom de matériau. Trois demandes au chef closes ou répondues (`8-chef-packs-vehicules-quaternius`, `9-chef-status-precache`, `5-chef-vitesse-voiture` assignée à l'agent 8).

## 10 déc. (midi) — lot 20
Fusionnés : ciel livraison 1 (agent 5 : lune à phases et halo, cycle de 600 s, étoiles cachées par les nuages, faisceaux de phares partagés `createHeadlightBeams`), trafic de Libre (agent 1 : épave immobile 25 s), Arcade v6 (agent 3 : sol audité, tremplins, boosts, police qui arrête, score). `tools/check-imports.mjs` : les pages `demo/` peuvent écrire un crochet de test. Smoke : Arcade et Libre 0 erreur. Contrat : `createHeadlightBeams` et le rythme par défaut (600 s, météo toutes les 70 à 200 s) n'ajoutent aucune API cassée. Toujours en attente : migration de Goofy sur `common/sky/` (agents 2 et 5), éclairage par pixel du terrain (agent 1).


## 10 déc. (soir) — lot 21
Fusionnés : Goofy livraison 2 (agent 2 : Goofy tourne maintenant sur `common/world/` via la fine couche `games/goofy/world/world.js` ; 0 erreur, 123 appels de dessin, 110 k triangles ; perdus : trafic et piétons de ville, éoliennes, stations-service ; ciel encore v17 ; restent : armes, physique/vol de Libre, onglet boutique dans Échap, HUD) et Libre neige (agent 1 : le grain de texture est coupé sur les surfaces claires, plus de bandes dans la neige). Anciens `world-1..5.js` de Goofy supprimés. **Correctif `PLAYER_MODEL` réappliqué** dans `player-1.js` (la livraison 2 l'avait écrasé) : l'agent 2 doit le conserver. Smoke : Goofy, Libre 0 erreur ; check-imports et check-licenses OK (694 fichiers). Racine 661 fichiers, 16,9 Mo ; portable 22,9 Mo.

## 11 déc. — lot 22
Fusionnés : agent 9 lot 3 (banc de chargement, serveur H2, mesure M1, PERFORMANCE.md), agent 7 étape A (monstres, boss et araignée de Goofy sur `common/creatures`), Goofy sol dessiné (`surfaceAt` = relief affiché). **Chef** : `animals.js` et `bosses.js` d'agent 7 importaient l'ancien monde (`world-1/2`, `render-1`) → remis sur `world.js` / `render.js` ; `render-1.js` et `render-2.js` supprimés (morts). Le zip « agent-3-livraison1 » (icônes NAS) n'est pas Road World : non fusionné. Smoke : Goofy 0 erreur (107 appels, 86 k tris), Libre 0, Arcade 0 ; check-imports OK ; racine 661 fichiers 16,9 Mo.

## 11 déc. — lot 23
Libre : train refait avec le Train Pack (agent 1, livraison 19) : locomotive à vapeur + wagons, fret ou TGV, sens fixe, chargement en arrière-plan (~5 Mo après « Jouer »). Les GLB de `assets/bibliotheque/train/` entrent dans la version hors connexion.

## 11 déc. — lot 24
Goofy : biomes réels du monde commun (agent 1 : `biomeWeights`, `dominant`, `BW` exportés par `common/world`, Toundra incluse ; 10 biomes présents sur 6 400 points). Train de Libre : identique au lot 23. Smoke : Goofy, Libre, Arcade 0 erreur ; check-imports OK. Restent pour Goofy : piétons/trafic de ville, packs nature/maisons par biome, rails.

## 11 déc. (soir) — lot 25 : RETOUR de Goofy à la version stable
Noé : Goofy (monde de Libre) était « ultra bugué » : routes moches qui disparaissent, sol traversable. **Le chef a remis `games/goofy/` dans l'état stable du 9 déc. (v17 : ses propres `world-1..5.js` et `render-1/2.js`, routes et relief d'origine)**. Smoke : 0 erreur ; capture vue : route, arbres, village propres. Le travail de migration (monde commun, livraisons 2 et 3 de l'agent 2, étape A de l'agent 7, biomes, sol dessiné) est conservé dans la branche GitHub **`goofy-common-world`** : il ne revient dans `main` que quand il est jugé aussi bon que la v17 (routes, sol, aucune chute à travers le terrain). Fusionnés quand même : Libre boutique et phares par pixel (agent 1), menu Échap à 4 onglets de `common/ui` (agent 6). Panneaux d'aide/boutique de Goofy encore visibles (à masquer par l'agent 6 sur la v17).

## 11 déc. (nuit) — lot 26
Retour de test de Noé : Goofy stable OK. Corrigé : panneaux d'aide/boutique masqués au départ (H les ramène) ; nitro acceptée aussi avec **Maj** (Tab seul n'est pas fiable sur Mac). À tester par Noé : jauge de nitro qui descend avec Maj ou Tab (si elle ne descend toujours pas, vérifier qu'aucune triche « nitro infinie » n'est active dans la page des triches). Décisions de Noé : fluidité d'abord (chantier agent 9, cible ≤ 150 000 triangles) ; migration sur le monde commun plus tard, seulement si aussi propre.

## 11 déc. (nuit) — lot 27
Jauge de nitro (et toutes les barres du HUD) figée : la transition CSS `steps(5)` du composant `.rw-bar` se relançait à chaque image, la barre ne bougeait presque jamais. Corrigé par `transition: none` dans `common/ui/hud.css` (Goofy, Arcade, Libre). Vérifié dans Chromium : la jauge descend 1,00 → 0,65 → 0,29 → 0,02 avec Maj, puis se recharge. À noter à l'agent 6 : ne pas remettre de transition sur les barres de jeu.

## 12 déc. — lot 28
Fusionnés : véhicules 08-C (agent 4 : armes montées mitrailleuse/roquettes/canon/lames/pointes, `weapons.js`, API facultative), agent 9 lot 4 (`docs/PERFORMANCE.md` ; outil `games/goofy/make-bundle.mjs` non activé), agent 1 vérif. du monde commun (rien trouvé à corriger). Smoke : Goofy v17 0 erreur (**255 appels, 425 k triangles : toujours à alléger**), Libre 0 erreur, Arcade 0 erreur. Attention : l'agent 9 a mesuré la branche migrée (80 k tris), pas la v17 de `main`.

## 12 déc. (nuit) — lot 29
Libre (agent 1, livraison 22) : badlands avec 3× plus de roches et pitons hauts, désert plus garni. Marais encore sombres et sans eau (à venir). Rails du Train Pack abandonnés (voie dessinée). Smoke : Libre 0 erreur, Goofy (v17) 0 erreur.

## 12 déc. (nuit) — lot 30
Fusionnés : Libre marais avec mares et rives herbeuses, nom « Marais » au lieu de « Plage » (agent 1, zip 24 qui remplace 22 et 23) ; agent 6 lot 2 : vraies étoiles à 5 branches `createStars` (`common/ui/stars.js`), boutique de Goofy branchée dans le menu Échap (`games/goofy/shop/shop.js`), panneau boutique de l'écran masqué. Smoke : Goofy, Libre, Arcade 0 erreur ; correctif `PLAYER_MODEL` et ligne sans transition présents. Capture Goofy vue : propre, plus de panneau. Les étoiles ne s'affichent pas à 0 étoile en jeu (à confirmer avec Noé : contour visible en permanence ou seulement quand la police cherche).

## 13 déc. — lot 31
Libre (agent 1, zip 25) : savane avec ~2× plus d'arbres (acacias, roches), en plus des badlands/désert/marais déjà fusionnés. Smoke : Libre 0 erreur, Goofy 0 erreur.

## 13 déc. — lot 32
Outil de test Libre : `__rw.veh` (voiture du joueur) accessible dans la console du navigateur. Exemple ×4 : `{const P=__rw.veh.P; P.maxRoad*=4; P.maxOff*=4; P.accel*=4}` (testé : 470 km/h atteints dans Chromium ; un achat d'amélioration ou un respawn remet les valeurs d'origine). Écrit via `Reflect.set` dans `games/libre/drive/car.js`, exception volontaire à la règle « pas de globale ».

## 13 déc. — lot 33
Fusionnés dans `main` : Libre (agent 1, zips 26-28 : retouches de biomes, rivages palmiers/roseaux, lampadaires de maisons de plaine, animaux renversés par la voiture) ; agent 6 lot 3 (HUD identique dans les 3 jeux : rangée basse VIE / vitesse / NITRO ; barre de nitro enfin présente dans Arcade ; boutique Goofy) ; agent 9 lot 5 (diagnostic pop-in/z-fighting, banc `zfight.html`, aucun correctif) ; agent 5 ciel 3 : partie `common/sky` (ombres en deux zones, plan 600 s) + adaptateur `games/goofy/sky/` **non branché** sur `main`. **Non fusionnés sur `main`** (écrits pour Goofy migré) : Goofy livraison 4 (agent 2 : boutique dans Échap) et le patch de ciel de Goofy → appliqués sur la branche `goofy-common-world`. Smoke : Goofy v17, Libre, Arcade 0 erreur ; captures Goofy et Arcade vues.

## 13 déc. — lot 35 : première baisse de charge du Goofy stable (chef)
Profil du Goofy v17 (script dans la session du chef) : triangles visibles ≈ terrain 69 k + végétation instanciée ≈ 200 k + voitures/maisons ; l'ombre double les casseurs. **Terrain en deux niveaux de détail** (`world-2.js`, `cullChunks`) : maillage complet pour la case du joueur et ses 8 voisines, un sommet sur deux au-delà (4× moins de triangles, mêmes sommets donc mêmes couleurs). Smoke : 0 erreur, **423 k → 355 k triangles** (−16 %), capture identique. Reste pour l'agent 9 : la végétation (arbres ≈ 730 triangles chacun, distance d'affichage, ombres des arbres lointains).

## 13 déc. — lot 36
Libre ×3 sur demande de Noé (`games/libre/drive/car.js`) : accélération 90, vitesse max route 204 m/s (≈ 735 km/h), hors route 138, frein 96. Risque : chargement du monde devant la voiture à cette vitesse (pop-in) ; à surveiller, l'agent 1/9 peuvent proposer vue lointaine/brume. Pour revenir : accel 30, maxRoad 68, maxOff 46, brake 48.

## 13 déc. (soir) — lot 37 : demandes de Noé sur Goofy
- **Décollage aux crêtes et à-pics** (`common/vehicles/physics.js`, préréglage `goofy` : `crest: 0.3`) : avant, une voiture au sol était collée au terrain même devant un à-pic ; maintenant, si le sol s'efface plus vite que la chute (et après 0,3 s au sol), elle décolle. Test sans carte graphique : à-pic de 30 m à 60 m/s → 123 images en l'air, 35 m d'altitude (avant : collée au sol, 0 image). Libre et Arcade inchangés.
- **Virage en vol ×2,6** (`flyTurn: 2.6`, mode vol de Goofy).
- **Accueil sans panneaux** : plus de volet « Commandes » ni de carte « Ta progression » (les commandes et la boutique sont dans Échap) ; reste titre, Jouer, Réglages (capture vue).
- À faire : textures de sol (agent 1), nom du jeu (choix de Noé).

## 13 déc. (soir) — retour de test Libre
Noé : Libre ×3 gardé ; vol, saut, physique, phares, compteur excellents. Reproches : routes, assets de la bibliothèque non utilisés, réparation automatique, caméra non orientable, touche « descendre en vol » introuvable, pas de modes de conduite comme Goofy. Vision : Libre = bêta de Goofy et vrai jeu. Version sauvegardée par la branche `libre-beta-v1`. Consignes écrites dans les fichiers des agents 1 et 5.

## 13 déc. (soir) — retour de test Arcade
Noé a joué longuement à Arcade : carte, menus, véhicules, hélicoptères très bien. Priorités : routes stables (vibrations/z-fighting, routes qui s'arrêtent, route coupée par l'eau), police moins étouffante (15 voitures qui poussent, pouvoir la semer), roues qui disparaissent, biome sans décor, tremplins → camions-rampes, carte cliquable, icônes. Consignes dans `docs/TRAVAIL/agent-3-arcade.md`.

## 13 déc. (soir) — lot 40
Fusionnés dans `main` : agent 9 lot 6 (rappel des touches de tricks en vol : 8 premiers sauts), agent 7 étape B 1/2 (module `common/creatures` : 12 animaux animés de la bibliothèque, `glb.js`) et agent 1 livraison 29 (modèles de trains chargés 6 s après le départ : jeu affiché en 4,4 s au lieu de 7,1 s). **Chef** : les créatures de la bibliothèque (`lib_*`) sont exclues de la faune de Libre (elles demandent un chargement préalable) en attendant que l'agent 1/5 les adopte. **Attention** : les 12 GLB d'animaux pèsent 22 Mo : précache hors connexion 22 → 45 Mo, version portable 59 Mo ; elles sont chargées à la demande (pas au démarrage). La partie Goofy de l'agent 7 (`games/goofy/animals`, `bosses`) est écrite pour Goofy migré : appliquée sur `goofy-common-world`, pas sur `main`. Smoke : Goofy, Libre, Arcade, créatures 0 erreur.

## 14 déc. — adoption des assets
Consigne de Noé : utiliser les assets au maximum. Mesure de départ : **24 / 316 modèles de la bibliothèque utilisés (8 %)**. Plan et responsabilités : `docs/ASSETS-ADOPTION.md` ; mesure : `node tools/assets-usage.mjs` ; consignes écrites dans les fichiers des agents 1, 2, 4, 5, 7, 8, 9.

## 14 déc. — lot 42
Fusionnés dans `main` : Libre (agent 1, zip 31 = 28 à 31 : **routes continues** — ~62 % des autoroutes manquaient, cause principale des apparitions/disparitions ; monde chargé plus loin selon la vitesse ; **arbres de la bibliothèque** à la place des arbres codés : chêne, bouleau, pin, jungle, acacia, palmier, cactus, saule, buisson, rocher) ; ciel 4 (agent 5) : **Goofy v17 passe sur le ciel commun** (patch appliqué : nuages à relief, lune à phases, météo, plan 600 s) ; agent 6 lot 4 : boutique « garage » commune (Véhicules · Équipements · Articles), HUD, étoiles. **Chef** : style.css de Goofy (accueil sans panneaux) réappliqué après écrasement par le lot 4 ; décollage aux crêtes et virage en vol conservés. Adoption des assets : **54 / 316 (17 %)**. Smoke : Goofy 0 erreur (212 appels, 338 k triangles), Libre 0 (64 appels, 190 k), Arcade 0 ; captures Goofy et Libre vues. Goofy encore lourd ; Libre : triangles 100 k → 190 k avec les arbres (à surveiller sur M1).

## 14 déc. — lot 45
- Agent 4 livraison 3 (tests, demandes `t-*`), agent 2 livraison 5 (commandes via `ctx.input`, collisions voiture/voiture), agent 9 lot 7 (loi de vol : correctif appliqué, `crest` sans effet). Renvois en double ignorés (ciel-4, 31-arbres, agent6-lot4, 28/29/30).
- Gardé après fusion : `PLAYER_MODEL`, Maj = nitro, panneaux cachés au départ, règles d'accueil de `style.css`, `updateSky(dt)`.
- Smoke : Goofy 0 erreur (212 appels), Libre 0 (72), Arcade 0 (80).

## 14 déc. — lot 46
- Goofy s'appelle **Chaos Road** à l'écran (menus, titres, aides, triches, README, AGENTS.md). Dossier et identifiants inchangés.
- Agent 1, zip 32 : villages avec les modèles de `village-medieval` (13 modèles). Adoption des assets : 67/316 (21 %). Smoke Libre 0 erreur (205 k triangles en rendu logiciel, à surveiller), Goofy 0.

## 14 déc. soir — lots 47 à 51
- Lot 48 : bandeau d'aide de Libre à la ligne. Lot 49 : triche argent jusqu'à 10 M. Lot 50 : menu pause sans débordement.
- Lot 51 : nouveaux retours de Noé triés par agent dans `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md` (triches « tout débloquer », menus, hélicoptère + boost, vol plus rapide que la route, raretés, nuit, météo, menu triche Libre, flèches = sauts, eau, train, maisons, PNJ communs, compteur).

## 14 déc. nuit — lot 53
- Trois fichiers de suivi demandés par Noé : `docs/NOE/DEMANDES-BRUT.md` (ses mots, datés), `docs/NOE/DEMANDES-A-FAIRE.md` (reste à faire, reformulé), `docs/NOE/QUESTIONS.md` (questions et validations). Dictées entières dans `docs/NOE/DICTEES/`.
- Agent 1, zip 34 : sol de Chaos Road (détail par matière dans le shader), fermes et maisons de bord de route en assets, pins enneigés, arbres morts, rochers. Adoption : 95/316 (30 %).
- Agent 9, lot 8 : loi de vol vérifiée dans `physics.js` (décollage Chaos Road 3/30, 16/30, 29/30 trajets à 90, 144, 198 km/h). Reste à l'agent 8 : retirer `crest`, gravité de Libre à 14.
- Smoke : Chaos Road 0 erreur (229 appels), Libre 0 (68, 206 k triangles), Arcade 0 (72).

## 15 déc. — lot 54
- Fusionnés : agent 1 zip 35 (eau qui clignote corrigée : plan de coupe du miroir, plus aucune maison codée à la main, rails sur le relief dessiné), agent 6 lot 5 (page de triche, garage commun, HUD, étoiles, effacer la partie), agent 5 ciel 5 (ombres plus fines, lampadaires de nuit ; le ciel de Chaos Road était déjà en place), agent 9 lot 9 (mode d'emploi de la mesure M1).
- L'agent 6 a de nouveau écrasé mes lignes (pause, bandeau d'aide, accueil Chaos Road, triche 10 M) : remises. À lui rappeler.
- Grandes missions écrites pour les agents 2 et 1 (`docs/TRAVAIL/agent-2.md`, `agent-1.md`).
- Smoke : Chaos Road 0 erreur (206 appels, 335 k tris), Libre 0 (68, 221 k), Arcade 0 (84). Assets 98/316 (31 %).

## 15 déc. — lot 55
- Arcade : touche **A** = accélération automatique (se coupe en freinant), nitro sur **Tab** (Maj et 1 gardés), rappel dans la barre d'aide. Testé en jeu : après A, la vitesse monte à 188 et la mission « Pied au plancher » se valide. 0 erreur.

## 15 déc. — lot 56
- Arcade : la **citerne** explose en grand quand elle est détruite (4 boules de feu, onde de choc de 14 m, voitures proches soufflées, +150 points). Non testé en jeu (aucun moyen d'en faire apparaître une à la main) ; smoke 0 erreur. Le « camion haut qui n'explose pas » de Noé n'est pas identifié : à préciser (quel véhicule ?).

## 15 déc. — lot 58
- Agent 7 vague D : monstres de biome, boss, araignée et animaux de bibliothèque (12 animés) remis sur Chaos Road v17 (via `common/creatures`, chargement à la demande). Smoke Chaos Road 0 erreur (199 appels, 327 k tris).
- Agent 3 v7 : Arcade fusionné (chocs via le module, préchargement, `collide.js` supprimé). **Police Chaos Road 5 étoiles non fusionnée** (imports du monde commun ; fichier gardé dans `docs/requests/`, agent 3 doit la refaire sur la v17).
- Agent 1 zip 57 : carrefours arrondis (`cell.js`, valable Libre et Chaos Road), train qui entre et sort sous terre, rails sur le relief. Libre 0 erreur (212 k tris).
- Remis après fusion : étiquette de largage, touche A, nitro Tab, citerne (Arcade).

## 15 déc. soir — lot 59
- Agent 1 zip 58 : maisons de village plus légères (House_3/House_4 au lieu de House_2 et des écuries). Libre : 212 k → 196 k triangles au smoke (objectif 150 k). Constat : les véhicules pèsent lourd (joueur 18 k) ; demande transmise à l'agent 8.

## 15 déc. soir — lot 60
- Agent 1 zip 59 : lampadaires de nuit dans Libre (par cellule, halos et phares du trafic, sans lumière dynamique en plus). Libre 0 erreur (209 k tris, +13 k par rapport au lot 59). Le message collé de l'agent 3 (v7) était déjà fusionné au lot 58 ; la police 5 étoiles reste à refaire sur la v17.

## 16 déc. — lot 61
- Agent 1 zip 60 : fleurs de prairie en modèle de bibliothèque (`Flowers.glb`, 408 triangles) pour Libre et Chaos Road, densité inchangée. Libre 0 erreur (213 k tris). Assets 99/316.

## 16 déc. — lot 63
- Agent 6 lot 6 : son code était déjà dans `main` (lot 54) ; seuls les diagnostics sont nouveaux (`docs/requests/12-arcade-garage-rendu-fuite.md`, `12-boutique-garage-donnees.md`). **Correctif de fuite mémoire appliqué par le chef** dans `games/arcade/garage/stage.js` (une ligne : le rendu 3D du garage est gardé au lieu d'être recréé à chaque ouverture ; mesuré par l'agent 6 : +236 nœuds par ouverture avant, +0 après). Arcade 0 erreur.

## 16 déc. — lot 64
- Chaos Road, nuit trop noire (demande de Noé) : lumière ambiante de nuit 0.22 → 0.55, phares ×2 (3.2 → 7), asphalte plus clair (0.105 → 0.15). Comparé en capture à 1 h : la route et la voiture se lisent, la nuit reste sombre. À juger par Noé ; si trop clair/sombre, trois valeurs à régler (`games/goofy/sky/sky.js`, `world-1.js`).

## 16 déc. soir — lot 65
- Agent 1 zip 65 (gros lot) : cultures (blé, maïs, nénuphars, `common/world/crops.js`), lignes d'arrêt aux carrefours, bouleaux d'automne (1 sur 4), voiture du joueur de Libre en détail normal (9 500 triangles), interface de Libre (journal, garage, boutique utilisables en caméra libre, aide de vol, heure retirée), descente de voiture sécurisée. Libre 0 erreur (214 k tris au smoke), Chaos Road 0 (327 k), Arcade 0 (60 k).
- Règle « ne t'arrête pas après une commande » ajoutée à `AGENTS.md`.

## 17 déc. — lot 67
- Agent 6 lot 7 : documentation seulement (aucun code), il remplace son lot 6 qui n'avait donc pas à être fusionné (déjà fait côté diagnostics au lot 63). Fuite de DOM du garage d'Arcade : correctif de une ligne déjà appliqué (lot 63). Il enchaîne maintenant raretés, menus garage et triche « tout débloquer » sur un `main` frais.

## 17 déc. — lot 68
- Vol (`common/vehicles/physics.js`) : la vitesse maximale en vol vaut au moins 1,6 × la vitesse maximale sur route du véhicule (avant : plafond fixe 120 m/s), avec une accélération suffisante pour l'atteindre. Quel que soit le véhicule, voler va plus vite que rouler (demande de Noé). Mesuré en jeu (Chaos Road, rendu logiciel) : route 135 km/h, vol 344 km/h. 3 jeux 0 erreur. Pas testé avec un véhicule très rapide.

## 18 déc. — lot 69
- Libre : gravité `realistic` **24 → 14** (décision de Noé « go », `common/vehicles/physics.js`), copie dans `common/stunts/ramps.js` mise à 14 (elle était à 16, en désaccord avec physics). Effet : sauts plus longs et plus hauts, chutes plus lentes. Non testé à la main (smoke 0 erreur sur 3 jeux). Si Noé trouve la voiture trop « flottante », une seule valeur à changer.

## 18 déc. — lot 71
- Agent 1 (zip léger, 19 Ko) : cônes de chantier sur le bas-côté des autoroutes (`common/world/roadworks.js`, modèle `TrafficCone.glb`, instances, 48 max, sans collision). L'agent 11 (reprise de l'agent 1 dans une nouvelle discussion) a renvoyé le même contenu : rien de plus à fusionner. Smoke : Libre 0 erreur (191 k tris), Chaos Road 0, Arcade 0.
- Constats : pas de code de ponts ni de tunnels dans `common/world` (à créer) ; largeur des routes `HWY_HALF` non touchée.

## 19 déc. — lot 72
- Agent 1 (zip léger) : correction de poids dans Libre : `games/libre/drive/skids.js` dessinait 10 400 triangles invisibles par image (traces de pneus), maintenant `setDrawRange`. Libre p95 191 k → 177 k triangles au smoke. Cônes déjà fusionnés (lot 71). 3 jeux 0 erreur. Non vérifié en jeu : l'aspect des traces de pneus.

## 21 déc. — lot 73
- Fusion : agent 1 (garde-fous `common/world/guardrails.js`), agent 5 (climat par biome, `sky.setBiome`), agent 7 (animaux sans squelette), patch raretés du garage (Chaos Road). Agent 6 : docs seulement.
- Nouveau : `docs/CONSIGNES/` (une page d'instructions par agent + `LIRE-EN-PREMIER.md`), agents 10, 12, 13, 14, prompt de boucle dans `docs/PASSATION.md`.
- Checks : imports, licences, précache, portable OK ; smoke 0 erreur (Chaos Road 335k tris, Libre 178k, Arcade 49k).

## 21 déc. — lot 74
- Agent 7 : PNJ communs sur Chaos Road (mêmes 12 civils que Libre), dinosaures réglés (vitesse/PV/récompense par espèce).
- `legacy/` (Route Infinie v17) supprimé à la demande de Noé ; `docs/deliveries` supprimé ; fichiers de Noé rangés dans `docs/NOE/` ; index `docs/README.md`.
- Règles ajoutées : nom des zips `agent-N_(description)_date.zip`, message unique visible ; mission « menus » donnée à l'agent 10.
- Réponses de Noé aux questions : `docs/NOE/QUESTIONS.md`. Smoke : 0 erreur (Chaos Road 331k tris, Libre 194k, Arcade 63k).

## 21 déc. soir — lot 76
- Agent 7 : séparation des monstres de biome (`bosses.js`). Agent 9 : outil `chef/compress_glb.mjs` (non activé : il manque le décodeur meshopt). Agent 1 (modifs2) : déjà dans main.
- Nouvelle page `admin/index.html` (questions à Noé avec export JSON, test de machine avec rapport JSON, liens vers les jeux et outils). Aucune donnée personnelle ; rien n'est envoyé.
- Agent 15 créé (rangement des docs et des assets).

## 22 déc. soir — lot 81
- Fusion des livraisons des agents 1, 2, 5, 6, 7, 8, 9. Smoke 0 erreur : Libre ≈ 125 à 132 k triangles (192 k avant), Chaos Road ≈ 270 à 280 k (331 k avant), Arcade 54 k.
- Chef : aide du HUD qui recouvrait la voiture (bottom 7u, 90u), phrase « le jeu est en pause » retirée, barre violette de l'onglet choisi retirée.
- Consignes des agents 1 à 9 réécrites.

## 23 déc. matin — lot 83
- Page admin : onglet « Agents » (copie du message de chaque agent, dernier zip reçu : `admin/agents.json`, à tenir à jour à chaque fusion) et bouton « Tout mesurer » (machine + les trois jeux, un seul fichier JSON avec les réponses).
- Réglages ouverts depuis l'accueil : titre « Réglages », sans « Quitter ».
- Test de conduite de 6 min par jeu : 0 erreur, 0 plantage, mémoire stable. Vérifiés en jeu : explosion de la citerne (Arcade), menu de triche de Libre.

## 23 déc. — lot 84
- Accueil (fait par le chef, l'agent 11 n'ayant rien livré) : hors connexion et zip en haut et bien distincts, réglages plus petit, fond ciel et sol, plus de zoom au survol, textes inutiles retirés. `menu/IMAGES-CARTES.md` pour le générateur d'images de Noé.

## 23 déc. — lot 85
- Vitesse de Libre (fait par le chef) : environ 135 km/h sur route (avant : 334 km/h en 1,5 s), accélérateur progressif, Tab ou Maj pour pousser jusqu'à environ 250 km/h. Le turbo et les plaques de vitesse passent désormais par les réglages de la physique (l'ancienne écriture de la vitesse était ignorée).

## 23 déc. après-midi — lot 86
- Mesure : un onglet caché met en pause et fait recommencer le jeu en cours (rapport de Noé : Chaos Road et Arcade à 0 image, cause probable).
- Agents 10 à 15 : listes longues et règle « Longue autonomie ».

## 23 déc. soir — lot 87
- Fusion des livraisons des agents 1 (villes de loin, forêts allégées, feux), 2 (herbivores, raretés, prix, armes), 5 (ciel, nuit, montagnes), 6 (garage en grille, étoiles), 7 (troupeaux) et 8 (véhicules 08d4).
- Vérifié : imports, licences, tests de sauvegarde et de prix, démarrage et 1,5 min de conduite par jeu (0 erreur), garage de Chaos Road à l'écran.
- Pas vu en jeu : charge du tricératops, montagnes lointaines, feux tricolores, nouvelles armes.

## 24 déc. — lot 88
- Horizon en altitude : relief, lacs et neige visibles (avant le lot 87 : rien ; après : très délavé).
- Vérifié : la mesure de la page admin recommence bien quand on quitte l’onglet.

## 24/12, lots 89 et 90
- Chaos Road et Arcade : les étoiles clignotent quand la police vous a perdu.
- Libre : le trafic s’arrête aux feux rouges des villes.

## 24/12, lot 91
- Libre : menu Triche refait au style du jeu, tout tient à l’écran (agent 10 : partir de cette version de `games/libre/cheats/`).

## 24/12, lot 92
- Chaos Road : la mitrailleuse et le lance-roquettes sont visibles sur le toit, tirs plus gros, affichage des munitions au style du jeu. Agents 2 et 10 : partir de cette version de `games/goofy/player/weapons.js`.

## 25/12, lot 94
- Chaos Road : la caméra recule et monte pour les grands véhicules (bus, camions) ; arme sous le nez de l’hélicoptère. Agents : repartir de `games/goofy/ui/ui-2.js` et `player/weapons.js`.

## 25/12, lot 95
- Libre : la caméra recule et monte avec le bus et le camion.

## 27/12, lot 97
Tous les zips des agents réunis. Repartir de cette version de `main` pour tout nouveau travail.
