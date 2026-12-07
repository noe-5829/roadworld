# Résultats des tests automatiques (mission 8, testeur)

Généré par `python3 tools/smoke.py report` le 2026-12-07. Navigateur : 158.0.8127.88 sur Linux-6.18.44-fc-v1300-x86_64-with-glibc2.39, rendu **logiciel** (SwiftShader), fenêtre 800x450.

> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ 350 appels, ≤ 1 200 000 triangles par image.

## 1. Pages : erreurs, images/s, rendu

| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |
|---|---|---|---|---|---|---|
| menu (`index.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| libre (`games/libre/`) | 0 / 0 | 2.4 / 4.7 | 70 (73) | 104 699 (104 735) | ok | pas d'écran-titre |
| goofy (`games/goofy/`) | 0 / 0 | 0.2 / 1.7 | 241 (242) | 477 658 (505 314) | limite | partie lancée par « Jouer » |
| arcade (`games/arcade/`) | 0 / 0 | 8.4 / 5.1 | 145 (146) | 321 105 (321 149) | ok | partie lancée par « Jouer » |
| demo (`common/vehicles/demo/`) | 0 / 0 | 8.1 / 14.2 | 105 (111) | 75 829 (78 725) | ok | pas d'écran-titre |
| creatures (`common/creatures/demo/`) | 0 / 0 | 6.8 / 10.1 | 277 (277) | 50 424 (50 424) | limite | pas d'écran-titre |
| ciel (`common/sky/demo/`) | 0 / 0 | 14.1 / 22.4 | 94 (101) | 4 711 (5 141) | ok | pas d'écran-titre |
| cascades (`common/stunts/demo/`) | 0 / 0 | 6.1 / 12.6 | 20 (20) | 19 821 (19 821) | ok | pas d'écran-titre |
| vitrine (`menu/vitrine.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| galerie (`assets/models/galerie.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| cheats (`games/goofy/cheats.html`) | 0 / 0 | 0.2 / 0 | 0 (0) | 0 (0) | ok | — |

### Temps de chargement (budget : 10 s)

Mesuré depuis le début de la navigation, serveur local (réseau négligeable). « Prêt à jouer » = le dernier des deux instants : premier rendu 3D et bouton « Jouer » actif (menu : fin du chargement de la page). **Rendu logiciel** : la compilation des shaders se fait sur le processeur, donc ces temps sont plutôt pessimistes par rapport à un GPU ; un dépassement ici est à confirmer sur le M1.

| Page | Page chargée (s) | Premier rendu 3D (s) | Bouton « Jouer » actif (s) | **Prêt à jouer (s)** | Blocage max au lancement de la partie (s) | ≤ 10 s |
|---|---|---|---|---|---|---|
| menu | 0.3 | — | 0.2 | **0.3** | — | oui |
| libre | 0.6 | 3.4 | — | **3.4** | — | oui |
| goofy | 0.7 | 2.5 | 2.8 | **2.8** | 1.4 | oui |
| arcade | 0.4 | 1.7 | 1.9 | **1.9** | 1.7 | oui |
| demo | 0.4 | 1.3 | — | **1.3** | — | oui |
| creatures | 1.4 | 1.1 | — | **1.1** | — | oui |
| ciel | 0.2 | 0.3 | — | **0.3** | — | oui |
| cascades | 0.7 | 1.2 | — | **1.2** | — | oui |
| vitrine | 0.2 | — | — | **0.2** | — | oui |
| galerie | 0.1 | — | — | **0.1** | — | oui |
| cheats | 0.4 | 1.9 | 2.2 | **2.2** | — | oui |

### Détail des erreurs

Aucune erreur sur aucune page.

### Mémoire GPU et rendu (fin de la séquence de touches)

| Page | Géométries | Textures | Programmes | Taille du canvas |
|---|---|---|---|---|
| libre | 67 | 3 | 13 | 640x360 |
| goofy | 206 | 5 | 28 | 480x270 |
| arcade | 118 | 44 | 13 | 480x270 |
| demo | 78 | 3 | 12 | 480x270 |
| creatures | 142 | 1 | 3 | 800x450 |
| ciel | 276 | 1 | 5 | 480x270 |
| cascades | 20 | 4 | 14 | 480x270 |
| cheats | 160 | 4 | 28 | 800x450 |

### Fichiers chargés mais absents de `precache.json`
(les jeux resteraient incomplets hors connexion)

Aucun.

## 2. Hors connexion

- `precache.json` : version `6cbe6450a698`, 626 fichiers ; **introuvables sur le serveur** : aucun
- Bouton visible avec `?sw` : True ; avant : « Télécharger pour jouer hors connexion » ; après : « Prêt hors connexion » ; durée du téléchargement : 4.3 s
- Service worker aux commandes après rechargement : True ; entrées en cache : 628 ; fichiers de la liste absents du cache : 0
- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).

| Page | Bonne page affichée | Titre obtenu | Rendu 3D | Erreurs | Notes |
|---|---|---|---|---|---|
| menu | oui | Road World | — | 0 | — |
| libre | oui | Road World · Libre | oui, 2.6 i/s | 0 | — |
| goofy | oui | Road World · Goofy | oui, 0.1 i/s | 0 | — |
| arcade | oui | Road World · Arcade | oui, 0.4 i/s | 0 | — |
| demo | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| creatures | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| ciel | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| cascades | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| vitrine | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| galerie | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| cheats | oui | Road World · Goofy | oui, 0.2 i/s | 0 | — |

Erreurs hors connexion :

Aucune.

## 3. Modèles 3D (`assets/models/`)

365 fichiers GLB lus avec `GLTFLoader` (dessin d'essai compris) : **365 chargés**, 0 en échec, 0 avec un défaut de fichier ou de texture, 0 avertissements.

| Dossier | Modèles | Échecs | Triangles (médiane / max) | Max (modèle) |
|---|---|---|---|---|
| buildings | 40 | 0 | 800 / 2 062 | building-type-t.glb |
| nature | 173 | 0 | 78 / 524 | fence_gate.glb |
| roads | 95 | 0 | 112 / 1 636 | road-roundabout.glb |
| vehicles | 50 | 0 | 1 952 / 3 124 | garbage-truck.glb |
| vehicles-quaternius | 7 | 0 | 3 148 / 3 294 | SUV.glb |

Les 8 plus lourds (triangles) :

- `assets/models/vehicles-quaternius/SUV.glb` : 3 294 triangles, 6 matériaux
- `assets/models/vehicles-quaternius/Taxi.glb` : 3 278 triangles, 6 matériaux
- `assets/models/vehicles-quaternius/Cop.glb` : 3 232 triangles, 8 matériaux
- `assets/models/vehicles-quaternius/SportsCar2.glb` : 3 148 triangles, 6 matériaux
- `assets/models/vehicles-quaternius/NormalCar2.glb` : 3 124 triangles, 7 matériaux
- `assets/models/vehicles/garbage-truck.glb` : 3 124 triangles, 1 matériaux
- `assets/models/vehicles-quaternius/SportsCar.glb` : 3 078 triangles, 7 matériaux
- `assets/models/vehicles-quaternius/NormalCar1.glb` : 2 954 triangles, 6 matériaux

Véhicules au-dessus du budget (20 000 triangles) : aucun

Défauts :

Aucun.

Textures référencées : `Textures/colormap.png 512x512` (×185)

Erreurs de la console pendant le chargement : aucune
Avertissements de GLTFLoader : `THREE.GLTFLoader: Custom UV sets in "KHR_texture_transform" extension not yet supported.` ×185

## 4. Analyse et défauts

### Verdict de cette passe (dépôt `main`, commit `05e816e`, 7 décembre : lot 4 et consignes de la vague B)
- **Zéro erreur** (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) sur les **11 pages** testées : menu, Libre, Goofy, Arcade, garage des véhicules, démos créatures / ciel / cascades, vitrine, galerie des modèles et page des triches de Goofy. Pour chaque jeu : 6 s d'attente, lancement de la partie depuis l'écran-titre, 30 s de touches. Aucun plantage d'onglet, aucune requête hors du dépôt, aucune tentative de son.
- **Chargement : tous les jeux sont prêts en moins de 10 s** (Libre 3,4 s, Goofy 2,8 s, Arcade 1,9 s, garage 1,3 s), malgré le rendu logiciel. Blocage au clic sur « Jouer » : 1,4 s (Goofy), 1,7 s (Arcade).
- **Rendu : les trois jeux sont dans les budgets** de `docs/PERFORMANCE.md` (350 appels, 1,2 M de triangles) : Libre 70 appels / 105 k triangles, Goofy 241 / 478 k, Arcade 145 / 321 k. Goofy, qui dépassait le budget d'appels depuis le 5 décembre (401 à 437), est redescendu à 241 avec le lot 4.
- **Hors connexion** : menu, Libre, Goofy, Arcade et la page des triches (qui redirige vers Goofy) démarrent réseau coupé, sans erreur ; précache `6cbe6450a698`, 626 fichiers, aucun absent du cache, aucun fichier chargé par un jeu qui n'y soit pas. Les démos, la vitrine et la galerie sont exclues du précache par choix du chef (`chef/build_root.py`) : non évaluées.
- **365 modèles GLB** : tous se chargent, se dessinent et leurs textures sont lues. Aucun véhicule au-dessus de 20 000 triangles (max 3 294).

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| Arcade : le bas du hub dépasse de 45 px à 800×450 (10 px le 6 déc.) ; tient à 1280×720 (12 px de marge) et au-delà | `8-7-arcade-hub-petite-fenetre` | mission 7 | **ouverte**, mineur |
| Goofy : Q et D ne tournaient pas | `8-6-goofy-touches-qd` | mission 6 | **résolue** (code relu : Q/D tournent, modes sur E/R/X) |
| Goofy : 401 à 437 appels de rendu (budget 350) | `8-6-goofy-poids-rendu` | mission 6 | **résolue** (241 appels, 478 k triangles) |
| Précache sans `games/goofy/tools/` ni `games/arcade/missions/` | `8-chef-precache-dossiers-exclus` | chef | **résolue** (vérifiée hors connexion depuis le 6 déc.) |

Aucun défaut nouveau cette fois-ci. Les demandes résolues sont à clore par leurs destinataires.

### À surveiller (pas de défaut)
- **Créatures** : la démo par défaut (« Tous », catalogue entier) coûte 277 appels / 50 k triangles ; une vue par biome (animaux + une menace) coûte 59 à 73 appels et 10 à 15 k triangles. À surveiller lors du branchement dans Libre et Goofy (budget : 350 appels pour tout le jeu).
- **Modèles Quaternius** : 7 voitures à 6-8 matériaux chacune ; aucune page ne les charge encore (règle d'`OWNERS.md` : 2 matériaux maximum avant usage).
- **Goofy** : `bindings` ne déclare toujours que la pause (dette notée dans `games/goofy/AGENT.md`) : les touches de conduite ne figurent donc pas dans le menu « Commandes » commun.

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu et les triangles sont indépendants du GPU. Le niveau de qualité du jeu s'adapte à ce GPU lent (canvas réduit).
- Le clic sur le canvas n'est pas simulé : il verrouille le pointeur et fait planter Chromium sans écran (option `--click`). Je n'ai pas pu établir si c'est le jeu ou l'environnement.
- Les touches sont envoyées sans lire l'état du jeu : on sait que le jeu ne plante pas, pas qu'il réagit bien à chaque touche. Les captures (`tools/results/screens/`) ont été relues à l'œil pour Libre, Goofy et Arcade ; le virage de Goofy n'a pas été mesuré (vérifié par le code).
- « Prêt à jouer » = le dernier de deux instants (premier rendu 3D, bouton « Jouer » actif) ; le temps de génération du monde après « Jouer » n'est mesuré que par son blocage maximal.
- `menu/index-racine.html` est le gabarit du menu racine (chemins relatifs à la racine) : non testé en tant que page.
- Hors connexion testé en http sur `localhost`, pas en https sur GitHub Pages.


## Rejouer

```
pip install playwright && playwright install chromium
python3 tools/smoke.py all
```
