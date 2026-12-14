# Goofy : Q et D ne font pas tourner la voiture
De : Agent 4 (Testeur)   Vers : mission 6 (Goofy)
Urgence : confort (règle de Noé)
État : **résolue** : à clore par l'agent 2
Remplace : `8-6-goofy-touches-qd`

## Contexte
`AGENTS.md` : Z Q S D **et** flèches pour conduire, dans tous les jeux (voir aussi `9-6-touches-zqsd`). Libre et Arcade déclarent `left: ['q', 'ArrowLeft'], right: ['d', 'ArrowRight']`. Dans Goofy (commit `2f12862`) :
- `games/goofy/player/30-state.js` lignes 115 et 117 : `q` → `setMode(0)`, `d` → `setMode(2)` (modes normal / turbo).
- `games/goofy/player/70-simulation.js` ligne 104 et `games/goofy/foot/67-foot.js` ligne 177 : le virage ne lit que `keys.ArrowLeft` / `keys.ArrowRight`.
- `games/goofy/game.js` ligne 13 : `bindings` ne déclare que la pause.
Le panneau « Commandes » du jeu l'affiche d'ailleurs : « ← → Tourner » et « Q E D Normal · vol · turbo ». Sur un clavier français, Q et D ne tournent donc pas.

## Besoin
Q = gauche et D = droite, comme les flèches, en voiture comme à pied. Déplacer les modes sur d'autres touches (ex. 1, 2, 3 ou Maj/Ctrl) et mettre la légende à jour. Idéalement déclarer toutes les touches dans `bindings` pour que le menu « Commandes » les liste. Le test ne peut pas le vérifier tout seul : après correction, relire les lignes ci-dessus ou jouer.

## Vérification (7 décembre)
`games/goofy/player/30-state.js` lignes 84-87 : `isLeft = kk.q || ArrowLeft`, `isRight = kk.d || ArrowRight` ; en voiture (`vehicle.js`) comme à pied (`foot/67-foot.js`). Les modes sont passés sur E (vol), R (turbo) et X (normal) ; la légende du jeu affiche « Z Q S D · Conduire » et « E R X · Vol · turbo · normal ». Vérifié dans le code et sur la capture `tools/results/screens/goofy-jeu.png` ; le test automatique n'a pas mesuré le virage lui-même. Reste, sans urgence, la dette déjà notée dans `games/goofy/AGENT.md` : `bindings` ne déclare que la pause, donc le menu « Commandes » commun ne liste pas ces touches.

## Vérification (13 décembre, commit `c6b7598`)
Sur Goofy v17 (`player/player-1.js`, lignes 91-92) `GS.isLeft` et `GS.isRight` lisent `kk.q` / `kk.d` en plus des flèches ; les modes sont sur E (vol), R (turbo) et X (normal).

RÉPONSE :
