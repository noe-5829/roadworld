# Goofy : véhicules, personnages et effets en double de common/
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point DB1 de `docs/REVUE.md`.
Où : `games/goofy/player/40-player-car.js` · `games/goofy/player/42-damage.js` · `games/goofy/people/43-people.js` · `games/goofy/fx/51-particles.js` · `docs/requests/4-jeux-integration-vehicules.md`

Voitures (`player/40`, `42`), passants (`people/43`) et effets (`fx/51`) refont ce que fournit la mission 4.

## Besoin (API souhaitée)
Brancher `common/vehicles`, `people`, `fx` (recette dans la demande 4-jeux), puis supprimer les copies.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai : Goofy n'importe rien de `common/vehicles`, `people`, `fx`, `world` (`games/goofy/` n'a pas changé depuis le 5 décembre). Prochaine étape annoncée (`DIRECTION.md:42`). Fichiers : `player/40-player-car.js`, `player/42-damage.js`, `people/43-people.js`, `fx/51-particles.js`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai (Goofy : seuls `config.js` et `index.html` ont changé depuis le 5 décembre). Vague B du plan (`docs/PLAN.md`).

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
En grande partie faite : Goofy utilise maintenant `common/vehicles` (`player/vehicle.js:1`, `ui/81-menu.js:4`, `economy/progress.js:6`) et `common/fx`. Reste `games/goofy/people/43-people.js` (doublon de `common/people`) et le monde propre de Goofy (vague B : `common/world/`, `common/creatures/`, `common/stunts/`).

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai (Goofy n'a pas changé depuis le lot 4). `games/goofy/people/43-people.js` ; le monde propre de Goofy ; vague B : `common/world/`, `common/creatures/`, `common/stunts/`.
