# Goofy : Q et D ne font pas tourner la voiture
De : mission 8 (Testeur)   Vers : mission 6 (Goofy)
Urgence : confort (règle de Noé)
État : ouverte (mise à jour du 6 décembre de la demande du 5 décembre : défaut toujours présent)

## Contexte
`AGENTS.md` : Z Q S D **et** flèches pour conduire, dans tous les jeux (voir aussi `9-6-touches-zqsd`). Libre et Arcade déclarent `left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight']`. Dans Goofy (commit `2f12862`) :
- `games/goofy/player/30-state.js` lignes 115 et 117 : `q` → `setMode(0)`, `d` → `setMode(2)` (modes normal / turbo).
- `games/goofy/player/70-simulation.js` ligne 104 et `games/goofy/foot/67-foot.js` ligne 177 : le virage ne lit que `keys.ArrowLeft` / `keys.ArrowRight`.
- `games/goofy/game.js` ligne 13 : `bindings` ne déclare que la pause.
Le panneau « Commandes » du jeu l'affiche d'ailleurs : « ← → Tourner » et « Q E D Normal · vol · turbo ». Sur un clavier français, Q et D ne tournent donc pas.

## Besoin
Q = gauche et D = droite, comme les flèches, en voiture comme à pied. Déplacer les modes sur d'autres touches (ex. 1, 2, 3 ou Maj/Ctrl) et mettre la légende à jour. Idéalement déclarer toutes les touches dans `bindings` pour que le menu « Commandes » les liste. Le test ne peut pas le vérifier tout seul : après correction, relire les lignes ci-dessus ou jouer.

RÉPONSE :
