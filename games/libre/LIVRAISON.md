# Livraison 18 — Goofy : sol dessiné (étape 1 de l'adoption)

Fichier changé : `games/goofy/world/world.js` (1 ligne). `surfaceAt` renvoie maintenant la hauteur du relief DESSINÉ (`host.world.terrainAt`, comme la voiture avec `groundAt`) au lieu de la formule (écart 0,2 à 1 m) : animaux, gens, props, explosions, caméra posés sur le même sol que la voiture. Repli sur la formule si le monde n'est pas prêt.

Testé : Goofy `?city`, démarrage, conduite, 0 erreur, `check-imports` OK. Pas mesuré sur un vrai M1.

## MESSAGE POUR LE CHEF
- Merger `games/goofy/world/world.js` (seul fichier touché). Pas de changement dans les dossiers des autres.
- Étape suivante côté Goofy : routes/carrefours et maisons de Libre (déjà dans `common/world`, donc automatiquement vus), puis packs nature/train. Je continue par étapes, Goofy reste jouable à chaque livraison.
