
## Message du chef (lot 21)
Neige fusionnée. Goofy utilise maintenant `common/world/` : ajoute le biome **Toundra** dans `biomeAt`, prévois piétons/trafic de ville via `common/people`, et l'éclairage par pixel du terrain (`docs/requests/5-1-eclairage-par-pixel.md`).

## Message du chef (11 déc. soir)
Goofy est revenu à la v17 sur `main` (la version sur `common/world` est dans la branche `goofy-common-world`). Aide l'agent 2 : vérifie dans `common/world` le chargement/déchargement des routes et `terrainAt`/`groundAt` (routes qui disparaissent, sol traversable côté Goofy).

## Message du chef (12 déc.)
Vérification reçue, merci. Le sol traversable venait de la v17 vs migration, plus d'objet pour l'instant. Avance sur Libre (villages, biomes, `common/world`).

## Message du chef (13 déc. soir) — textures de sol de Goofy (demande de Noé)
Dans le Goofy de `main` (v17, `games/goofy/world/world-1.js` : `terrainMat`, `terrainColor` dans `world-2.js`), le sol est une couleur par sommet avec un bruit de détail. Noé veut des **textures de sol améliorées** (herbe, neige, sable, terre, roche, route) sans alourdir : détail par texture ou bruit procédural plus riche en shader, pas de géométrie en plus. Capture avant/après par biome, smoke 0 erreur. Reprends les bonnes idées du sol de `common/world`.

## Retour de test de Noé sur Libre (13 déc. soir) — À FAIRE
Version sauvegardée dans la branche `libre-beta-v1`. Les biomes et leur mélange plaisent, les villages aussi. **Deux gros reproches** : (1) **les routes** (« il faut faire quelque chose pour les routes ») : à reprendre en priorité (largeur, raccords, virages, marquages, apparition/disparition, pop-in ×3 vitesse) ; (2) **mes assets ne sont pas utilisés** : `assets/bibliotheque/` (arbres-stylises, nature-ultimate, village-medieval, ferme-batiments, train, transports…) doit remplacer les décors codés à la main : arbres, rochers, maisons, fermes, panneaux, véhicules de décor. Commence par les arbres et les villages, avec captures avant/après et le coût en triangles (le monde va maintenant 3× plus vite : charger loin devant la voiture).

## ASSETS — consigne de Noé du 14 déc. (priorité)
Lis `docs/ASSETS-ADOPTION.md`. Tu es le premier utilisateur de `nature-ultimate`, `nature-simple`, `arbres-stylises`, `village-medieval`, `ferme-batiments` : **remplace les arbres, rochers, plantes et maisons codés ou Kenney de Libre par ceux de la bibliothèque**, en `InstancedMesh`. Livraisons par biome (forêt → taïga → désert → marais → plaine/villages), avec capture avant/après, triangles, appels de rendu et la ligne « assets utilisés : N ».

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 1 »). Utilise les assets de la bibliothèque.

## GRANDE MISSION du chef, 15 déc. (Noé : « il fait un truc et puis il s'arrête alors qu'il lui reste des tokens »)
Ne livre pas un petit zip puis stop : **enchaîne toute cette liste**, livre en 3 zips (A, B, C), vérifie chaque lot avec le smoke et de vraies captures.
**A. Routes (le défaut n°1 de Noé)** : largeur réaliste, raccords de carrefours et arrondis, courbes lisses, marquages continus, écart route proche/lointaine, ponts et tunnels propres, aucun trou ni z-fighting (clignotement). Valable pour Libre ET Chaos Road (code dans `common/world`).
**B. Assets (maximum)** : panneaux de signalisation, véhicules de décor (`transports/`, avec l'agent 8), blé/maïs/fleurs/nénuphars, bouleaux `BirchTree_*`, variantes d'automne, fumée de cheminée, villes et villages complets, lampadaires de nuit (lis `docs/requests/5-1-lampadaires-nuit.md`), **PNJ communs** avec `common/creatures` (agent 7). Version simplifiée au-delà de 80 m, instances partout où c'est possible.
**C. Poids et fluidité** : Libre est à ~221 k triangles (objectif ≤ 150 k) ; instancie, LOD, charge tardive. Textures de sol de Libre au niveau de celles de Chaos Road. Train : plus de bug (disparaît, traverse les routes) ; décris ce que tu corriges.
**D. Chaos Road** : ce qui est bon dans le monde de Libre doit aussi aller dans celui de Chaos Road (même code commun), quand c'est aussi propre que la v17.

## Décisions du chef, 16 déc. (réponse à ta livraison 60)
1. **Blé, maïs, nénuphars : oui, fais-les** (Noé veut les assets au maximum), en `InstancedMesh`, avec distance de dessin courte, et compense en allégeant ailleurs (fleurs et touffes lointaines, LOD des maisons au-delà de 80 m). Le poids de Libre doit baisser, pas monter.
2. **Interface de Libre : oui, prends `docs/requests/10-libre-design.md` et `11-libre-interface.md`**, car l'agent 5 ne livre plus. Ajoute ce que Noé a demandé : compteur de vitesse centré, compteur de temps utile ou retiré, aide « X pour descendre en vol » lisible, quitter le jeu facilement, sortie de voiture sans traverser le véhicule ni voiture qui part seule, POV à la bonne taille, menus gardés en caméra libre. Reclone `main` avant de livrer, garde `common/ui/hud.css` et `screens.css` tels quels (lignes du chef).
3. Ensuite : panneaux de signalisation, bouleaux d'automne, fumée de cheminée, PNJ communs (avec `common/creatures`), largeur des routes et marquages, et le bloc D (Chaos Road).
4. Les véhicules légers sont demandés à l'agent 8, qui ne répond pas : si rien n'arrive, **fais toi-même des versions légères** (LOD sur `vehicle:*`, joueur 18 k → ≤ 6 k à distance) dans `common/render` ou `games/libre`.
Livre en un gros zip, pas en cinq petits.

## Lot 69 (agent 1, reprise depuis main) : cônes de chantier
- Nouveau `common/world/roadworks.js` : files de 9 cônes (`TrafficCone.glb`, `transports/`, CC0) sur le bas-côté des autoroutes, ~1 zone sur 3 tronçons de 420 m, déterministes, hors chaussée/carrefours/villages. `InstancedMesh` (48 cônes max, rayon 110 m, ~140 triangles chacun), sans collision.
- Branché dans `common/world/index.js` (même schéma que `crops.js`) ; `lib_cone` dans `models/catalog.js` et `manifest.js`.
- Vérifié : capture en jeu à (1403, 60, yaw 3,14) : cônes orange visibles le long de la route ; `check-imports` OK, `check-licenses` OK (694), `smoke models` 366/366 sans défaut. `smoke offline` échoue à l'identique sur main pur (pas de CDN ici) : non lié.
- Constats : aucun code de pont/tunnel n'existe dans `common/world` (les routes suivent le relief) ; largeur `HWY_HALF` laissée telle quelle (partagée avec le trafic et Chaos Road, pas touchée sans accord du chef). Panneaux : toujours construits en code (`signs.js`) ; passage aux GLB `TrafficSign*` non fait.

## Lot 70 (agent 1) : poids, traces de pneus
- `games/libre/drive/skids.js` : l'index couvrait toujours les 2 600 segments, donc 10 400 triangles invisibles étaient dessinés à chaque image même sans dérapage. Ajout de `setDrawRange` (segments posés seulement, remis à 0 dans `clear()`).
- Mesuré (renderer.info, point de départ 1400,28, Libre, qualité low) : médiane 137 473 → 124 201 triangles par image ; p95 234 935 → 208 706. Objectif ≤ 150 k : médiane atteinte, pics (p95) pas encore.
- Panneaux : `TrafficSign1-3.glb` sont des panneaux vierges (pas de chiffres ni symboles). Les panneaux en code (vitesse, stop, village) restent, les remplacer serait une régression.
- Reste lourd après les cellules de terrain : véhicules (`vehicle:compact` 8,2 k, suv 4 k, pickup 3,9 k) ; piste : LOD des véhicules de trafic au-delà de ~60 m.
- Essai abandonné (lot 70) : masquer les voitures du trafic au-delà de 230 m. A/B en alternance (4 lancements) : aucun gain mesurable ; la mesure varie de 120 k à 155 k triangles (médiane) d'un lancement à l'autre sur le même code (trafic aléatoire). Pour comparer, il faudra figer le hasard du trafic (graine) ou moyenner ≥ 5 lancements. Les modèles de voiture (8 k triangles pour `compact`) relèvent du module véhicules (agent 4).

## Ponts / viaducs : étude (agent 1, lot 70) : à décider par le chef
- Les routes ne traversent jamais d'eau : `roadAllowed()` vaut toujours 1 et le profil de route est `smoothHeight` (≥ 1,4 m), le terrain est aplati autour de la chaussée (`terrain.js`, jupes de ±28 m).
- Scan des autoroutes (x,z ∈ ±4 km) : 31 tronçons de 40 à 340 m où la chaussée domine de > 5 m le relief naturel de chaque côté (jusqu'à 22 m, ex. x=-5600 z 680..1020 ; x=-1429 z -3180..-3010 ; x=-1400 z -2120..-1980). Aujourd'hui ce sont des remblais pleins.
- Un vrai viaduc (vide sous le tablier, piles) oblige à modifier `heightAt` (laisser le vallon sous le tablier), qui est la vérité physique commune de Libre, Goofy et du trafic : sans cela les voitures ne peuvent pas passer dessous et le décor du dessous flotte. Risque élevé, partagé avec d'autres agents : non fait. Option sûre si voulue : habiller ces 31 remblais de piles et d'un garde-corps purement visuels (le sol reste plein), à ajouter dans `common/world/` ; ce n'est pas un vrai pont.
- Tunnels : même contrainte (le relief devrait être percé).

### Suite : glissières sur remblais (lot 71)
- Nouveau `common/world/guardrails.js` : glissière grise (lisse + poteau) des deux côtés des autoroutes là où la chaussée domine de > 5 m le relief naturel (les 31 tronçons ci-dessus). InstancedMesh, rayon 120 m, 160 instances max (~1,5 k triangles), visuel seul. Branché dans `common/world/index.js`.
- Constat à la capture (x=-1400, z=-2020) : beaucoup de ces tronçons sont des digues au milieu d'un lac. Un vrai pont y serait pertinent, mais reste bloqué par `heightAt` (voir ci-dessus).
- Vérifié (lot 71) : la fumée de cheminée existe déjà (`common/world/cities/index.js`, statique, ~60 % des maisons) et les bouleaux ont déjà des teintes d'automne (`vegetation/goofy.js`, ligne `kind === 'birch'`). Rien à ajouter ; une fumée animée serait un chantier séparé.

## Lot 75 (agent 1) : consignes du 21 déc.
- **Tâche 1 faite** : largeur des autoroutes réglable. `common/world/roads.js` : `HWY_HALF_DEFAULT = 5.2` (défaut inchangé) ; pour essayer : `?routeW=3.7` dans l'adresse, plage 3,2 à 8. Tout le monde (terrain, marquages, maisons, panneaux, villageois, cônes, glissières) lit la même constante, donc tout suit. Capture avec 3,7 : chaussée plus étroite, marquages et carrefour corrects. Si Noé choisit : changer seulement `HWY_HALF_DEFAULT`.
- **Tâche 2** : panneaux en code gardés (vitesse, stop, village). Évalués dans la bibliothèque : `TrafficSign1-3` (bleus, vierges, 264 à 318 sommets) et `TrafficLight` (2 526 sommets, trop lourd pour l'objectif de poids) : non adoptés. Bouleaux d'automne, fumée de cheminée : déjà dans main.
- **Tâche 3** : étude faite (voir plus haut), en attente de l'accord du chef pour `heightAt`.
- **Tâche 4** : `games/libre/villagers.js` utilise déjà les PNJ communs ; rien de plus ici (agent 7).
- **Tâche 5, constat, non faite** : les maisons (`House_1` 5,8 k, `House_3` 4,7 k, `House_4` 3,0 k, `Barn` 2,9 k triangles) sont fondues dans la géométrie de chaque cellule proche (rayon 140 à 420 m, construite une seule fois à l'arrivée de la cellule, donc quand elle est encore loin). Un LOD à 80 m exige : (a) des versions décimées des 8 modèles (~600 à 1 000 triangles), (b) que la cellule soit reconstruite en détail à l'approche. Proposition : variante `*_lod` de chaque modèle + réutiliser le mécanisme `farStreamer` (cellules lointaines) avec ces versions simples, jusqu'à ~250 m ; au-delà, rien. À valider avant de s'y lancer (touche `cell.js` et le streamer).

## Lot 76 (agent 1) : tâche 5 mesurée, correction de ma proposition précédente
- **Les maisons ne sont pas le problème de poids.** A/B en alternance (maisons coupées par un interrupteur temporaire, retiré) à 3 endroits d'autoroute : écarts de ±2 % (bruit), pas de différence mesurable. Je retire donc ma proposition de LOD des maisons du lot 75.
- **Ce qui pèse** (point (1400, -1500), forêt, médiane ~205 k, rendu) : les cellules de forêt, 27 à 30 k triangles chacune (cell 11,-12 : 30 488 ; 10,-12 : 26 810 ; puis 14 710, 13 292, 12 580), loin devant véhicules (compact 8,2 k, sedan 6,3 k), renards, foule. Les arbres coûtent 0,8 à 2,7 k triangles pièce (saule 2,75 k, pin neige 2,4 k, arbre mort 2,4 k, jungle 2,1 k, bouleau 1,1 à 1,5 k, chêne 0,8 à 1,2 k).
- Constat : plaine/taïga à (1400, 1500) ~165 k ; forêt 205 k ; donc le plafond de 150 k se joue sur la **densité de végétation** en forêt, pas sur les bâtiments.
- Pistes (aucune appliquée, à valider car elles changent le rendu) : (a) `vegetation` de la qualité `standard` 0,7 → ~0,55 (`common/world/index.js`, `QUALITY`) ; (b) arbres de forêt lointains en versions décimées (même mécanisme que `farStreamer`) ; (c) ne pas poser les arbres les plus lourds (saule, arbre mort) en forêt dense. Mesure fiable : ≥ 5 lancements, ou figer la graine du trafic.

## Lot 77 (agent 1) : passages piétons dans les agglomérations (proposition 2, en partie)
- `common/world/cell.js`, boucle des routes : passage piéton (9 bandes de 0,5 m sur 3 m, tous les mètres) à 8 m du bord de chaque carrefour entre deux autoroutes, seulement si le carrefour est dans une agglomération (`settlementNear`). Il s'ajoute à la ligne d'arrêt existante (12 m). 4 bras × 9 bandes × 2 triangles, ~72 triangles par carrefour, aucune collision.
- Vérifié en jeu au carrefour de village (-1400, 0) : 4 passages visibles, ligne de stop derrière. `check-imports` OK, `check-licenses` OK, `smoke pages --only libre` 0 erreur.
- Pas fait de cette proposition : le feu tricolore (`TrafficLight`, 2,5 k triangles pièce, contraire à l'objectif de poids) ; à reprendre quand le poids sera réglé.

## Lot 78 (agent 1) : viaducs visuels, évalués et non faits
- Capture latérale d'une digue (x=-1400, z=-2050, depuis le lac) : le remblai se lit comme une berge de sable avec ses glissières (lot 71). Des piles ou arches plaquées devant un remblai plein auraient l'air fausses ; un vrai viaduc exige que le sol sous le tablier descende (`heightAt`, physique commune). Je classe donc la proposition 3 : **bloquée par la décision `heightAt`**, rien d'ajouté.
- La couleur du terrain (`groundColor`) ne connaît pas la route : on ne peut pas teinter le talus en béton sans lui passer le profil de route (changement du terrain commun, non fait).

## 22 déc. soir : réserve, tâche 2 « les villes qui chargent mal » (demande de Noé du 21 déc.)
Causes trouvées : (1) les cellules lointaines n'avaient aucun bâtiment : la ville (tours jusqu'à ~140 m) surgissait au rayon détaillé (140 m en palier low, 220 m medium, 420 m high, hors avance liée à la vitesse) ; (2) tant que les modèles GLB n'étaient pas là, une autre ville (`cities/code.js`) était dessinée puis remplacée.
Fait :
- `cities/goofy.js` + `cell.js` + `index.js` : en cellule lointaine, la même ville réduite aux volumes et à des bandes de fenêtres (une sur deux, deux fois plus hautes, allumées la nuit). Ni rues, ni lampadaires, ni parcs. Volumes rentrés de 25 cm (cachés dans le bâtiment détaillé quand la cellule lointaine est abaissée de 1,4 m).
- `cities/index.js`, `cities/code.js` : la ville Goofy (en code) est dessinée dès la première image ; les villages de secours en code restent tant que les modèles manquent.
Vérifié (ville x=4200 z=-7000, palier medium) : captures avant/après à z=-6300 et -6440, sans `.glb`, de nuit, au milieu de la ville ; géométrie proche identique sommet par sommet et colliders identiques sur 81 cellules (ancien code contre nouveau) ; silhouettes de la ville entière 10 712 triangles (714 max par cellule), aucun sommet hors d'un bâtiment détaillé ; appels de dessin 99 → ~106 ; `check-imports`, `check-licenses`, `smoke pages --only libre` 0 erreur.
Non traité : villages, maisons de bord de route et arbres apparaissent toujours au rayon détaillé.
Constaté en lisant (non testé) : `vehicle-world.js` relève le sol selon les tuiles `P = 60` d'une ancienne ville qui n'est plus appelée (`city()` dans `cities/index.js`), pas selon les rues et trottoirs de la ville Goofy (+0,1 / +0,24 m). À vérifier en roulant. `city()` de `cities/code.js` n'est plus appelée non plus.

## Correction du lot 76 (poids des maisons) : ma conclusion était fausse
- L'essai A/B « avec/sans maisons » a été fait à 3 points qui n'avaient **aucune maison** dans les 140 m dessinés (palier low). Il ne prouvait rien.
- Compte direct avec les vrais modèles : **villages : ~35 000 triangles de maisons par village (max 51 377, 12 villages)**, plus ~13 000 d'autres modèles. Maisons de bord de route : rares (219 sur 11 × 11 km ; en moyenne 0,9 à moins de 420 m, max 5), là ma conclusion tient.
- La tâche 5 (LOD au-delà de 80 m) reste donc utile **pour les villages**. Proposition : modèles décimés des 6 bâtiments (`lib_v_house1-4`, auberge, forge ; 3 000 à 7 800 triangles chacun) ou volumes en code comme pour les villes au loin.
- Les mesures de poids des lots précédents étaient en palier low. En medium, la vue près de la ville (taïga) donne 420 000 à 550 000 triangles : l'objectif de 150 000 doit préciser le palier visé.

## 23 déc. : liste du lot 81, tâche 1 « forêts plus légères » : faite
- `models/tree-lod.js` (nouveau) : version légère (50 à 60 triangles, buissons 20) de chaque arbre, calculée depuis le modèle (silhouette et couleurs gardées). Cactus, arbres morts, rochers, souches : inchangés.
- `cell.js`, `vegetation/goofy.js`, `builder.js` : un seul maillage par cellule, rangé en [végétation détaillée | reste | simplifiée] ; `index.js` choisit par `setDrawRange` selon la distance au bord de la cellule (80 m low, 110 m medium, 160 m high ; marge 12 m). Aucun appel de rendu en plus. Au loin, herbes et fleurs ne sont plus dessinées.
- Mesuré sur les mêmes cellules, palier medium, allègement automatique coupé : triangles des cellules visibles 487 741 → 243 523 en (1400, -1500), 516 680 → 251 698 en (1400, 1500), 323 833 → 234 437 en (-1400, -600). Coût : ~3 à 4 k triangles de plus en mémoire par cellule.
- Piège pour les mesures futures : `game.js` allège la végétation (`setThin`) quand le rendu est lent, donc sans carte graphique deux lancements n'ont pas les mêmes arbres. Comparer dans la même session.
- Non testé sur Mac : la bascule en roulant (changement de forme à ~110 m) est à juger à l'écran.

## 23 déc. : tâche 2 (ce qui surgit au loin), forêts et villages
- Les cellules lointaines (au-delà du rayon détaillé, jusqu'à ~475 m en medium) contiennent maintenant les arbres (silhouettes de ~26 triangles) et les villages (maisons en 14 triangles), aux mêmes emplacements que de près. Cachés (`setDrawRange`) dès que la cellule détaillée est affichée. +15 à 24 k triangles, aucun appel de rendu en plus.
- Pour que ce soient les mêmes arbres : les tirages de taille/teinte sont propres à chaque arbre (un arbre écarté ne décale plus les suivants). Vérifié : 25 000 arbres sur 1 600 cellules, 1 différence. La disposition de la végétation a donc changé par rapport à avant.
- Les cellules lointaines construites avant l'arrivée des modèles sont refaites comme les proches (`restream`).
- Pas fait : isolées en bord de route (roadsideHouses) toujours absentes au loin.

## 23 déc. : tâche 3, cailloux, souches et troncs qui flottent : faite
- Deux causes : `hAt` (végétation) découpait le sol avec une autre diagonale que le maillage dessiné ; et les objets larges étaient posés d'après leur seul centre.
- `vegetation/goofy.js` : mêmes diagonales que `cell.js`, et `sit()` pose l'objet sur son point d'appui le plus bas (emprise = taille réelle du modèle).
- Mesure sur 900 cellules (~3 400 objets) : en l'air de plus de 15 cm : 992 avant, 6 après. En contrepartie 8 objets très plats se retrouvent sous le sol.

## 23 déc. : tâche 4, falaises au bord des routes : faite
- Cause : la route garde sa hauteur lissée au-dessus d'un creux et le raccord au sol se faisait sur 26 m, quel que soit le dénivelé (jusqu'à 28 m).
- `terrain.js` : largeur du talus = 2,3 × dénivelé, entre 26 et 80 m. La chaussée ne change pas.
- Points à plus de 42° dus à ce raccord autour des 61 villages : 369 avant, 13 après. Change aussi le relief le long des routes partout ailleurs (talus et tranchées plus doux en montagne).

## 23 déc. : tâche 5, feux tricolores : faite (visuel et collision)
- `city-lights.js` : croisement central + les deux rues à ±40 m sur l'avenue, cycle 24 s, 7 appels de rendu près d'une ville seulement.
- Le trafic ne s'arrête pas encore au rouge : demande dans `docs/requests/5-8-feux-tricolores.md`.

## 23 déc. après-midi : tâche 2, fin (maisons isolées et lieux)
- Les maisons de bord de route (silhouettes de 14 triangles) et les lieux (ruines, cabanes, campements, tours) sont aussi dans les cellules lointaines, aux mêmes places (vérifié : 186 maisons sur 186, 6 400 cellules).
- Réserve point 6 (train de Libre) : non pris, il est dans les consignes de l'agent 13.

## 24 déc. matin : réserve 7, Libre ≤ 150 000 triangles (qualité moyenne)
- Arbres : détaillés ou simplifiés par quart de cellule (64 m), même distance qu'avant ; quarts hors champ non dessinés (24 angles identiques au pixel près) ; arbres simplifiés dans le reflet de l'eau.
- Total renderer (reflet compris), moyenne : 218→156 k, 292→209 k, 312→148 k. Basse : 90 à 121 k.
- Reste au-dessus : reflet de l'eau et villages (traités ci-dessous).

## 24 déc. midi : villages plus légers
- `placeModel` / `midLod` : au loin, les petites pièces des maisons (pierres, poignées) ne gardent que leur face visible ; les bâtiments suivent le découpage par quarts (hors champ non dessinés).
- Moyenne, reflet compris : 151→126 k, 207→150 k, 154→143 k, 213→198 k. 24 angles identiques au pixel près avec et sans le tri hors champ.
- `check-imports` échoue sur main (`games/libre/traffic`) : `redAhead` exporté par `index.js`, demande `docs/requests/1-13-import-feux.md`.

## 24 déc. après-midi : reflet de l'eau
- `water.js` : le miroir n'est plus redessiné quand aucun point de l'eau n'est visible (requête d'occultation WebGL 2) ; il revient à la 3e image.
- Moyenne, moyenne par image : 152→122 k, 200→163 k, 131→121 k ; eau visible : inchangé. La demande 1→13 sur le reflet n'a plus lieu d'être.

## 24 déc. soir : champs visibles de loin
- `terrain.js` : les champs (blé doré, maïs vert sombre) sont peints sur le sol, près et loin, sans triangle en plus ; `crops.js` utilise le même `isField`.

## 25 déc. nuit : arbres sans saut
- `lod-fade.js` : fondu de ~0,5 s en 4 paliers entre arbres détaillés et simplifiés (les deux dessinés le temps du fondu) ; pas dans le reflet.
- Nouveau fichier : `precache.json` à régénérer par le chef.

## 25 déc. : nuit au loin
- Villes : au-delà de 150 à 280 m, les bandes allumées deviennent des fenêtres séparées, plus chaudes, certaines éteintes, moins mangées par le brouillard (`index.js`, matériau `windows`).
- Villages : les vitres (747474) des maisons de la bibliothèque s'allument ; `house3` et `house4`, sans vitre, reçoivent jusqu'à 2 petites fenêtres (`panes`, `models/tree-lod.js`). Visibles la nuit seulement (bleu < 0,25).
- Nuit, qualité moyenne, triangles par image (avant → après, trafic compris) : (-1400,120) 194 732 → 199 592 ; (1400,-1350) 159 166 → 156 487 ; ville (4200,-6380) 115 542 → 119 629. Les deux villages étaient déjà au-dessus de 150 000.

## 25 déc. après-midi : villages plus légers
- `cell.js` : le sol, les routes, les rochers et les bâtiments en code sont aussi rangés par quarts et non dessinés hors champ (24 angles, 0 pixel différent).
- `models/hidden.js` : triangles jamais visibles (dans le feuillage, dans les murs) retirés au chargement, 33 modèles. 120 points de vue par modèle : au pire 0,013 % de pixels différents (sapin enneigé 1).
- `water.js` : le miroir n'est calculé que si de l'eau à moins de 250 m est visible (plus loin en volant) ; il s'efface en 10 images, revient en 2 ou 3.
- Qualité moyenne, midi, triangles par image (avant → après, trafic compris) : (-1400,120) 194 000 → 132 000 ; (1400,-1350) 158 000 → 151 000 ; (-1400,0 cap 1.57) 163 000 → 142 000. Nuit : 200 000 → 134 000 ; 156 000 → 150 000.
- En tournant sur 12 directions : au-dessus de 150 000 dans 3 cas sur 36 (max 203 000 : village et eau proche à la fois).

## 25 déc. soir : arrivée du décor en fondu
- Une cellule qui arrive (proche ou lointaine) se dessine par une trame de plus en plus pleine, 4 paliers de 150 ms (`index.js`, `appear` ; `lod-fade.js`). La vue lointaine garde ses silhouettes tant que la cellule proche n'est pas entière. Instantané au départ et après une téléportation. Fenêtres affichées à la fin du fondu.
- Glissières, cônes, cultures : ils grandissent au bord de leur rayon au lieu de surgir (`guardrails.js`, `roadworks.js`, `crops.js`).
- Testé en roulant : après le fondu, matériaux et vue lointaine reviennent à l'état normal, 0 erreur.
- Vu en passant : les touffes de blé (modèle agrandi 3×) sont énormes et pâles, à refaire.

## 26 déc. : vie dans les champs
- `fields.js` (nouveau) : blé et maïs en code (`crops.js` ; `lib_crop_wheat` et `lib_crop_corn` retirés du catalogue), bottes sur les champs moissonnés (`isHarvested`, `terrain.js`), clôtures sur une partie des bords de champs, fermes isolées (grange, silo, bottes : 17 sur 1600 cellules), visibles aussi au loin.
- Clôtures, bottes et fermes sont solides.
- Qualité moyenne, midi, triangles par image : (640,400) 103 500 → 102 200 ; (-992,1095) 88 100 → 90 200.
- Nouveau fichier : `precache.json` à régénérer par le chef.

## 26 déc. : villages plus vivants (réserve 5)
- `village-life.js` (nouveau) : fumée animée sur les vraies cheminées (`House_1`, `House_2`, forge), enclos (`ferme-batiments/Fence`) à la sortie des villages (30 sur 37) et près des fermes, avec moutons, cochons, vaches ou chevaux (`animaux-ferme-statiques`) qui se promènent. Un appel de rendu par espèce et un pour la fumée, seulement à moins de 130 à 160 m.
- Deux bancs près du puits. Enclos et bancs sont solides.
- Panneaux d'entrée et passants : déjà là (`signs.js`, `games/libre/villagers.js`), rien ajouté.
- Qualité moyenne, midi, triangles par image (avant → après) : (-1400,120) 133 800 → 141 300 ; (1400,-1350) 140 200 → 142 400 ; (-1400,0 cap 1.57) 150 600 → 150 400 ; près d'une ferme 92 800 → 105 500.

## 26 déc. : marquages et carrefours (réserve 1)
- `cell.js` : carrefour de deux autoroutes : bordure et ligne de rive suivent l'arrondi (rayon 9 m) ; ligne d'arrêt sur la seule voie qui arrive ; ligne centrale continue de 12 à 30 m puis en pointillés.
- Autoroute face à un chemin : ligne centrale sans interruption, ligne de rive en pointillés devant le débouché.
- Carrefour de deux chemins : angles arrondis (4 m).
- Vérifié vu de haut (village, autoroute/chemin, chemins, ville), en conduite et en courbe.

## 26 déc. : tour de qualité
- `cell.js` : chaussée découpée en 4 bandes en largeur (autoroute, 2 pour les chemins). Avant, 114 segments sur 21 000 étaient percés par le terrain (au pire 35 cm), maintenant 1 (2 cm).
- `guardrails.js` : glissières inclinées selon la pente.
- `models/index.js` : teintes des rochers relevées à la préparation du modèle.
- `index.js` : fenêtres éteintes des villes (`WIN_DARK` de `cities/goofy.js`) assombries la nuit.
- `vegetation/goofy.js` : désert 0,025 → 0,09, badlands 0,008 → 0,03.
- Pas à moi : sol délavé et traînées bleues en vol haut → `docs/requests/1-5-horizon-vu-d-en-haut.md`.
- Reste possible : grandes dalles grises vides en ville (`cities/goofy.js`).

## 26 déc. : villes moins vides
- `cities/open-space.js` (nouveau) : sol pavé découpé au bord des grandes routes, raccord des rues est-ouest à l'avenue, emplacements tirés selon leur position (parking 42 %, jardin 32 %, placette 14 %, kiosque 12 %), rognés pour rester à 12,5 m de l'axe ; arbres et lampadaires tous les 12 m.
- `cities/goofy.js` : lots sans immeuble et îlots sans dalle remplis ; lampadaires d'îlot retirés quand une grande route passe dessus (13 sur la chaussée avant).
- Détails (lignes, bordures, bancs, tables) dessinés de près seulement ; voitures et arbres simplifiés au loin.
- Pas à moi : voitures garées des villageois hors route → `docs/requests/1-chef-voitures-garees-ville.md`.

## 27 déc. : repères au loin
- `landmarks.js` (nouveau) : un repère au plus par carré de 576 m (phare sur côte basse, sinon moulin ou trois éoliennes sur le point le plus haut et plat) ; église (80 % des villages) et château d'eau (60 %) en diagonale à 80-106 m du centre.
- `cell.js`, `index.js` : pose avant les routes (l'emprise écarte arbres, fermes, bottes), animation après la vie des villages ; `village-life.js` (enclos) et `sites.js` évitent les repères.
- À voir : sous le brouillard « moyen », ils disparaissent vers 480 m.

## 27 déc. : bord de mer
- `seaside.js` (nouveau) : au plus un port ou une plage par carré de 320 m (72 % des carrés côtiers), loin des routes, villages et repères ; ponton praticable (boîtes de collision dont le dessus porte la voiture) ; bateaux instanciés (tangage, roulis).
- `water.js` : les objets `userData.noMirror` (cultures proches) ne sont plus redessinés dans le reflet.
- Fait ensuite : côte sous 150 000 (section suivante).

## 27 déc. : côte allégée
- Reflet (`index.js`) : arbres seulement à moins de 100 m ; vue lointaine sans arbres (`drawRange` rétabli au rendu principal).
- Arbres détaillés : budget de 40 000 triangles devant la caméra en moyen (`DETAIL_MAX`), sinon la distance se resserre (110 m → 72 m au plus, par pas de 2 m).
- `crops.js` : rien derrière la caméra (au-delà de 107°).
- Mesuré (moyen, midi) : 201,200 ~170 000 → 140 000 (131 à 159 000 selon le trafic) ; cinq autres points de côte entre 79 000 et 108 000.
- Corrigé : les bateaux partageaient le matériau du monde avec des couleurs d'instance ; three r128 plantait alors sur les autres InstancedMesh (bannière d'erreur, voiture invisible vers 599,-59). Matériau à part dans `seaside.js`.
- Piège de test : le jeu attrape les erreurs de rendu, `pageerror` ne les voit pas ; écouter aussi `console` (type `error`).

## 27 déc. : zip de tout le travail non fusionné
- Base `d581af5` (lot 96), inchangée sur GitHub. Zip cumulatif, détail dans son `LIVRAISON.md`.
- Choix : scripts d'essai et demande périmée rangés dans `inacheve/` (ne pas fusionner) ; `precache.json` non touché.

## 28 déc. : falaises et belvédères
- `cliffs.js` (nouveau) : côte relevée de 14 m au plus sur ~16 % du rivage, dalles rocheuses en strates ; rien à moins de 18 m d'une route.
- `viewpoints.js` (nouveau) : ~85 belvédères sur 144 carrés de 640 m, garde-corps solide.
- Corrigé (`lod-fade.js`) : sous la pluie ou la neige, erreur de shader « vRwPos : redefinition » (les copies de fondu étaient greffées deux fois par `common/sky/surface.js`).
- Code mort retiré (`shadeC`, `ridged`, `signTemplates`) ; demande `1-13-import-feux.md` réglée par le chef.
- Qualité moyenne, midi, triangles par image (lot 102 → avec ce travail) : (201,200) 129 000 → 120 000 ; (599,-59) 81 000 → 117 000 ; (560,-10) 96 000 → 104 000 ; (302,-690) 95 000 → 101 000 ; (-714,-260) 97 000 → 105 000 ; (-1400,120) 123 000 → 120 000 ; (1400,-1350) 132 000 → 136 000.

## 28 déc. : mission lot 99, tâche 1 (triangles)
- 110 points (40 villages, champs, les 28 œufs de Pâques, côte, repères) × 4 directions, qualité moyenne, midi. Avant : 7 vues sur 440 au-dessus de 150 000 (max 189 000), toutes avec un train. Après : 0 (max 134 500 ; les trains passent à des heures aléatoires).
- Trains forcés à côté de six points : 248 000 avant, 183 000 après (correctif trains de `docs/requests/1-13-trains-lourds.patch` + réglage ci-dessous).
- `index.js`, `treeDistance` : quand le reste est déjà lourd devant (`OTHER_MAX`), le budget d'arbres détaillés baisse (au plus de moitié).
- `check-pentes.mjs` : voir la tâche 3.

## 28 déc. : tâche 3 (pentes au bord des routes)
- `check-pentes.mjs` sur le lot 103 : marches de plusieurs mètres à certains carrefours de montagne ou de village, remblais jusqu'à 60°, chaussées penchées. Après correction : « OK » sur 3 500 m de rayon (38 500 points) ; à 7 000 m, 17 points restent sur un flanc de montagne naturel vers (-5496, 4234).
- Causes : talus calculé sur la hauteur de route AVANT le raccord du carrefour ; talus limité à 80 m ; raccord de 31 m seulement ; aplatissement du village au milieu d'une montée.
- `heightAt` : environ 0,9 µs de plus par appel (200 000 appels : 250 ms → 400 ms ici).

## 28 déc. : arbres lointains de Libre (lot 106, tâche 1)
- La cible (≤ 250 000 triangles au palier moyen) était déjà tenue depuis le lot 105 : au plus 126 000 sur 5 points × 4 directions (289 000 au palier haut). Les 467 000 de la demande 9-1 datent d'avant.
- Restait la « différence visible » : sapins enneigés devenus des formes grises, pins en blocs, houppiers bruns et cubiques.
- `models/tree-lod.js` : sapins en étages de cônes (liseré de neige gardé) ; tronc retiré du calcul de la couleur et de la forme du houppier ; largeur en x et en z séparées ; bouts resserrés ; dessous éclairci.
- Coût : 40 à 67 triangles par arbre (avant 48 à 54), 8 à 31 en vue lointaine.
- Capture : `docs/TRAVAIL/captures-agent-1/arbres-lointains.jpg`.

## 29 déc. : routes de montagne (tâche 2)
- Le gros défaut venait des marais : ils aplatissaient aussi les massifs, mais pas la route, qui restait sur un remblai jusqu'à 180 m de haut (V-8 vers z = 4400). `relief.js` : l'effet marais s'efface en montagne. Plus aucun écart route/relief de plus de 30 m ; `check-pentes` OK jusqu'à 7 km (les 17 points en falaise ont disparu).
- Maisons, fermes, cabanes, ruines et tours flottaient dans les pentes (jusqu'à 2 m sous un coin) : soubassement de pierre (`footing`, `houses.js`), ruines et campements posés élément par élément.
- Vérifié sur 4 massifs : arbres (pied), rochers, panneaux et glissières bien posés ; pas de rails en montagne (les trains restent en plaine) ; pas de ponts (décision).
- Capture : `docs/TRAVAIL/captures-agent-1/montagne.jpg` (en haut : remblai avant / après).

## 29 déc. : apparition du monde (tâche 3)
- En volant au-dessus d'une ville, tous les immeubles surgissaient à ~500 m : le plus visible. Arbres et terrain arrivent en fondu près de la limite de chargement.
- `city-skyline.js` (nouveau) : silhouette de chaque ville (volumes + fenêtres, ~11 000 triangles, 6 à 25 ms à construire, une par image), visible de 1 750 m quand la caméra est à plus de 60 m au-dessus de la ville ; fenêtres allumées la nuit comme les vraies.
- L'horizon lointain (`common/sky/horizon.js`) écrit sa profondeur à ~500 m : la silhouette l'efface sur sa propre forme avant de se dessiner (2 appels par ville). Conséquence : une montagne lointaine placée devant une ville ne la cache pas.
- Corrigé au passage (`index.js`) : three r128 ne donne pas `cameraPosition` aux matériaux Basic/Lambert ; l'effet « fenêtres séparées au loin » de nuit se mesurait depuis l'origine du monde.
- Capture : `docs/TRAVAIL/captures-agent-1/villes-en-vol.jpg` (avant / après, jour et nuit).

## Passation (29 déc., projet en pause)
### Fait
- Jusqu'au lot 111 inclus : tout mon travail est sur GitHub (arbres lointains, routes de montagne, villes visibles en vol).
- Dernier zip : les tableaux de construction des cellules sont réutilisés au lieu d'être jetés (`builder.js` : réserve + `release()` ; `cell.js`, `city-skyline.js`). Banc d'essai Node (constructeurs seuls) : ~2,4 → ~1,5 ms par cellule. Cellules détaillées identiques au triangle près. Aucun gain mesuré en jeu.
- Attention : après `release()`, un `MeshBuilder` ne sert plus (ses tableaux sont `null`).

### Pas fini
- « Vol » (consignes, tâche 1) : villages et arbres arrivent en fondu vers 500 m ; une montagne ne cache pas la silhouette d'une ville ; de haut, la silhouette paraît posée sur la brume.
- Remblais de 15 à 30 m (consignes, tâche 2).
- Fluidité jamais mesurée sur une vraie carte graphique.

### Prochaine étape
- Tâche 1 des consignes : d'abord la silhouette des villes (`city-skyline.js` ; son effacement de profondeur est ce qui la fait passer devant toute montagne de `common/sky/horizon.js`).
- Pour la fluidité : les autres coûts de construction vus au profil sont `relief.js` (bruit), `builder.build` et `roadX`/`roadZ`.
