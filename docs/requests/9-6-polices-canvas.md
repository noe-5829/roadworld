# Goofy : polices hors projet sur les canvas
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point D1 de `docs/REVUE.md`.
Où : `games/goofy/world/23-structures.js:60` · `games/goofy/police/66-police.js:72` · `games/goofy/bosses/61-entities.js:19`

Panneaux, police et boss utilisent RI Num/RI Txt/Impact/Arial, Barlow Condensed/Arial et system-ui. Le design demande Silkscreen et Pixelify Sans partout.

## Besoin (API souhaitée)
Utiliser `RW Pixel` / `RW Text` et redessiner après `document.fonts.load`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/goofy/world/23-structures.js:60` · `games/goofy/police/66-police.js:72` · `games/goofy/bosses/61-entities.js:19`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/goofy/world/23-structures.js:60` · `games/goofy/police/66-police.js:72` · `games/goofy/bosses/61-entities.js:19`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
En grande partie faite. Reste `games/goofy/world/23-structures.js:60, 77` (« RI Num », Impact, Arial Narrow sur les canvas des panneaux).

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `games/goofy/world/23-structures.js:60, 77`.
