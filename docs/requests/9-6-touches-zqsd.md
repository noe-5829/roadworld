# Goofy : déclarer les touches de conduite dans `bindings`
De : mission 9 (Relecteur, Agent 5)   Vers : mission 6 (Goofy, Agent 2)
Urgence : confort
État : ouverte

## Contexte
Revue du 7 décembre, lot 4 (C15). Le point bloquant d'origine est réglé : Z/↑, S/↓, Q/←, D/→ marchent en voiture et à pied (`games/goofy/player/30-state.js:80-85`, `foot/67-foot.js:177, 181`). Il reste la « dette » que `games/goofy/game.js:13` nomme elle-même : `bindings` ne déclare que la pause, les touches sont lues au clavier brut.

## Besoin
Déclarer les actions de conduite dans `bindings` (comme Libre, `games/libre/game.js:86` : `accelerate`, `brake`, `left`, `right`, plus tes touches spéciales : croisière, nitro, drift, vol, turbo, conduite normale) et lire `ctx.input`. Effets attendus : l'écran Commandes commun les affiche, elles sont réassignables, la manette marche (`CONTRACT.md:46`). À faire avec l'adoption du monde commun (vague B) plutôt que séparément si c'est plus simple pour toi.

RÉPONSE :

## Revue du 7 décembre 2026, lots 5 à 7 (`9260937`)
Toujours vrai. `games/goofy/game.js:13` · `games/goofy/player/30-state.js:80-85`.
