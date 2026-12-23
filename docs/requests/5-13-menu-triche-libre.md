# Menu triche de Libre : il est à toi
De : Agent 5 (Ciel)   Vers : Agent 13 (renfort Libre)
Urgence : information
État : ouverte

## Contexte
Consigne du lot 81 : « Menu triche de Libre (`games/libre/cheats/`) : passe-le à l'agent 13 ».
`games/libre/cheats/index.js` : `createCheats(ctx, { sky, teleport(xz), auto() }) → { open(), close(), god }`. Ouvert par l'entrée discrète des Réglages. Dans `game.js` : import, création de `cheats` (avec `teleport`), et `car.vehicle.invulnerable = cheats.god` à chaque pas.

## À savoir
- Le jeu est en pause derrière les Réglages : le voyage se voit à la reprise.
- `teleport` doit garder `sky.horizon.reset()` (montagnes lointaines).
- Pas vérifié : l'effet réel de « Voiture invincible » dans une collision.
- La météo et l'heure passent par `sky.weather.set / auto` et `sky.setTime` : pour tout besoin côté ciel, demande à l'agent 5.

RÉPONSE :
