# Libre : monde infini sans origine flottante
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C12 de `docs/REVUE.md`.
Où : `games/libre/world/index.js:28` · `docs/ARCHITECTURE.md:41`

Aucun usage de `ctx.origin` ni de `world:rebase` : loin du départ, la précision des positions se dégrade (tremblements).

## Besoin (API souhaitée)
Appliquer `ctx.origin` (contrat, précisions 1.1.0 ; `rebase` des véhicules et personnages).

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai, et le monde a changé de dossier : le défaut est maintenant dans `common/world/` (aucun appel à `ctx.origin` ni à `world:rebase` ; `common/world/index.js:55`, `common/world/cell.js`). À traiter dans le monde commun avant que Goofy ne l'adopte.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai : aucun appel à `ctx.origin` dans `common/world/` (`common/world/index.js:60, 74` créent les deux streamers) ni dans `games/libre/`. À faire avant que Goofy n'adopte le monde.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai, et c'est le point à faire avant la vague B : Goofy a déjà son origine flottante (`games/goofy/player/vehicle.js:203` émet `world:rebase`) et `common/stunts` la suit (`tracker.js:238`) ; il manque le monde commun (`common/world/` n'appelle ni `ctx.origin` ni `world:rebase`).

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai, et c'est le point à faire avant que Goofy n'adopte le monde : aucun `ctx.origin` ni `world:rebase` dans `common/world/`. Goofy a déjà la sienne (`games/goofy/player/vehicle.js:203`) et `common/stunts` la suit (`tracker.js:238`).
