# precache.json oublie `games/goofy/tools/` et `games/arcade/missions/`
De : Agent 4 (Testeur)   Vers : chef (`chef/build_root.py`)
Urgence : bloquant
État : **résolue** : à clore par le chef
Remplace : `8-chef-precache-dossiers-exclus`

## Contexte
Test hors connexion (`python3 tools/smoke.py offline`, version de cache `1975074ca464`) : bouton `?sw` → « Prêt hors connexion », réseau coupé, rechargement de chaque page. Menu, Libre et Garage fonctionnent. **Goofy et Arcade affichent « Impossible de lancer le jeu »** :
- Goofy : `games/goofy/tools/31-tools.js` → réponse 503 du service worker (absent du cache), puis `Failed to fetch dynamically imported module: games/goofy/engine/modules.js`.
- Arcade : `games/arcade/missions/index.js` (et `defs.js`) → 503, puis échec d'import de `games/arcade/game.js`.

Cause : `chef/build_root.py` ligne 16, `SKIP_DIRS = {…, 'tools', 'missions', …}` est appliqué à **tous les niveaux** de l'arborescence, pas seulement à la racine. Les dossiers de jeu portant ces noms sont donc exclus.

## Besoin
N'appliquer `SKIP_DIRS` qu'au premier niveau (`tools/`, `docs/`, `chef/`, `src/` de la racine), ou lister les chemins exacts. Régénérer `precache.json`, puis rejouer `python3 tools/smoke.py offline` : le tableau du §2 de `docs/TESTS.md` doit montrer Goofy et Arcade avec « Rendu 3D : oui ». Pour éviter la récidive, un contrôle « chaque fichier importé par un jeu est dans precache.json » est fait par `tools/smoke.py pages` (section « Fichiers chargés mais absents de precache.json »).

## Vérification (13 décembre, commit `c6b7598`)
Le test hors connexion (précache `cdb1085a81bc`, lot 24) fait démarrer le menu, Libre, Goofy, Arcade et la page des triches réseau coupé, 20 s de jeu réel, sans erreur.

RÉPONSE :
