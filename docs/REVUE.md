# Revue de cohérence — 7 décembre 2026 (lot 4)
Relecteur : Agent 5 (ancienne mission 9). Version examinée : `main`, commit `05e816e` (fusion de la PR #27, qui contient le lot 4 et les consignes de la vague B). Revue précédente : commit `4012f4c`. Les numéros de ligne valent pour `05e816e` ; pour `docs/`, ils désignent la version d'avant les corrections de cette revue.

## Les règles, jeu par jeu
| Règle | Libre | Goofy | Arcade |
|---|---|---|---|
| Aucun son | oui | oui (`games/goofy/audio/41-audio.js` ne fait rien) | oui |
| Aucun CDN ni fichier distant | oui | oui | oui |
| Aucune triche (permise dans Goofy) | oui | sans objet (page cachée : `games/goofy/game.js:17`) | oui |
| Z Q S D + flèches | oui (`game.js:86`, à pied aussi) | **oui** (`player/30-state.js:80-85`, à pied `foot/67-foot.js:177, 181`) mais non déclarées dans `bindings` (C15) | oui (`game.js:36`) |
| Licence MIT (dépôt) | oui (`LICENSE`, `README.md:23`) | oui | oui |
| Une sauvegarde par jeu via `ctx.save` | oui (7 clés, une seule sauvegarde) | oui (`progress`, `gabriel`, `cheats` ; plus aucun accès direct à `localStorage`) | oui (clé `p`, écrite à chaque gain) |
| Licences à jour | oui | oui | oui |
| Jouable hors connexion | oui (par `precache.json`) | oui (idem) | oui (idem) |

Les deux nouveaux modules (`common/creatures/`, `common/stunts/`) respectent aussi les règles : ni son, ni réseau, ni `localStorage`, ni `requestAnimationFrame`, ni second renderer ; leurs `demo/` ne sont pas précachées ; `common/stunts/stunts.css` l'est.

## Comment c'est vérifié
- Dépôt cloné à jour (`05e816e`, 4 commits depuis `4012f4c`, 162 fichiers). Relus : `docs/CONSIGNES-VAGUE-B.md`, `docs/STATUS.md`, `docs/DIRECTION.md`, `docs/CONTRACT-CHANGELOG.md`, `common/creatures/AGENT.md`, `common/stunts/AGENT.md`, `common/world/AGENT.md`, `common/ui/AGENT.md` ; différences de `CONTRACT.md`, `common/ui`, `common/world`, `games/libre` et `menu`.
- `node tools/check-imports.mjs` : **OK**, plus aucune erreur (il en avait trois). `node tools/check-licenses.mjs` : **OK (374 fichiers)**. `API_VERSION` : 1.2.0.
- `grep` sur le son, les adresses distantes, le stockage, les touches, les polices, la triche, `requestAnimationFrame`, `WebGLRenderer`, `ctx.origin`. Aucun fichier de plus de 600 lignes dans `common/`, `games/`, `menu/` ; `tools/smoke.py` en a 611 (R1).
- `python3 chef/build_root.py` sur une copie : `precache.json` ressort **identique** (626 fichiers). Il contient `common/creatures/`, `common/stunts/` (css compris) et aucune démo.
- Exports de `common/world/index.js` comparés à `CONTRACT.md` § 10 ter : aucun manque.
- **Navigateur** : pas de lancement de mon côté (Chromium absent). Le testeur (Agent 4) a fait sa dernière passe sur `2f12862` ; **aucune passe n'existe sur `05e816e`** : la progression de Goofy, Arcade v3, l'écran-titre commun, le train de Libre et les deux nouveaux modules n'ont été vus que par leurs auteurs. La vague B (`CONSIGNES-VAGUE-B.md`) n'est pas encore livrée : les créatures et les cascades ne sont branchées dans aucun jeu.

## Monde commun (`common/world/`) : l'API est-elle documentée ?
**Oui.** `CONTRACT.md` § 10 ter couvre tous les exports ; `common/world/AGENT.md:32-33` les répartit maintenant entre « pour les jeux » et « internes » ; le `manifest.js` existe (`common/world/manifest.js:3`, utilisé par `models/index.js:7, 17`). Reste dans `AGENT.md:3` la mention « Propriétaire : agent 5 », qui désigne maintenant le relecteur (N3), et l'origine flottante (C12) : Goofy a la sienne (`games/goofy/player/vehicle.js:203` émet `world:rebase`), le monde commun n'en a pas, et Goofy ne l'utilise pas encore.

## Les trois documents sont-ils d'accord ? (`CONTRACT.md`, `ARCHITECTURE.md`, `DIRECTION.md`)
| Point | Constat | Suite |
|---|---|---|
| Créatures et cascades | les deux modules sont dans le dépôt ; `ARCHITECTURE.md:23` les disait « prévus, pas encore dans le dépôt » et `CONTRACT.md` n'en parlait pas | **corrigé** (`ARCHITECTURE.md` arborescence, `CONTRACT.md` § 10 quinquies : le chef avait demandé à l'Agent 9 de documenter les événements dans le § 10, à ne pas faire en double) |
| Version du contrat | `API_VERSION` et `CONTRACT-CHANGELOG.md:14` s'arrêtent à la 1.2.0, sans `common/creatures`, `common/stunts`, `createTitleScreen` | décision du chef : [`9-chef-docs-perimes-7dec`](requests/9-chef-docs-perimes-7dec.md) |
| Écran-titre commun, icônes | exportés par `common/ui/index.js:12-17`, absents du contrat | **corrigé** (`CONTRACT.md` § 10 quater) |
| Reprise de la v17 | `DIRECTION.md:23` : Goofy repart de zéro ; le code est conforme (plus aucune lecture de la v17) | **cohérent** ; note du contrat mise à jour |
| Monde de départ | `DIRECTION.md:22` annonce encore le portage des biomes de Goofy comme « prochaine étape » et parle de « l'agent 5 » ; c'est fait, et Agent 5 est le relecteur | [`9-chef-docs-perimes-7dec`](requests/9-chef-docs-perimes-7dec.md) |
| État du projet | `STATUS.md:1` daté du 5 décembre ; `:19` dit Goofy « à corriger : Z Q S D » (fait) ; `:20` « Arcade v2 … reste : vérifier la progression » (v3 livrée, corrigé) ; `:23` « 41 points ouverts » (voir bilan) | [`9-chef-docs-perimes-7dec`](requests/9-chef-docs-perimes-7dec.md) |
| Origine flottante | `ARCHITECTURE.md:42` et `CONTRACT.md:153` l'exigent ; ni le monde commun ni Arcade ne l'appliquent | dit dans les deux documents ; code : C12, C13 |
| Chargement en 10 s | `DIRECTION.md:24`, `ARCHITECTURE.md:44`, `PERFORMANCE.md:10` d'accord ; le monde s'arrête à 8 s (`prebuild`) | **cohérent** |
| Touche d'interaction | `CONTRACT.md:47` : F dans Libre et Goofy, E dans Arcade ; le code le fait | cohérent |
| Thème de Goofy | `DESIGN.md:31`, `common/ui/tokens.css` : Libre vert, Goofy violet, Arcade jaune | cohérent |

## Corrigé depuis la revue précédente (12 points)
- **B2 · Z Q S D dans Goofy** : `games/goofy/player/30-state.js:80-85` (Z/↑, S/↓, Q/←, D/→ ; A croisière, Tab nitro, Espace drift, E vol, R turbo, X conduite normale), à pied `games/goofy/foot/67-foot.js:177, 181`. Reste C15.
- **B3 · progression d'Arcade** : `games/arcade/economy/index.js:11` (`earn` écrit), `games/arcade/missions/index.js:18`, `games/arcade/game.js:46, 189`.
- **M2 et N1 · reprise de la v17 dans Goofy** : `games/goofy/save/` ne contient plus que `cheats.js`, aucune référence à `route-infinie-v17` ; « Effacer la partie » vide donc bien Goofy.
- **M7** : le `<kbd>` illisible et `#playhint` n'existent plus ; l'écran d'accueil de Goofy a été refait (non revu à l'écran). Détail : le script d'erreur de `games/goofy/index.html:11` cherche encore `#playhint` et n'affichera plus le message d'une erreur de démarrage (il écrit seulement « Erreur » sur le bouton).
- **C1** : `games/arcade/game.js:157` (`ctx.quitToMenu()`). **C3** : `games/arcade/game.js:37` (`handbrake`, plus de `hand`, `slot2`).
- **C5 et C6** : plus de `requestAnimationFrame` ni de screamer dans `games/goofy/fx/goofy-stuff.js` (seul un commentaire le dit).
- **C7** : `games/goofy/game.js:17` appelle `addHiddenEntry`. **C8** : `games/goofy/cheats.html:10` redirige vers `index.html?triche`, plus d'import interne.
- **N2** : `common/world/manifest.js` existe, `models/catalog.js` ne parle plus de Libre.
- Aussi : `START_MONEY` est lu (`games/goofy/config.js:9`) ; Goofy utilise `common/vehicles` (`player/vehicle.js:1`, `ui/81-menu.js:4`, `economy/progress.js:6`) et `common/fx` ; la v17 n'est plus dans Goofy ; M8 et D1 : voir plus bas.

## Cassé — gênant

### M8 · Arcade : le sous-titre « ROAD WORLD » est dédoublé
- **Où** : `games/arcade/screens/arcade.css:4, 5`
- **Constat** : le `<small>` rouge hérite du gros contour noir du logo. CSS inchangé par la v3 ; non revu à l'écran.
- **Demande** : [`9-7-titre-illisible`](requests/9-7-titre-illisible.md) → mission 7 (Arcade, Agent 3)

## Design différent d'un jeu à l'autre

### D1 · Goofy : une police hors projet sur un canvas
- **Où** : `games/goofy/world/23-structures.js:60, 77`
- **Constat** : « RI Num », Impact, Arial Narrow pour les panneaux dessinés sur canvas ; les autres canvas ont été corrigés.
- **Demande** : [`9-6-polices-canvas`](requests/9-6-polices-canvas.md) → mission 6 (Goofy, Agent 2)

### D2 · Libre : garage hors du design commun
- **Où** : `games/libre/hud/index.js:62, 63, 69`
- **Constat** : styles écrits en ligne, émoji 🔒 illisible. À régler avant d'y mettre la boutique d'améliorations (`CONSIGNES-VAGUE-B.md`) ; `ui.garage` existe (`CONTRACT.md:68`).
- **Demande** : [`9-5-garage-style`](requests/9-5-garage-style.md) → mission 5 (Libre, Agent 1)

## Incohérent avec le contrat ou les demandes

### C2 · Arcade : second WebGLRenderer dans le garage
- **Où** : `games/arcade/garage/stage.js:29`
- **Constat** : contraire à `ARCHITECTURE.md:45` (un seul renderer). La boucle propre (`requestAnimationFrame`) est partie.
- **Demande** : [`9-7-second-renderer`](requests/9-7-second-renderer.md) → mission 7 (Arcade)

### C10 · Goofy : paliers de performance et manifest.js
- **Où** : `games/goofy/manifest.js:2` · `games/goofy/` (aucune lecture de `ctx.perf`)
- **Constat** : `manifest.js` est une liste de scripts (le nom est réservé aux ressources) ; Goofy ne lit jamais `ctx.perf.tier`. Le testeur mesurait 409 appels de rendu (budget 350 : `8-6-goofy-poids-rendu`), avant ce lot.
- **Demande** : [`9-6-noyau-ignore`](requests/9-6-noyau-ignore.md) → mission 6 (Goofy)

### C12 · Monde commun : pas d'origine flottante
- **Où** : `common/world/index.js` (aucun appel à `ctx.origin` ni `world:rebase` dans `common/world/`) · `docs/ARCHITECTURE.md:42`
- **Constat** : loin du départ, la précision des positions se dégrade. Goofy a la sienne (`games/goofy/player/vehicle.js:203`) et `common/stunts` suit `world:rebase` (`tracker.js:238`) : tout est prêt côté jeux, il manque le monde.
- **Demande** : [`9-5-origine-flottante`](requests/9-5-origine-flottante.md) → mission 5 (Monde commun)

### C13 · Arcade : coordonnées absolues, sans origine flottante
- **Où** : `games/arcade/world/index.js:2`
- **Constat** : choix documenté (« le noyau ne reçoit jamais update() »), contraire à la règle commune.
- **Demande** : [`9-7-origine-flottante`](requests/9-7-origine-flottante.md) → mission 7 (Arcade)

### C14 · Libre : la pause n'est que sur Échap
- **Où** : `games/libre/game.js:88`
- **Constat** : les autres jeux proposent Échap et P ; ici P ouvre le mode photo.
- **Demande** : [`9-5-pause-p`](requests/9-5-pause-p.md) → mission 5 (Libre)

### C15 · Goofy : les touches de conduite ne sont pas déclarées dans `bindings`
- **Où** : `games/goofy/game.js:13` · `games/goofy/player/30-state.js:80-85`
- **Constat** : `bindings` ne déclare que la pause ; les touches sont lues au clavier brut (le commentaire le nomme une « dette »). Conséquence : l'écran Commandes commun n'affiche rien de la conduite, les touches ne sont pas réassignables et la manette n'existe pas, contrairement à `CONTRACT.md:46`. Zéro régression de jeu.
- **Demande** : [`9-6-touches-zqsd`](requests/9-6-touches-zqsd.md) (réécrite) → mission 6 (Goofy)

### N3 · Monde commun : en-tête de `AGENT.md`
- **Où** : `common/world/AGENT.md:3`
- **Constat** : « Propriétaire : agent 5 » ; c'est l'Agent 1 (mission 5). La demande `docs/requests/5-monde-commun.md` n'a toujours pas de réponse du chef.
- **Demande** : [`9-5-monde-doc`](requests/9-5-monde-doc.md) → mission 5 (Monde commun)

## En double

### DB1 · Goofy : personnages et monde en double de common/
- **Où** : `games/goofy/people/43-people.js` · le monde propre de Goofy (`games/goofy/world/`)
- **Constat** : Goofy importe maintenant `common/vehicles` et `common/fx` mais ni `common/people` ni `common/world` ; les créatures et les cascades sont pour la vague B.
- **Demande** : [`9-6-doublons-communs`](requests/9-6-doublons-communs.md) → mission 6 (Goofy)

### DB2 · Arcade : deux doublons et un fichier mort
- **Où** : `games/arcade/gfx/models.js:178` (`buildModel` n'est appelé nulle part ; `precache.json:514`) · `games/arcade/gfx/people.js` et `games/arcade/people/ped.js`
- **Demande** : [`9-7-doublons-communs`](requests/9-7-doublons-communs.md) → mission 7 (Arcade)

### DB3 · Libre : anciens feux toujours présents
- **Où** : `games/libre/drive/lights.js` · `precache.json:593`
- **Constat** : plus aucun fichier ne l'importe.
- **Demande** : [`9-5-fichiers-morts`](requests/9-5-fichiers-morts.md) → mission 5 (Libre)

## Documentation et rangement

### T3 · common/vehicles : manifeste et doc périmés
- **Où** : `common/vehicles/manifest.js:2` · `common/vehicles/AGENT.md:87`
- **Constat** : ils disent les GLB absents (« n'étaient pas dans `inputs/` ») ; ils sont dans `assets/models/vehicles*/`. Aucun jeu ne les charge : le module construit ses 28 véhicules en code.
- **Demande** : [`9-4-manifeste-modeles`](requests/9-4-manifeste-modeles.md) → mission 4 (Véhicules, Agent 8)

### T10 · Documents du chef : état du projet et version du contrat
- **Où** : `docs/STATUS.md:1, 19, 20, 23` · `docs/DIRECTION.md:22` · `docs/BACKLOG.md:3` · `docs/CONTRACT-CHANGELOG.md:14` · `common/core/api-version.js:4`
- **Constat** : voir le tableau des trois documents. En plus : décider si `common/creatures`, `common/stunts` et `createTitleScreen` font passer le contrat en 1.3.0 (ajouts rétro-compatibles), et le dire dans le journal.
- **Demande** : [`9-chef-docs-perimes-7dec`](requests/9-chef-docs-perimes-7dec.md) → chef

### R1 · Remarque : `tools/smoke.py` fait 611 lignes
- **Où** : `tools/smoke.py` (règle de `AGENTS.md` : environ 600 lignes)
- **Constat** : à peine au-dessus ; à découper au prochain ajout. Pas de demande.

## Bilan
**16 points ouverts** (0 bloquant, 1 gênant, 2 de design, 7 d'incohérence, 3 doublons, 2 de documentation, 1 remarque) ; **12 clos** depuis la revue précédente ; 1 nouveau (C15). Les deux bloquants de la revue précédente (Z Q S D dans Goofy, progression d'Arcade) sont réglés.
Avant la vague B : C12 (l'origine flottante du monde commun, que Goofy, les créatures et les cascades vont tous utiliser), D2 (le garage de Libre, avant la boutique d'améliorations) et une passe navigateur du testeur sur `05e816e`. Revue à refaire après la livraison de la vague B (`CONSIGNES-VAGUE-B.md`, ligne « Agent 5 »).
