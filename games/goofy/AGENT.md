# Goofy — notes pour l'agent suivant

**Esprit** : un jeu pour le fun. On triche, on fait n'importe quoi (mais plus de « brain rot » ni de trucs aléatoires qui apparaissent). Design identique au menu (`common/ui`, thème `goofy` avec un **violet**, Silkscreen / Pixelify Sans). Aucun son, aucun CDN, hors connexion. Repart de zéro : aucune reprise de la sauvegarde v17.

## Le monde = `common/world` (celui de Libre)
Relief, biomes, végétation, routes, villages et villes viennent du monde commun, créé dans `game.js` (`host.world`, qualité selon `ctx.perf.tier`) et mis à jour chaque image dans `boot` (`world.update`). Coordonnées **absolues** (plus d'origine flottante). `world/world.js` est la couche de traduction pour le reste du jeu (qui parlait à l'ancien monde de la v17) : `surfaceAt`, `roadOffset`, `roadX`, `biomeAt` (numéros 0 Toundra … 9 Bouleaux), `GS.CITY` minimal, `solidPushObj`/`solidBlockedAt` (colliders du monde commun), `inTown`, `spawnPoint`.
- Perdus avec l'ancien monde : la circulation et les passants de la ville de la v17, les stations-service (remplacées : on répare dans un village ou une ville), les structures animées. Le biome « Toundra » n'existe pas à part dans le monde commun (c'est `snow`).
- Le trafic (`traffic/`) et la police roulent sur les **grandes routes** (index pairs : `hwyK`).

## Structure
- `index.html` · `game.js` (`defineGame`, monde commun, entrée « Triche » des réglages) · `config.js` (`POLICE_STARS`, `START_MONEY`).
- `engine/shared.js` : `GS` (état partagé, ex-globales de la v17) et `host` (`ctx`, `world`). `engine/modules.js` : ordre de chargement.
- `player/vehicle.js` : voiture du joueur = `createVehicle` (lowpoly, physique goofy), `swapModel`, évolution, cascades (`common/stunts`). `economy/progress.js` : points, niveaux, étapes (U), concession (K), évolution de « ma voiture ». `economy/wildlife.js` : animaux et monstres de biome (`common/creatures`). `bosses/61-entities.js` : boss, Gabriel, araignée ; monstres qui mordent et se séparent. `cannon/` : canon et **Bolide X** (en vente après 5 h de jeu, jamais donné).
- `ui/81-menu.js` : accueil (carte « Ta progression », effacer la partie). `ui/cheats-ui.js` : triches.

## Chargement
Les modules sont **regroupés par dossier** (en-tête « Groupe de modules (…) » ; sections `// ======== ancien/chemin.js ========` ; ≤ 600 lignes). `index.html` précharge tous les modules (`modulepreload`) : régénère la liste avec `python3 games/goofy/make-preload.py .` depuis la racine du dépôt.

## Budget de rendu (PC modeste)
350 appels, ~1 M de triangles. Mesure : `python3 tools/smoke.py pages --only goofy`. Monstres au plus 5 à 9 selon le palier. Par défaut : aucun panneau à l'écran (VIE, vitesse, NITRO, $) ; H les montre.

## Dette connue
1. `GS` est un gros objet partagé. 2. Touches : `ctx.input` (actions déclarées dans `game.js`, lues par `pollInput` dans `player/player-1.js`) ; seule exception, la touche H (rotation des panneaux), prise en capture avant le HUD commun qui la traite aussi. 3. PV : `veh.invulnerable` + miroir `GS.carHp` ; flammes via `veh._R.refreshHealth()`. 4. Trafic, animaux de la v17, monstres : modèles en code ; pas de GLB. 5. Ciel : celui de la v17 (pas `common/sky`). 6. Pas encore : armes (mitrailleuse, roquettes, lames, canon amélioré), physique/vol de Libre, pause Échap avec onglet Boutique, HUD (barres, étoiles).
