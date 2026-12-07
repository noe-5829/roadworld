# Goofy : requestAnimationFrame dans un effet
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C5 de `docs/REVUE.md`.
Où : `games/goofy/fx/goofy-stuff.js:103`

La boucle tourne à part du noyau (pause comprise).

## Besoin (API souhaitée)
Animer depuis `update(dt)`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/goofy/fx/goofy-stuff.js:103`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/goofy/fx/goofy-stuff.js:103`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : plus de `requestAnimationFrame` dans `games/goofy/fx/goofy-stuff.js`.
