# Arcade : second WebGLRenderer et requestAnimationFrame
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C2 de `docs/REVUE.md`.
Où : `games/arcade/garage/stage.js:10` · `games/arcade/garage/index.js:9`

Contraire à `ARCHITECTURE.md` (un seul renderer, boucle du noyau) ; un second contexte GPU coûte cher sur le M1.

## Besoin (API souhaitée)
Rendre l'aperçu avec le renderer du noyau (cible ou découpe) depuis `update`/`render`, ou demander une API à la mission 1.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/arcade/garage/stage.js:10` (second `WebGLRenderer`) · `games/arcade/garage/index.js:9, 10` (`requestAnimationFrame`).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/arcade/garage/stage.js:10` · `games/arcade/garage/index.js:9, 10`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
En partie faite : la boucle propre est partie de `games/arcade/garage/index.js`. Reste le second `WebGLRenderer` : `games/arcade/garage/stage.js:29`.

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `games/arcade/garage/stage.js:29`.
