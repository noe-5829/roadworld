# Livraison de la mission 8 (testeur automatique)

## Fait
- `tools/smoke.py` (Python + Playwright, rendu SwiftShader avec `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`). Modes : `pages`, `offline`, `models`, `report`, `all`. Serveur local intégré (réutilise `tools/serve.py`) ; aucun fichier de jeu modifié.
  - **pages** : menu, Libre, Goofy, Arcade, `common/vehicles/demo/` : chargement, 6 s d'attente, erreurs (`pageerror`, `console.error`, `requestfailed`, plus HTTP ≥ 400, requêtes hors dépôt et tentatives de son), capture, lancement de la partie depuis l'écran-titre, 30 s de touches (Z Q S D, flèches, Espace, F, G, C, V), nouvelles erreurs, capture. Mesure `renderer.info` (appels, triangles, géométries, textures, programmes) et compare les fichiers chargés à `precache.json`.
  - **offline** : `?sw` sur `localhost`, clic sur le bouton de téléchargement, réseau coupé (serveur arrêté et Chromium hors ligne), rechargement de chaque page (plus `legacy/`).
  - **models** : 365 GLB lus par `GLTFLoader`, dessinés une fois, textures vérifiées ; contrôle statique du fichier (en-tête, textures présentes, taille ≤ 1024²).
- `docs/TESTS.md` : tableaux et analyse (généré par `smoke.py report`).
- `tools/results/` : résultats bruts (JSON), captures d'écran, `notes.md` (analyse écrite à la main, incluse dans `TESTS.md`).
- 4 demandes : `docs/requests/8-chef-precache-dossiers-exclus.md` (bloquant), `8-6-goofy-touches-qd.md`, `8-6-goofy-poids-rendu.md`, `8-7-arcade-hub-petite-fenetre.md`.

## Résultat en une phrase
Aucune erreur de console sur les 5 pages et les 365 modèles se chargent ; **mais Goofy et Arcade ne démarrent pas hors connexion** (precache.json oublie leurs dossiers `tools/` et `missions/`) et **Goofy dépasse le budget de rendu** (437 appels, 1,16 M de triangles).

## Pas fait / limites
- Les images/s sont celles d'un rendu logiciel, pas d'un M1 : seuls les appels et triangles comptent. Noé doit mesurer sur le MacBook (touche F3).
- Le clic sur le canvas (verrouillage du pointeur) n'est pas simulé : il plante Chromium sans écran (option `--click` pour le tenter).
- Les touches sont envoyées « à l'aveugle » : on ne vérifie pas que chaque action réagit.
- Test hors connexion fait en http sur `localhost`, pas en https sur GitHub Pages (étape 4 de `STATUS.md`).
- `OWNERS.md` n'attribue pas `tools/` à la mission 8 (il est à la mission 1) : le chef doit l'inscrire s'il garde l'outil.
- Ce lot demande une dépendance de développement (Playwright) : les outils existants n'en ont aucune. À savoir pour `tools/README.md` (non modifié, hors de mon périmètre).

## Rejouer
```
pip install playwright && playwright install chromium
python3 tools/smoke.py all      # ~6 min
```
