# Goofy — notes pour l'agent suivant

**Esprit** : un jeu pour le fun, sans réfléchir. On triche, on fait n'importe quoi, petites idées drôles (touche G, araignée géante…). Pas de punition lourde. Design identique au menu (`common/ui`, thème `goofy` avec un **violet** à la place de l'orange, Silkscreen / Pixelify Sans). Aucun son, aucun CDN, hors connexion. Repart de zéro : pas de reprise de la sauvegarde de la v17.

**Monde** : `world/` est encore la v17 portée : l'adoption de `common/world/` n'est PAS faite (voir LIVRAISON.md : trafic, villes, structures et sites en dépendent). Ne le modifier que pour cette adoption. Tout ce qui touche au décor se fait depuis l'extérieur (`render/render-2.js`, `boot/boot.js`).

## Structure
- `index.html` (boot du noyau) · `game.js` (`defineGame`, entrée « Triche » des réglages) · `config.js` (interrupteurs : `POLICE_STARS`, `ALWAYS_LEVIATHAN`, `START_MONEY`).
- `engine/shared.js` : `GS` (état partagé, ex-globales de la v17) et `host` (contexte du noyau). `engine/modules.js` : ordre de chargement.
- `player/vehicle.js` : voiture du joueur = `createVehicle` (style `lowpoly`, physique `goofy`), n'importe quel modèle du catalogue (`swapModel`). Le module fait conduite, dégâts nets, flammes, feux, vue intérieure + sapin ; le jeu garde les PV (`GS.carHp`), boutique, canon, ailes, triches.
- `economy/economy-2.js` (boutique et faune) : faune et monstres de biome (`common/creatures`) : animaux en entrant dans un biome, monstre du biome avec une chance, plus de monstres avec le niveau, jamais de boss tout seul.
- `economy/economy-3.js` (progression) : points cumulés, niveaux (difficulté), étapes d'amélioration (U), concession de voitures (K), évolution de « ma voiture » (verte moche → rouge → jaune), argent des cascades (`common/stunts`, branché dans `player/vehicle.js`), biomes visités. `economy/62-shop.js` : boutique 1–9, 0.
- `bosses/61-entities.js` : monstres (boss, Gabriel, brainrots, **araignée géante**), difficulté par niveau, 9 monstres au plus.
- `ui/81-menu.js` : thème par biome, préchauffage, carte « Ta progression », « Effacer la partie ». `ui/ui-1.js` : panneau de triche (ouvert par `cheats.html` → `index.html?triche`, ou par l'entrée « Triche » des réglages).
- `render/render-2.js` : arbres simplifiés au-delà des chunks voisins. `boot/90-boot.js` : boucle, chargement progressif des chunks.

## Règles de rendu (PC modeste)
Budget : 350 appels de rendu, ~1 M de triangles. Mesure du testeur (`tools/smoke.py pages --only goofy`) : 437 appels / 1,16 M avant → **248 / 479 k** (p95). Leviers : arbres simplifiés (`tree-lod.js`), rayon de chunks 4 en toutes circonstances, 9 monstres au plus, trucs goofy en un seul maillage. Mesure avant d'ajouter du décor.

## Dette connue
1. `GS` est un gros objet partagé : à découper par système.
2. Touches au clavier brut (`player/30-state.js`, `GS.isFwd/isBack/isLeft/isRight`), pas `ctx.input`.
3. PV : `veh.invulnerable = true` + miroir `GS.carHp → veh.hp` ; flammes via `veh._R.refreshHealth()` (interne au module : demander `v.setHp()` à l'agent 4). Le module n'éclaire pas la cabine : lumière de cabine et couleurs éclaircies dans `vehicle.js`.
4. Trafic, piétons, animaux, monstres : modèles en code (la v17), pas `common/people`/`common/fx` (demande 9-6-doublons-communs ouverte). Pas de GLB.
5. `common/world/` non adopté. Ciel : celui de la v17 (à remplacer avec le monde commun). `ctx.perf.tier` non utilisé pour régler les densités.


## Chargement (requêtes)
- Les modules de Goofy sont **regroupés par dossier** (un fichier par groupe, ≤ 600 lignes, en-tête « Groupe de modules (…) » qui liste les anciens fichiers) : ex. `player/player-1.js` = état + voiture. Édite ces fichiers directement ; chaque section est séparée par `// ======== ancien/chemin.js ========`. L'ordre d'exécution est celui de `engine/modules.js`.
- `index.html` contient une liste `<link rel="modulepreload">` de tous les modules chargés (99, dont ceux de `common/`). Quand tu ajoutes ou renommes un module : `python3 games/goofy/make-preload.py .` depuis la racine du dépôt.
- Mesure : 112 requêtes jusqu'à « Jouer » (100 modules JS), toutes lancées en parallèle grâce à `modulepreload`.
