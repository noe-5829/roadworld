# Arcade : coordonnées absolues, sans origine flottante
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C13 de `docs/REVUE.md`.
Où : `games/arcade/AGENT.md:38` · `docs/ARCHITECTURE.md:41`

Choix documenté (précision d'environ 1 mm jusqu'à 10 km), mais contraire à la règle commune.

## Besoin (API souhaitée)
Appliquer `ctx.origin`, ou borner le monde et demander la dérogation au chef.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. Le choix est documenté à `games/arcade/world/index.js:2` (« le noyau ne reçoit jamais update() »). À trancher avec le chef : garder l'exception (précision d'environ 1 mm jusqu'à 10 km) ou brancher `ctx.origin`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/arcade/world/index.js:2`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Toujours vrai. `games/arcade/world/index.js:2`.

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `games/arcade/world/index.js:2`.
