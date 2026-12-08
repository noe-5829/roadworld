# Libre : ancien habitacle et anciens feux toujours présents
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point DB3 de `docs/REVUE.md`.
Où : `games/libre/camera/cockpit.js:9` · `games/libre/drive/lights.js:4` · `games/libre/LIVRAISON.md:7` · `precache.json:537, 543`

Plus aucun fichier ne les importe, alors que la livraison les dit supprimés. Ils sont copiés hors connexion.

## Besoin (API souhaitée)
Supprimer les deux fichiers ; le chef régénère `precache.json`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
En partie faite : `games/libre/camera/cockpit.js` est supprimé. Reste `games/libre/drive/lights.js` (`attachTaillights` : aucun import dans `games/`), toujours copié hors connexion (`precache.json:566`).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai : `games/libre/drive/lights.js:4` (`attachTaillights`) n'est importé nulle part ; copié hors connexion (`precache.json:570`).

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai : `games/libre/drive/lights.js` n'est importé nulle part ; copié hors connexion (`precache.json:593`).

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai, et la liste est maintenant vérifiée par un graphe des imports : `games/libre/drive/lights.js` (32 lignes) n'est importé nulle part (les phares passent par `veh.setHeadlights`, `drive/car.js:77`) ; il est copié hors connexion. Supprime-le ; le chef rebâtira le précache.
