# Goofy : Q et D ne font pas tourner la voiture
De : mission 8 (testeur)   Vers : mission 6 (Goofy)
Urgence : confort (règle de Noé)
État : ouverte

## Contexte
`AGENTS.md` (décision de Noé du 4 décembre) : « Se déplacer et conduire avec Z Q S D et les flèches, dans tous les jeux. » Libre et Arcade le font (`bindings` : `left: ['q', 'ArrowLeft']`…). Dans Goofy, d'après le code et la légende affichée en jeu :
- `games/goofy/player/30-state.js` lignes 115-117 : `q` → `setMode(0)`, `e` → `setMode(1)`, `d` → `setMode(2)` (modes normal / vol / turbo).
- `games/goofy/player/70-simulation.js` ligne 104 et `foot/67-foot.js` ligne 177 : le virage ne lit que `keys.ArrowLeft` / `keys.ArrowRight`.
La légende du jeu dit « ← → Tourner » et « Q E D Normal · vol · turbo ». Sur un clavier français, Q et D ne tournent donc pas. (Établi par lecture du code ; la dette sur le clavier brut est déjà notée dans `games/goofy/AGENT.md`, mais pas ce point.)

## Besoin
Q = tourner à gauche, D = tourner à droite (comme les flèches), à pied comme en voiture ; déplacer les changements de mode sur d'autres touches (ex. 1-2-3, ou Maj/Ctrl) et mettre la légende à jour. Idéalement passer par `ctx.input` (`bindings`) pour que le menu « Commandes » les liste.

RÉPONSE :
