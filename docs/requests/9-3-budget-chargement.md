# PERFORMANCE.md : écrire le budget de chargement de 10 secondes
De : mission 9 (Relecteur, Agent 5)   Vers : mission 3 (ciel, lumière, optimisation ; propriétaire de docs/PERFORMANCE.md)
Urgence : confort
État : faite

## Contexte
Revue du 6 décembre (T13). Noé a décidé le 6 décembre : « Chargement : 10 s maximum, on doit voir loin mais sans tout charger (par morceaux, optimisé) » (`docs/DIRECTION.md:24`). `docs/PERFORMANCE.md:10` parle d'un écran de chargement sans fixer de durée.

## Besoin
Ajoute au budget : chargement de 10 s au plus avant de pouvoir jouer, sur la machine cible (MacBook Air M1 et PC portable à carte graphique intégrée) ; ce qui n'est pas nécessaire tout de suite est construit par morceaux pendant le jeu (`createStreamer`, `world.prebuild` ne construit que le voisinage du départ). Dis qui mesure et comment (F3 ou `ctx.perf.stats`).

RÉPONSE :

## Revue du 7 décembre 2026 (`4012f4c`)
Fait par le relecteur, faute d'agent pour la mission 3 (`DIRECTION.md:56`) : `docs/PERFORMANCE.md:10` donne maintenant le budget de 10 s (et le budget de 8 s de `world.prebuild`). Le chef peut corriger la formulation.
