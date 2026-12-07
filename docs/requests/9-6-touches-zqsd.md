# Goofy : Z Q S D + flèches non respecté
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : bloquant
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point B2 de `docs/REVUE.md`.
Où : `games/goofy/player/70-simulation.js:104, 105, 106` · `games/goofy/foot/67-foot.js:177, 181` · `games/goofy/player/30-state.js:112, 115, 117` · `games/goofy/game.js:13` · `games/goofy/index.html:43`

↑ et ↓ ne font rien. Q repasse en conduite normale et D lance le turbo ; aucune des deux ne tourne. Vérifié dans le navigateur. `bindings` ne déclare que la pause : l'écran Commandes ne liste rien d'autre et aucune touche n'est réassignable.

## Besoin (API souhaitée)
Z/↑ avancer, S/↓ freiner et reculer, Q/← et D/→ tourner, en voiture et à pied. Déplacer les modes (Q, E, D) et la combinaison A+Z+E sur d'autres touches, passer par `ctx.input` (contrat §3), mettre à jour l'aide.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai, c'est le point le plus important pour Goofy (le jeu à finir en premier). `games/goofy/player/70-simulation.js:104-106` · `foot/67-foot.js:177, 181` · `player/30-state.js:112-117` · `game.js:13` · `index.html:29-31`. ↑ et ↓ ne font rien ; Q = conduite normale, D = turbo, E = vol : ces trois modes sont à déplacer sur d'autres touches ou sur des actions déclarées dans `bindings` (le contrat réserve Z Q S D et les flèches à la conduite, à pied comme en voiture).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai, et le testeur le confirme (`8-6-goofy-touches-qd`). `games/goofy/player/70-simulation.js:104-106` · `foot/67-foot.js:177, 181` · `player/30-state.js:112-117` · `game.js:13` · `index.html:29-31`.
