# Arcade : véhicules, personnages et effets en double de common/
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point DB2 de `docs/REVUE.md`.
Où : `games/arcade/cars` · `games/arcade/people` · `games/arcade/gfx/fx.js` · `games/arcade/AGENT.md:41`

Le dossier garde ses propres modèles parce que `common/` n'était qu'une ébauche ; les versions finales sont livrées.

## Besoin (API souhaitée)
Brancher les modules communs, puis supprimer les copies ; mettre `AGENT.md` à jour.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
En grande partie faite : la v2 d'Arcade passe par `common/vehicles` (`games/arcade/cars/vehicle.js:3`, `garage/stage.js:2`), `common/fx` (`gfx/fx.js:3`) et `common/people` (`game.js:14`, `people/ped.js:3`). Reste : `games/arcade/gfx/models.js` (190 lignes, `buildModel` n'est appelé nulle part ; copié dans `precache.json:491`) et `gfx/people.js:6` + `people/ped.js:2` (la géométrie des personnages à côté de `createPerson`). `games/arcade/AGENT.md:12-14` décrit déjà le bon état.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/arcade/gfx/models.js:1-4` (`buildModel` jamais appelé ; `precache.json:495`) · `gfx/people.js:6` · `people/ped.js:2`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai. `games/arcade/gfx/models.js:178` (`buildModel` n'est appelé nulle part ; `precache.json:514`) · `gfx/people.js` · `people/ped.js`.

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
**Élargie** : un graphe des imports montre un second fichier mort. `games/arcade/world/city.js` (61 lignes) n'est importé par personne (les ids `'city'` des autres fichiers sont des chaînes) ; avec `games/arcade/gfx/models.js:178` (`buildModel` jamais appelé), les deux sont copiés hors connexion. Reste aussi `gfx/people.js` · `people/ped.js` (géométrie à côté de `createPerson`).
