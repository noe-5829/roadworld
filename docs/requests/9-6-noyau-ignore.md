# Goofy : paliers de performance, manifest.js et START_MONEY
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C10 de `docs/REVUE.md`.
Où : `games/goofy/manifest.js:2` · `games/goofy/engine/modules.js:13` · `games/goofy/config.js:8`

Goofy ne lit jamais `ctx.perf.tier` ; `manifest.js` est une liste de scripts qui double `engine/modules.js` (le nom est réservé aux ressources) ; `START_MONEY` n'est pas utilisé.

## Besoin (API souhaitée)
Brancher les densités sur `ctx.perf.tier`, supprimer ou renommer `manifest.js`, utiliser ou retirer la constante.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/goofy/manifest.js:2` (liste de scripts) · `games/goofy/engine/modules.js:13` · `games/goofy/config.js:8` (`START_MONEY`) ; aucun usage de `ctx.perf.tier`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/goofy/manifest.js:2` · `games/goofy/config.js:8`. Le testeur mesure 409 appels de rendu (budget 350 : `8-6-goofy-poids-rendu`).

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
En partie faite (`START_MONEY` est lu : `games/goofy/config.js:9`). Reste : `games/goofy/manifest.js:2` (liste de scripts, le nom est réservé aux ressources) et la lecture de `ctx.perf.tier` (aucune dans `games/goofy/`).

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `games/goofy/manifest.js:2` · aucune lecture de `ctx.perf` dans `games/goofy/`.
