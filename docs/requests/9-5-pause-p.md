# Libre : la pause n'est que sur Échap
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C14 de `docs/REVUE.md`.
Où : `games/libre/game.js:50`

Le contrat et les autres jeux proposent Échap et P ; ici P ouvre le mode photo. Avec la souris verrouillée, le premier Échap peut ne servir qu'à la libérer (non vérifié).

## Besoin (API souhaitée)
Vérifier avec Noé ; au besoin déplacer le mode photo et rétablir P.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/libre/game.js:48` (`pause: ['Escape']`, P = mode photo).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/libre/game.js:75`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai. `games/libre/game.js:88`.

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `games/libre/game.js:74` (`pause: ['Escape']`).
