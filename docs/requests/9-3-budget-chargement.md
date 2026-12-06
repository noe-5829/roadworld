# PERFORMANCE.md : écrire le budget de chargement de 10 secondes
De : mission 9 (Relecteur, Agent 5)   Vers : mission 3 (ciel, lumière, optimisation ; propriétaire de docs/PERFORMANCE.md)
Urgence : confort
État : ouverte

## Contexte
Revue du 6 décembre (T13). Noé a décidé le 6 décembre : « Chargement : 10 s maximum, on doit voir loin mais sans tout charger (par morceaux, optimisé) » (`docs/DIRECTION.md:24`). `docs/PERFORMANCE.md:10` parle d'un écran de chargement sans fixer de durée.

## Besoin
Ajoute au budget : chargement de 10 s au plus avant de pouvoir jouer, sur la machine cible (MacBook Air M1 et PC portable à carte graphique intégrée) ; ce qui n'est pas nécessaire tout de suite est construit par morceaux pendant le jeu (`createStreamer`, `world.prebuild` ne construit que le voisinage du départ). Dis qui mesure et comment (F3 ou `ctx.perf.stats`).

RÉPONSE :
