# Résultats des tests automatiques (agent 8)

Généré par `python3 tools/smoke.py report` le 2026-12-05. Navigateur : 158.0.8127.88 sur Linux-6.18.44-fc-v1252-x86_64-with-glibc2.39, rendu **logiciel** (SwiftShader), fenêtre 800x450.

> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ 350 appels, ≤ 1 200 000 triangles par image.

## 1. Pages : erreurs, images/s, rendu

| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |
|---|---|---|---|---|---|---|
| menu (`index.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| libre (`games/libre/`) | 0 / 0 | 2.7 / 4.5 | 48 (48) | 60 767 (63 035) | ok | pas d'écran-titre |
| goofy (`games/goofy/`) | 0 / 0 | 1.7 / 1 | 437 (440) | 1 162 210 (1 172 090) | LOURD | partie lancée par « Jouer » |
| arcade (`games/arcade/`) | 0 / 0 | 14.5 / 10.4 | 203 (205) | 22 775 (23 237) | ok | partie lancée par « Jouer » |
| demo (`common/vehicles/demo/`) | 0 / 0 | 8.4 / 14.5 | 101 (109) | 67 517 (68 461) | ok | pas d'écran-titre |

### Détail des erreurs

Aucune erreur sur aucune page.

### Mémoire GPU et rendu (fin de la séquence de touches)

| Page | Géométries | Textures | Programmes | Taille du canvas |
|---|---|---|---|---|
| libre | 47 | 4 | 14 | 800x450 |
| goofy | 261 | 8 | 35 | 480x270 |
| arcade | 60 | 1 | 9 | 480x270 |
| demo | 76 | 3 | 12 | 480x270 |

### Fichiers chargés mais absents de `precache.json`
(les jeux resteraient incomplets hors connexion)

- `games/arcade/missions/defs.js` (arcade)
- `games/arcade/missions/index.js` (arcade)
- `games/goofy/tools/31-tools.js` (goofy)

## 2. Hors connexion

- `precache.json` : version `1975074ca464`, 585 fichiers ; **introuvables sur le serveur** : aucun
- Bouton visible avec `?sw` : True ; avant : « Télécharger pour jouer hors connexion » ; après : « Prêt hors connexion » ; durée du téléchargement : 2.9 s
- Service worker aux commandes après rechargement : True ; entrées en cache : 587 ; fichiers de la liste absents du cache : 0
- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).

| Page | Bonne page affichée | Titre obtenu | Rendu 3D | Erreurs | Notes |
|---|---|---|---|---|---|
| menu | oui | Road World | — | 0 | — |
| libre | oui | Road World · Libre | oui, 3.1 i/s | 0 | — |
| goofy | oui | Road World · Goofy | non | 4 | GOOFY On fait n’importe quoi. Léviathan inclus. Chargement… Entrée Impossible de |
| arcade | oui | Road World · Arcade | non | 4 | Impossible de lancer le jeu  Failed to fetch dynamically imported module: http:/ |
| demo | oui | Road World · Garage des véhicules, dégâts, personn | oui, 8.4 i/s | 0 | — |
| legacy | oui | Route Infinie | non | 0 | — |

Erreurs hors connexion :

- **goofy** `console.error` ×1 : Failed to load resource: the server responded with a status of 503 ()  [games/goofy/tools/31-tools.js:0]
- **goofy** `console.error` ×1 : [roadworld] TypeError: Failed to fetch dynamically imported module: http://localhost:35919/games/goofy/engine/modules.js  [common/core/boot.js:185]
- **goofy** `http` ×1 : games/goofy/tools/31-tools.js → 503
- **goofy** `requestfailed` ×1 : games/goofy/tools/31-tools.js (net::ERR_ABORTED)
- **arcade** `console.error` ×1 : Failed to load resource: the server responded with a status of 503 ()  [games/arcade/missions/index.js:0]
- **arcade** `console.error` ×1 : [roadworld] TypeError: Failed to fetch dynamically imported module: http://localhost:35919/games/arcade/game.js  [common/core/boot.js:185]
- **arcade** `http` ×1 : games/arcade/missions/index.js → 503
- **arcade** `requestfailed` ×1 : games/arcade/missions/index.js (net::ERR_ABORTED)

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

### Ce qui va bien
- Les cinq pages (menu, Libre, Goofy, Arcade, Garage) se chargent et se jouent 36 s (6 s d'attente, lancement de la partie, 30 s de touches) **sans aucune erreur** : ni `pageerror`, ni `console.error`, ni `requestfailed`, ni réponse HTTP ≥ 400.
- Aucune requête hors du dépôt (pas de CDN), aucune tentative de son (`AudioContext`, `HTMLMediaElement.play`).
- Les 365 modèles GLB se chargent, se dessinent et leurs textures (`colormap.png` 512×512) sont lues. Aucun véhicule ne dépasse le budget de 20 000 triangles (max : 3 294).

### Défauts trouvés (demandes écrites dans `docs/requests/8-*.md`)
1. **Hors connexion, Goofy et Arcade ne démarrent pas** : `chef/build_root.py` exclut tout dossier nommé `tools` ou `missions`, à n'importe quelle profondeur ; `games/goofy/tools/` et `games/arcade/missions/` ne sont donc pas dans `precache.json`. → `8-chef-precache-dossiers-exclus.md` (bloquant).
2. **Goofy : Q et D ne tournent pas** (ils changent de mode ; seules les flèches tournent). Contredit la règle du 4 décembre. → `8-6-goofy-touches-qd.md`.
3. **Goofy est lourd** : 437 appels de rendu (p95) pour un budget de 350, 1,16 M de triangles pour 1,2 M, pic de ~2 000 appels au lancement. → `8-6-goofy-poids-rendu.md`.
4. **Arcade : hub coupé en petite fenêtre** (800×450). À confirmer sur une fenêtre réelle. → `8-7-arcade-hub-petite-fenetre.md` (confort).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s ne représentent pas un MacBook M1. Seuls les appels et les triangles sont fiables. Le palier de qualité du jeu s'adapte à ce GPU lent (canvas réduit à 480×270 dans Goofy, Arcade, Garage), ce qui fausse aussi les mesures de fluidité.
- Le **clic sur le canvas** n'est pas simulé : il verrouille le pointeur et fait planter l'onglet de Chromium sans écran (reproduit trois fois sur Libre). Je n'ai pas pu établir si c'est le jeu ou l'environnement ; Noé peut le vérifier en jouant à la souris dans un vrai navigateur.
- La conduite est simulée par touches brutes, sans lire l'état du jeu : on sait que le jeu ne plante pas, pas qu'il réagit bien à chaque touche (sauf pour Q/D de Goofy, établi par lecture du code).
- Non confirmé : un bouton sous « JOUER » dans l'écran-titre de Goofy a l'air brouillé sur la capture (`tools/results/screens/goofy.png`). Peut venir de la police en rendu logiciel.
- Avertissement du chargeur (vendor, mission 1), sans effet visible : `KHR_texture_transform` « Custom UV sets » non géré, 185 fois (tous les modèles Kenney texturés).


## Rejouer

```
pip install playwright && playwright install chromium
python3 tools/smoke.py all
```
