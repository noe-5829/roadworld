# Arcade : actions aux noms non standard
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C3 de `docs/REVUE.md`.
Où : `games/arcade/game.js:33`

`hand` au lieu de `handbrake` : pas de libellé français ni de manette. `slot2` et `missions` s'affichent bruts dans l'écran Commandes.

## Besoin (API souhaitée)
Renommer en `handbrake` ; fournir des libellés pour les actions propres au jeu.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/arcade/game.js:35` (`hand`, `slot2`, `missions`).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai (Arcade inchangé depuis le 5 décembre). `games/arcade/game.js:35`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `games/arcade/game.js:37` (`handbrake` ; plus de `hand` ni de `slot2`).
