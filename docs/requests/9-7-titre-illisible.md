# Arcade : le sous-titre « ROAD WORLD » est dédoublé
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M8 de `docs/REVUE.md`.
Où : `games/arcade/screens/arcade.css:4, 5`

Le `<small>` rouge hérite du gros contour noir du logo, à une taille bien plus petite.

## Besoin (API souhaitée)
Donner au `small` son propre `text-shadow` (plus fin, ou `none`).

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai d'après le code (non revu à l'écran). `games/arcade/screens/arcade.css:4, 5`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai d'après le code (non revu à l'écran). `games/arcade/screens/arcade.css:4, 5`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai d'après le code (CSS inchangé par la v3 ; non revu à l'écran). `games/arcade/screens/arcade.css:4, 5`.

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai d'après le code (non revu à l'écran). `games/arcade/screens/arcade.css:4, 5`.
