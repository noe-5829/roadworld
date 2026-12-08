# Arcade (mission 7, « Agent 3 » dans les issues) — état : livré (v4 = v3.1 + issue #30 ; copie la plus proche possible de Smashy Road: Wanted 2 PC, sans rien reprendre du jeu d'origine)

Jeu de destruction et de poursuites, vue isométrique, police à 6 niveaux, inspiré de *Smashy Road: Wanted 2* pour la DA, le HUD et le gameplay.
**Aucun son. Aucune triche intégrée** (aucun code secret, aucune touche de debug, rien d'exposé sur `window`). **Hors connexion** : aucune ressource externe (modèles = `assets/models/`, déjà dans le dépôt). Détail du fait / pas fait : `LIVRAISON.md`. La mission d'origine est reprise en bas.

## Jouer
**Z Q S D** ou **flèches** (au volant **comme à pied** : Z/↑ avancer, S/↓ frein puis marche arrière / reculer, Q/← et D/→ tourner : à pied le personnage avance dans le sens où il regarde) · **Espace** frein à main (dérapage ; à pied : saut) · **Maj** ou **1** nitro (à pied : courir) · **E** sortir / monter (vole n'importe quel véhicule proche) · **F** ou **Entrée** tirer — **seuls le Char (obus, appui) et le Camion Lance-Flammes (jet de feu, maintenu) sont armés** ; les autres véhicules affichent une explication · **R** (ou **2**) kit de réparation · **M** carte (cliquer pour poser une destination ; bouton Missions) · **C** zoom caméra · **Échap/P** pause. Le gros bouton rouge fait comme E (ou F si le véhicule est armé). Commandes réassignables dans Réglages. Les feux arrière (module véhicules) s'allument au freinage et en marche arrière.

## Nouveautés de la v4 (issue #30)
- **Cascades** : `common/stunts` (préréglage `arcade`) — un tracker par véhicule piloté (`onfoot/player.js: bindStunts`), aide en l'air, affichage des tricks et argent des sauts/tricks/route (`tracker.on('money')` → `S.econ.earn`). Mon ancien calcul de gain de saut est retiré ; `cars/track.js` ne sert plus qu'aux missions.
- **Rampes sur les routes** (`world/gen.js: roadRamp`), plus dans des cours de maisons inaccessibles ; 3,4 m de haut, assez pour qu'un saut à vitesse normale soit payé.
- **Accueil** : écran-titre commun (`createTitleScreen`, accent jaune du thème `arcade`), menu en grille de 2 colonnes ; tient dans 800 × 450 (véhicules et phrase masqués quand la fenêtre est basse).
- **Défi Cible** (`eggs/target.js`) : détruire une voiture rouge marquée qui fuit sur les routes ; mission « Chasseur de primes » (31 types × 3 = 93 missions).

## Nouveautés de la v3.1
- **Défi Sauvetage** (`eggs/rescue.js`) : une personne attend au bord de la route (colonne verte) ; on s'arrête près d'elle, puis on l'emmène à l'hôpital (colonne rouge) avant la fin du chrono ; mission « Ange gardien » (30e type). Un défi sur trois ; primes réduites (450 + 8 $/s restante ; balise 400 + 10 $/s).

## Nouveautés de la v3
- **Carte** (`screens/map.js`) : monde fixe nord en haut, ± 4,6 km, biomes + routes + « ? » pour chaque easter egg non trouvé (✓ une fois trouvé) ; clic = destination (colonne bleue + étiquette « DESTINATION n m », `screens/dest.js`) ; M ouvre/ferme, pause pendant l'affichage.
- **Biomes en douceur** : sol en 8 × 8 carrés dont la couleur est mélangée avec les cellules voisines, plage près de la mer, lisière de décor du biome voisin (`world/gen.js`, `world/blocks.js: fringe`).
- **Garage** : argent affiché, vignettes 2:1 cadrées (véhicules non possédés assombris), contexte GPU supplémentaire seulement pendant les écrans qui en ont besoin (`garage/stage.js: ensure/release`, plus aucune boucle `requestAnimationFrame` : `garage.tick(dt)` est appelé par `game.js`).
- **Spectateur** (bouton du titre) : ta voiture normale sans aucun dégât (`v.invulnerable`), pour tester ; la progression continue.
- **Argent moins facile** : prime de destruction selon la VICTIME (civil ≈ 30-60 $, police 110-1500 $), réduite si le véhicule du joueur est lourd (bus, camion, char) et si l'on enchaîne (série sur 25 s) ; missions à moitié prix ; les tremplins rapportent un peu (8 + 1,3 $/m + 6 $/m de hauteur, plafonné à 160 $).
- **Solidité** : PV du joueur ×2,4, trafic ×1,6, police ×1,7 (`DURABILITY` dans `onfoot/player.js`).
- **Sauvegarde immédiate** : à chaque gain d'argent et à chaque avancée de mission (le noyau groupe les écritures), pas seulement à la fin de partie.
- **Longs véhicules** : jusqu'à 5 cercles de contact le long de la carrosserie (`cars/collide.js: spine`) : plus de bus ou de camion qui se traversent.
- Graphismes : feux tricolores et panneaux aux carrefours, fleurs, herbes, souches et champignons, lumière de milieu d'après-midi, léger vignettage.

## Ce qui vient des modules communs
| Module | Utilisé pour |
|---|---|
| `common/vehicles` | **tous** les véhicules : `createVehicle({ style: 'voxel', physics: 'arcade' })` — conduite, dérapage, nitro, dégâts nets, flammes de capot, feux arrière, hélicoptère, char (tourelle `aim`), `ram()` entre véhicules, `createTrafficPicker` pour le trafic. Catalogue du garage = `listVehicles()` (22 jouables, 3 réservés aux easter eggs : `monster glacier kart`). Police : `police_patrol`, `police_interceptor`, `police_swat`, `blinde`, `camion_militaire`, `char`, `heli_police`. |
| `common/people` | `createCrowd` (les passants, instanciés), `createPerson` (agents et soldats : courir, tirer, mourir). Le **personnage du joueur** et les **animaux** restent à Arcade (12 personnages à chapeaux et avantages, vaches, moutons). |
| `common/fx` | explosions, étincelles, débris, fumée en cubes via un adaptateur de 20 lignes (`gfx/fx.js`). |
| GLB (`assets/models/`) | routes (tuiles 1 × 1), maisons, lampadaires, plots, bennes, arbres, cactus, rochers, clôtures : voir « Ville ». |

## Architecture (`games/arcade/`)
| Dossier | Rôle |
|---|---|
| `game.js` | `defineGame` ; cycle titre → chargement → partie → fin ; caméra isométrique ; HUD ; mini-carte ; boucle (IA → `v.step` → collisions) |
| `hub.js` | état partagé `S` + règles : dégâts, explosions en chaîne (`S.blast`), décor brisé (`S.smashProp`), piétons (`S.killPed`), chaleur, récompenses à la destruction (`vehicle:destroyed`) |
| `world/` | `layout.js` biomes + routes (pur) · `assets.js` charge et fusionne les GLB · `pool.js` **un InstancedMesh par modèle pour toute la scène** · `gen.js` cellule → instances + obstacles · `blocks.js` maisons / parcs / fermes / désert / neige · `port.js` · `props.js` décor brisable · `iface.js` le monde vu par le module véhicules (`groundAt`, `blocked`, `surface`) · `index.js` streamer + requêtes de collision |
| `cars/` | `vehicle.js` enveloppe du véhicule du module (+ camp, rôle, IA, commandes) · `collide.js` véhicule↔véhicule et ↔ piétons · `track.js` sauts et dérapages (missions) |
| `traffic/` `police/` `wanted/` `onfoot/` | trafic civil + passants + animaux · police (6 niveaux, barrages, herses, hélicos, chars) · chaleur 0-6 · joueur au volant / à pied |
| `missions/` `eggs/` `economy/` `data/` | 31 types × 3 paliers (93 missions) · 24 cachettes + 14 exploits + ramassables et défis en lieu (balise, livraison, **sauvetage** `eggs/rescue.js`, **cible** `eggs/target.js`) · argent et sauvegarde · catalogues |
| `garage/` `screens/` `gfx/` `people/` | garage (`ui.garage`), fiches personnages, scène 3D à part · titre, missions, easter eggs, fin de partie · constructeur de blocs, adaptateur fx · personnage du joueur et animaux |

## Ville (modèles GLB)
- Échelle : **une tuile de route = 64 / 6 ≈ 10,67 m** ; une cellule = 6 × 6 tuiles ; les routes sont sur les lignes `x = i·64`, `z = j·64` (nœud = tuile centrée sur l'intersection, 5 tuiles droites par tronçon). L'asphalte fait 0,6 tuile (≈ 6,4 m) : voie de ±1,6 m.
- Tuiles : `road-straight / bend / crossroad / intersection / end` (et leurs variantes `-barrier` sur les lignes d'autoroute, une sur 8). `gen.js: tileFor` choisit tuile et rotation d'après les 4 bras ; orientations de base mesurées : droite = E-O, virage = O+S, T = O+E+S, bout = E.
- Maisons Kenney (`building-type-a…u`, façade vers +Z) posées en couronne autour du bloc, tournées vers la rue (`blocks.js: ring`). Nature : échelle ×3,2. Les couleurs des matériaux « nature » sont remplacées par la palette du projet (`PAL` dans `assets.js`).
- **Un modèle = un InstancedMesh partagé** (`world/pool.js`) : ≈ 140 appels de rendu quel que soit le nombre de cellules chargées ; capacité par modèle (si plein, l'objet est omis). Les cellules libèrent leurs emplacements au déchargement. Si les GLB ne se chargent pas : routes plates en aplats et pas de maisons, le jeu reste jouable.
- Reste en code (aplats) : sol, rampes, plateformes d'easter eggs, station-service, port (conteneurs, grues), piste, derrick, bonbonnes, pompes, caisses.

## Ajouter…
- **un véhicule jouable** : rien à faire (le catalogue suit `listVehicles()`) ; pour le réserver à un easter egg, l'ajouter à `SECRET` dans `data/vehicles.js` ; pour l'exclure du garage, à `EXCLUDE`.
- **un personnage** : `data/characters.js` (look, perk : `cashMul hpMul footSpeed jump heatDecay repairMul`).
- **une mission** : `T(...)` dans `missions/defs.js` — `on: { 'arcade:…': (e) => valeur }` (événements : `destroyed prop jump drift wanted chain steal ped egg beacon delivery mission`) ou `tick(S)`.
- **un easter egg** : `PLACES` (`P(id, nom, T, récompense, {w,d,col,gap}, deco, {unlockVeh|unlockChar})` : plate-forme + rampe d'accès) ou `EVENTS` + détection dans `eggs/index.js`.
- **un modèle de ville** : l'ajouter à `IDS` dans `world/assets.js`, puis l'utiliser dans `blocks.js` (`G.solidModel(clé, x, z, yaw, échelle)`) ou comme décor (`PROPS` dans `props.js`, champ `models`).
- **un niveau de police** : `PLAN` (`police/index.js`) et `LEVELS` (`wanted/index.js`).

## Conso mesurée
≈ 130-145 appels de rendu, 150-200 k triangles en ville (plafond 350 appels) ; trafic, passants et police plafonnés par `ctx.perf.tier` (`maxCars`, `maxPeople`, `particles`, `density` : en qualité basse on retire des décors mous, jamais la qualité des modèles). Pas de rebase d'origine : coordonnées absolues du monde.

## Pièges connus
- `v.state` du module est l'objet d'état physique ; les champs de jeu sont `v.role` (cop/civil/player), `v.team`, `v.def` (entrée du catalogue), `v.ai`, `v.ctrl`. `v.x / z / y / yaw / vx / vz / speed` sont des raccourcis vers `v.state`. Détruit = `v.destroyed`.
- Le module appelle `world.blocked/groundAt` sans dire quel véhicule : la boucle renseigne `S.wif.cur` avant chaque `v.step` (hauteur pour les plateformes, vitesse pour briser le décor).
- Les toits des maisons GLB ne sont **pas** atterrissables (`roof:false`) ; seules les plateformes en code (easter eggs, port) le sont.
- Les routes sont sur une grille de 64 m (`hasV/hasH`) ; une ligne sur 8 est « autoroute » (barrières, toujours présente).

---

## Mission d'origine — ARCADE (inspiré à l'extrême de Smashy Road: Wanted 2)

**Tu es l'agent 7 sur 7.** Tu possèdes : `games/arcade/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/DESIGN.md` (**ta bible : à appliquer « noir sur blanc »**), `docs/BACKLOG.md` (section Arcade), `docs/CONTRACT.md`, `docs/PERFORMANCE.md`, `docs/reference/smashy/` (captures : étude seulement).

## But
Un jeu d'arcade de destruction et de poursuites, **dans l'esprit de *Smashy Road: Wanted 2*** : Noé y a joué cinq ans et veut s'en inspirer **le plus possible** pour la **direction artistique, les menus, les polices, le HUD et surtout le gameplay**. **Reprends les idées, jamais les fichiers** : pas de ressources, de noms, de logo, de véhicules ou de personnages du jeu de référence (tout est **original**). Un monde libre où l'on fait ce qu'on veut : la police ne poursuit **que si l'on fait trop de dégâts** (Noé : « pas vraiment l'optique d'échapper à la police »).

## À reproduire dans l'esprit (règles « noir sur blanc »)
- **Vue de dessus isométrique** (`DESIGN.md` §4) ; monde et véhicules **en blocs**, couleurs plates, longues ombres plates, débris en **cubes**.
- **HUD** exactement dans la disposition de `DESIGN.md` §3 : mini-carte haut-gauche, score, 2 emplacements d'objets, **lampes bleu/rouge** du niveau de recherche en haut au centre, **chrono vert** haut-droite, **gros bouton carré rouge** bas-droite.
- **Niveaux de recherche 0–6** : chaque niveau fait venir des forces plus lourdes (patrouilles → intercepteurs → fourgons d'intervention → hélicoptères → blindés → armée). Les lampes montrent le niveau.
- **Garage / déblocage** : fiches plein écran à l'aplat de **rareté** (commun/rare/épique/légendaire), nom, rareté, **3 barres de stats**, modèle qui tourne (`ui.card`, mission 2), et **repeinture** avec la palette 13 × 8 + améliorations (`ui.garage`, capture 07). Véhicules (≥ 14) **et personnages** (≥ 10) à débloquer.
- **Argent** : billets qui sortent des véhicules détruits et s'envolent vers le compteur (`ui.banknote`).

## Livrables
1. `games/arcade/index.html`, `game.js` (`defineGame`, `id: 'arcade'`), `manifest.js`, systèmes en dossiers (`world/`, `wanted/`, `police/`, `missions/`, `garage/`, `eggs/`, `onfoot/`, `economy/`…) avec `index.js` ; `AGENT.md`.
2. **Monde en blocs** généré en continu (via `createStreamer`) : villes en grille, banlieues, autoroutes, désert, neige, port, campagne ; bâtiments empilés avec toits, stations-service, pistes, ponts ; trafic et piétons (budget selon `ctx.perf.tier`).
3. **Conduite arcade** (`createVehicle`, preset `'arcade'`, style `'voxel'`) : dérapage facile, nitro, **sauts** (rampes, toits, tremplins) avec bonus de saut ; destruction en chaîne ; **la voiture du joueur peut être détruite** (écran de fin) ; réparation/vie.
4. **Police** : IA de poursuite (suivre, encadrer, percuter, barrages, herses, hélicoptère qui mitraille, blindés…), **niveaux 1 à 6**, montée par la « chaleur » (animaux/voitures/passants/policiers touchés…), décroissance si le joueur se fait oublier ; véhicules de police **qui font mal** ; agents qui **sortent des véhicules**, tirent, **montent dans d'autres véhicules** ; port de `66-police.js` comme référence.
5. **À pied** : descendre/remonter, **voler un véhicule**, marcher, courir, sauter ; les ennemis aussi (`67-foot.js` référence).
6. **Missions et quêtes secondaires** : ≥ **20 types** (détruire N véhicules, tenir X secondes au niveau N, atteindre un lieu, saut en longueur, livrer un véhicule, sauver quelqu'un…), tableau de missions (via `ui.modal`/menu), récompenses (argent, déblocages), progression sauvegardée.
7. **Easter eggs** : ≥ **30** cachés (rampes secrètes, véhicules rares, zones cachées, clins d'œil originaux), compteur et récompenses.
8. **Économie** : argent gagné en détruisant/missions, dépensé au garage (véhicules/personnages, améliorations) ; **sauvegarde** (`ctx.save`) de tout.
9. **Écrans** : titre, garage, missions, pause (`ui.pause`), **fin de partie** (`ui.gameOver` avec lignes de résultats), réglages.
10. Original partout : noms de véhicules, personnages, missions, lieux. `AGENT.md` à jour (architecture, comment ajouter un véhicule/une mission/un easter egg), conso attendue, `LIVRAISON.md`.

## Dépend de
`core`, `ui` (HUD `arcade`, `ui.card`, `ui.banknote`), `sky` (style `'flat'`), `render`, `vehicles` (style `'voxel'`), `people`, `fx` — **stubs v0** présents ; code contre le contrat et garde ton jeu fonctionnel avec les stubs *et* les versions finales. Demande ce qui te manque (`docs/requests/`).

## Entrées fournies (`inputs/`)
`repo/docs/reference/smashy/` (captures, **étude seulement**, ne jamais copier dans le dépôt), `legacy-v17/` : `66-police.js`, `67-foot.js`, `64-survival.js`, `68-cannon.js`, `65-city.js`, `61-entities.js`, `62-shop.js`, `60-economy.js` (références de mécaniques).

## Pièges
- Performance : le monde en blocs se prête à l'**instanciation** et à la fusion : budget ≤ 350 appels de rendu ; entités hors vue dormantes (`createRelevance`).
- **Légalité** : on copie la DA et les mécaniques, jamais les actifs. Vérifie que rien ne reproduit un véhicule ou un personnage du jeu de référence.
- Aucune écriture hors de `games/arcade/`.

## Fini quand
`games/arcade/index.html` démarre sur un écran-titre dans le style, on joue : conduire, détruire, monter en niveau de recherche, être poursuivi, sauter, gagner de l'argent, débloquer au garage, accomplir des missions, trouver des easter eggs, mourir/recommencer ; sauvegarde ; HUD fidèle à `DESIGN.md`.
