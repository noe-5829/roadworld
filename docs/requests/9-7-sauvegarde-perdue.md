# Arcade : la progression est perdue si on quitte en pleine partie
De : mission 9 (Relecteur)   Vers : mission 7 (Arcade)
Urgence : bloquant
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point B3 de `docs/REVUE.md`.
Où : `games/arcade/game.js:38, 166` · `games/arcade/economy/index.js:8, 15` · `games/arcade/missions/index.js:22`

`ctx.save.set('p', …)` n'est appelé qu'à la fin d'une partie, à un achat, au garage ou pour un secret. Les gains et les missions ne sont pas écrits. Reproduit : mission réussie (+400 $), pause → `roadworld.arcade` = `{"v":1,"data":{}}` ; au retour : 0 $, 0 mission sur 87.

## Besoin (API souhaitée)
Appeler `ctx.save.set('p', S.save)` juste après le chargement, puis après chaque gain et chaque avancée de mission (l'écriture est déjà différée de 2 s par le noyau).

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai sur `2f12862` (code inchangé par la v2). `games/arcade/economy/index.js:11` (`earn` n'écrit pas) · `games/arcade/missions/index.js:22` · `games/arcade/game.js:175`. Pistes : écrire dans `earn()` avec l'écriture différée du noyau (`ctx.save.set` n'écrit qu'après 2 s et à `pagehide`), ou à chaque mission réussie.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai (Arcade inchangé depuis le 5 décembre). `games/arcade/economy/index.js:11` · `games/arcade/missions/index.js:22` · `games/arcade/game.js:175`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `games/arcade/economy/index.js:11` (`earn` écrit), `games/arcade/missions/index.js:18`, `games/arcade/game.js:46, 189`.
