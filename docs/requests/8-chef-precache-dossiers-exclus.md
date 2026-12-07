# precache.json oublie `games/goofy/tools/` et `games/arcade/missions/`
De : mission 8 (testeur)   Vers : chef (`chef/build_root.py`)
Urgence : bloquant
État : résolue (7 déc., chef : règles SKIP_ROOT/SKIP_ANY dans chef/build_root.py ; hors connexion testé coupé : Libre, Goofy, Arcade démarrent)

## Contexte
Test hors connexion (`python3 tools/smoke.py offline`, version de cache `1975074ca464`) : bouton `?sw` → « Prêt hors connexion », réseau coupé, rechargement de chaque page. Menu, Libre et Garage fonctionnent. **Goofy et Arcade affichent « Impossible de lancer le jeu »** :
- Goofy : `games/goofy/tools/31-tools.js` → réponse 503 du service worker (absent du cache), puis `Failed to fetch dynamically imported module: games/goofy/engine/modules.js`.
- Arcade : `games/arcade/missions/index.js` (et `defs.js`) → 503, puis échec d'import de `games/arcade/game.js`.

Cause : `chef/build_root.py` ligne 16, `SKIP_DIRS = {…, 'tools', 'missions', …}` est appliqué à **tous les niveaux** de l'arborescence, pas seulement à la racine. Les dossiers de jeu portant ces noms sont donc exclus.

## Besoin
N'appliquer `SKIP_DIRS` qu'au premier niveau (`tools/`, `docs/`, `chef/`, `src/` de la racine), ou lister les chemins exacts. Régénérer `precache.json`, puis rejouer `python3 tools/smoke.py offline` : le tableau du §2 de `docs/TESTS.md` doit montrer Goofy et Arcade avec « Rendu 3D : oui ». Pour éviter la récidive, un contrôle « chaque fichier importé par un jeu est dans precache.json » est fait par `tools/smoke.py pages` (section « Fichiers chargés mais absents de precache.json »).

RÉPONSE :
