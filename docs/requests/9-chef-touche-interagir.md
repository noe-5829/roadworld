# Touche « interagir / descendre » différente selon le jeu
De : mission 9 (Relecteur)   Vers : chef
Urgence : confort
État : traitée

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C4 de `docs/REVUE.md`.
Où : `games/arcade/game.js:33` · `games/libre/game.js:49` · `games/goofy/player/30-state.js:119`

Arcade : E (et F tire). Libre et Goofy : F.

## Besoin (API souhaitée)
Choisir une convention, l'inscrire au contrat §3, puis la demander aux trois jeux.

RÉPONSE : tranchée : F (interagir / descendre) dans Libre et Goofy ; Arcade garde E car il est indépendant
