# Hors connexion : Goofy et Arcade ne démarrent pas
De : mission 9 (Relecteur)   Vers : chef
Urgence : bloquant
État : traitée

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point B1 de `docs/REVUE.md`.
Où : `chef/build_root.py:16` · `games/arcade/game.js:18` · `games/goofy/engine/modules.js:13`

`SKIP_DIRS` écarte tout dossier nommé `tools` ou `missions`, à n'importe quelle profondeur. `precache.json` ne contient donc ni `games/arcade/missions/` ni `games/goofy/tools/31-tools.js`. Reproduit sur 37a99cf : « Prêt hors connexion », réseau coupé → Arcade affiche « Impossible de lancer le jeu », Goofy ne charge pas ses modules ; Libre démarre. `docs/STATUS.md` dit que tout se charge.

## Besoin (API souhaitée)
N'écarter `tools`, `missions`, etc. qu'à la racine (comparer `rel.parts[0]`), relancer `python3 chef/build_root.py`, vérifier que les fichiers cités sont dans `precache.json`.

RÉPONSE : traitée le 5 déc. : SKIP_ROOT à la racine seulement, testé réseau coupé (Libre, Goofy, Arcade démarrent)
