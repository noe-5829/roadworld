# Libre : garage hors du design commun
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point D2 de `docs/REVUE.md`.
Où : `games/libre/hud/index.js:60, 62, 69, 76`

Styles écrits en ligne et émoji 🔒, rendu comme un glyphe illisible.

## Besoin (API souhaitée)
Utiliser `ctx.ui.garage` ou les classes communes, et `icon()` de `common/ui` pour le cadenas.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/libre/hud/index.js:60, 61, 67, 74`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/libre/hud/index.js:62, 63, 69, 76`. À faire avant d'y ajouter les améliorations de la voiture (`docs/PLAN.md`).

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai : `games/libre/hud/index.js:62, 63, 69`. À faire avant d'y ajouter la boutique d'améliorations (`docs/CONSIGNES-VAGUE-B.md`) ; `ui.garage.show` existe (`CONTRACT.md:68`).

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai, et la boutique du lot 6 ajoute des styles en ligne : `games/libre/hud/index.js:63, 66, 78, 90, 104` ; journal des œufs `games/libre/eggs/index.js:123, 126, 132` (`#5fc58a`, `#777`, `font-weight:700`) ; bandeau de touches `games/libre/game.js:20`. L'émoji 🔒 est parti. À faire avant d'étendre la boutique ; voir aussi `10-libre-design.md`.
