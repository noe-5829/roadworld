# Arcade : le bouton « Menu » du titre ne mène pas à la racine
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C1 de `docs/REVUE.md`.
Où : `games/arcade/game.js:134` · `games/arcade/screens/index.js:22`

Il ouvre `menu/index.html` (la source) au lieu de la racine.

## Besoin (API souhaitée)
Appeler `ctx.quitToMenu()`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/arcade/game.js:143` (`../../menu/index.html`) · `games/arcade/screens/index.js:22`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/arcade/game.js:143` · `games/arcade/screens/index.js:22`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `games/arcade/game.js:157` (`quit: () => ctx.quitToMenu()`).
