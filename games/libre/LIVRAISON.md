# Livraison — Monde commun + Libre (agent 5), étape 2 : le monde est dans `common/world/`

## Fait
- **`docs/requests/5-monde-commun.md`** : ce qui passe dans le monde commun, ce qui reste dans Libre, API et niveaux de qualité (à valider par le chef).
- **`common/world/`** (nouveau) : terrain, eau, routes, villages et villes (modèles GLB, repli en code), végétation, chargement par morceaux, collisions, monde vu par les véhicules. `createWorld(ctx, { seed, quality: 'max'|'standard'|'light', features, hooks })`, puis `await world.load()`, `world.prebuild()`, `world.update()`. Aucune règle de jeu. `AGENT.md` dans le dossier. Hors connexion, aucun CDN.
- **`games/libre/`** ne garde que le jeu : conduite, caméra, à pied, easter eggs, interface, faune, trafic. Les easter eggs sont dessinés par le crochet `hooks.decorate` ; l'effet des plaques de vitesse reste dans la voiture (le monde dit seulement `padAt`).
- Je réapplique ici des changements déjà livrés mais pas encore dans `main` : villages plus nombreux et villes plus petites, vieille citadine crème au départ, hauteur de chaussée sous les roues et contrôle « jamais sous le sol ».
- **Vérifié à l'écran** (navigateur sans carte graphique, qualité `max`) : même route, même ciel, même carte qu'avant le déplacement ; la voiture roule et flotte sur le lac ; aucune erreur dans la console. La voiture a changé (vieille citadine crème) à cause du point précédent, pas du déplacement.
- `tools/check-imports.mjs` : aucune erreur dans `common/world` ni `games/libre` (les 2 erreurs sont dans `games/goofy`).

## À savoir
- Les niveaux `standard` et `light` n'ont pas été vus à l'écran. La graine change le relief, les biomes et les villages, pas encore le tracé du quadrillage de routes.
- Défaut vu à l'écran : la voiture laisse des traces de pneus sur l'eau (effet du module `fx`, pas du monde).
- Le jeu Libre garde ses choix : pas de son, pas de triche, hors connexion, touches Z Q S D et flèches, pas de mode vol pour l'instant.
- Train : non commencé.
