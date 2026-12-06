# Résultats des tests automatiques (mission 8, testeur)

Généré par `python3 tools/smoke.py report` le 2026-12-06. Navigateur : 158.0.8127.88 sur Linux-6.18.44-fc-v1252-x86_64-with-glibc2.39, rendu **logiciel** (SwiftShader), fenêtre 800x450.

> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ 350 appels, ≤ 1 200 000 triangles par image.

## 1. Pages : erreurs, images/s, rendu

| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |
|---|---|---|---|---|---|---|
| menu (`index.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| libre (`games/libre/`) | 0 / 0 | 2.8 / 3.4 | 47 (47) | 123 153 (123 153) | ok | pas d'écran-titre |
| goofy (`games/goofy/`) | 0 / 0 | 0.6 / 1.3 | 409 (410) | 1 150 386 (1 162 700) | LOURD | partie lancée par « Jouer » |
| arcade (`games/arcade/`) | 0 / 0 | 8.5 / 5.2 | 131 (132) | 292 873 (294 941) | ok | partie lancée par « Jouer » |
| demo (`common/vehicles/demo/`) | 0 / 0 | 8.1 / 10.3 | 104 (111) | 74 213 (74 753) | ok | pas d'écran-titre |

### Temps de chargement (budget : 10 s)

Mesuré depuis le début de la navigation, serveur local (réseau négligeable). « Prêt à jouer » = le dernier des deux instants : premier rendu 3D et bouton « Jouer » actif (menu : fin du chargement de la page). **Rendu logiciel** : la compilation des shaders se fait sur le processeur, donc ces temps sont plutôt pessimistes par rapport à un GPU ; un dépassement ici est à confirmer sur le M1.

| Page | Page chargée (s) | Premier rendu 3D (s) | Bouton « Jouer » actif (s) | **Prêt à jouer (s)** | Blocage max au lancement de la partie (s) | ≤ 10 s |
|---|---|---|---|---|---|---|
| menu | 0.2 | — | 0.1 | **0.2** | — | oui |
| libre | 0.4 | 2.7 | — | **2.7** | — | oui |
| goofy | 0.6 | 2.2 | 3.3 | **3.3** | 2.3 | oui |
| arcade | 0.3 | 1.8 | 2.0 | **2.0** | 2.9 | oui |
| demo | 0.3 | 1.1 | — | **1.1** | — | oui |

### Détail des erreurs

Aucune erreur sur aucune page.

### Mémoire GPU et rendu (fin de la séquence de touches)

| Page | Géométries | Textures | Programmes | Taille du canvas |
|---|---|---|---|---|
| libre | 37 | 3 | 12 | 800x450 |
| goofy | 253 | 7 | 35 | 480x270 |
| arcade | 118 | 41 | 13 | 480x270 |
| demo | 69 | 3 | 12 | 480x270 |

### Fichiers chargés mais absents de `precache.json`
(les jeux resteraient incomplets hors connexion)

Aucun.

## 2. Hors connexion

- `precache.json` : version `7454d48d7175`, 598 fichiers ; **introuvables sur le serveur** : aucun
- Bouton visible avec `?sw` : True ; avant : « Télécharger pour jouer hors connexion » ; après : « Prêt hors connexion » ; durée du téléchargement : 3.3 s
- Service worker aux commandes après rechargement : True ; entrées en cache : 600 ; fichiers de la liste absents du cache : 0
- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).

| Page | Bonne page affichée | Titre obtenu | Rendu 3D | Erreurs | Notes |
|---|---|---|---|---|---|
| menu | oui | Road World | — | 0 | — |
| libre | oui | Road World · Libre | oui, 3 i/s | 0 | — |
| goofy | oui | Road World · Goofy | oui, 0.5 i/s | 0 | — |
| arcade | oui | Road World · Arcade | oui, 7.4 i/s | 0 | — |
| demo | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |
| legacy | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | non évaluée |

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

### Verdict de cette passe (dépôt `main`, commit `2f12862`, 6 décembre)
- **Zéro erreur** (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) sur le menu, Libre, Goofy, Arcade et le garage : 6 s d'attente, lancement de la partie, 30 s de touches. Aucune requête hors du dépôt, aucune tentative de son.
- **Chargement : tous les jeux sont prêts en moins de 10 s** (Libre 2,7 s, Goofy 3,3 s, Arcade 2,0 s, garage 1,1 s), malgré le rendu logiciel qui compile les shaders sur le processeur.
- **Hors connexion** : menu, Libre, Goofy et Arcade démarrent réseau coupé, sans erreur ; le précache est complet (598 fichiers, aucun absent du cache, aucun fichier chargé par un jeu qui n'y soit pas). Le garage et `legacy/` sont exclus du précache par choix du chef (`SKIP_ANY` / `SKIP_ROOT` de `chef/build_root.py`) : non évalués.
- **365 modèles GLB** : tous se chargent, se dessinent et leurs textures sont lues. Aucun véhicule au-dessus de 20 000 triangles (max 3 294).
- Aucun jeu ne charge encore les 7 voitures Quaternius (6 à 8 matériaux chacune) ; la règle d'`OWNERS.md` (2 matériaux maximum avant usage) jouera au premier usage.

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| Goofy : Q et D ne tournent pas (ils changent de mode ; seules les flèches tournent) | `8-6-goofy-touches-qd` | mission 6 | ouverte (code inchangé depuis le 5 déc.) |
| Goofy : 409 appels de rendu (budget 350), 1,15 M de triangles (budget 1,2 M) | `8-6-goofy-poids-rendu` | mission 6 (copie mission 5) | ouverte (437 le 5 déc., 401 à 409 le 6 déc.) |
| Arcade : le bas du hub dépasse de 10 px à 800×450 | `8-7-arcade-hub-petite-fenetre` | mission 7 | ouverte, mineur |
| Précache sans `games/goofy/tools/` ni `games/arcade/missions/` | `8-chef-precache-dossiers-exclus` | chef | **résolue**, vérifiée par le test hors connexion (à passer à « faite ») |

### Évolutions depuis le 5 décembre
- Libre : 61 k → 123 k triangles (monde commun `common/world/`), 47 appels : très au-dessous du budget.
- Arcade v2 : 23 k → 293 k triangles, 131 appels (ville en modèles GLB) : dans le budget.
- Goofy ne charge toujours aucun modèle GLB (le module véhicules n'est pas branché).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu et les triangles sont indépendants du GPU. Le niveau de qualité du jeu s'adapte à ce GPU lent (canvas réduit à 480×270 dans Goofy, Arcade et le garage).
- Le clic sur le canvas n'est pas simulé : il verrouille le pointeur et fait planter Chromium sans écran (option `--click`). Je n'ai pas pu établir si c'est le jeu ou l'environnement.
- Les touches sont envoyées sans lire l'état du jeu : on sait que le jeu ne plante pas, pas qu'il réagit bien à chaque touche (Q/D de Goofy : établi par lecture du code).
- « Prêt à jouer » = le dernier de deux instants (premier rendu 3D, bouton « Jouer » actif) ; le temps de génération du monde après « Jouer » n'est mesuré que par son blocage maximal.
- Les mesures varient un peu d'une passe à l'autre (Goofy : 401 à 409 appels, parce que la séquence de touches mène la voiture à des endroits différents).
- Hors connexion testé en http sur `localhost`, pas en https sur GitHub Pages.


## Rejouer

```
pip install playwright && playwright install chromium
python3 tools/smoke.py all
```
