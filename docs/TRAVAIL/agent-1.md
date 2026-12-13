
## Message du chef (lot 21)
Neige fusionnée. Goofy utilise maintenant `common/world/` : ajoute le biome **Toundra** dans `biomeAt`, prévois piétons/trafic de ville via `common/people`, et l'éclairage par pixel du terrain (`docs/requests/5-1-eclairage-par-pixel.md`).

## Message du chef (11 déc. soir)
Goofy est revenu à la v17 sur `main` (la version sur `common/world` est dans la branche `goofy-common-world`). Aide l'agent 2 : vérifie dans `common/world` le chargement/déchargement des routes et `terrainAt`/`groundAt` (routes qui disparaissent, sol traversable côté Goofy).

## Message du chef (12 déc.)
Vérification reçue, merci. Le sol traversable venait de la v17 vs migration, plus d'objet pour l'instant. Avance sur Libre (villages, biomes, `common/world`).

## Message du chef (13 déc. soir) — textures de sol de Goofy (demande de Noé)
Dans le Goofy de `main` (v17, `games/goofy/world/world-1.js` : `terrainMat`, `terrainColor` dans `world-2.js`), le sol est une couleur par sommet avec un bruit de détail. Noé veut des **textures de sol améliorées** (herbe, neige, sable, terre, roche, route) sans alourdir : détail par texture ou bruit procédural plus riche en shader, pas de géométrie en plus. Capture avant/après par biome, smoke 0 erreur. Reprends les bonnes idées du sol de `common/world`.
