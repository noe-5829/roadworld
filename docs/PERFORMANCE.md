# Performance — l'optimisation qui ne se voit pas

Noé : « il faut un maximum d'optimisation qui ne se voit pas au gameplay, qui consomme moins de batterie et de performance, sans perdre d'expérience de jeu ». Les vrais studios ont des équipes ; nous, nous sommes des IA qui écrivent du JavaScript dans un navigateur : **donc chaque choix d'architecture doit être économe dès le départ**.

## Cibles
- **60 images/s à 1080p** sur MacBook Air M1 et sur PC portable à carte graphique intégrée (Intel Iris/UHD, AMD Vega). Jamais de pause visible (> 50 ms) en jeu.
- Batterie raisonnable : rendu **suspendu** quand l'onglet est caché, résolution adaptative, pas de travail inutile.
- Budget par image (palier `high`) : **≤ 350 appels de rendu**, **≤ 1,2 M de triangles visibles**, **≤ 3 ms** de travaux planifiés, **0 allocation** dans les boucles chaudes (pas de `new Vector3()` par image).
- Mémoire : textures ≤ 1024² (sauf ciel), un véhicule ≤ 20 000 triangles, ≤ 2 matériaux.
- Chargement : écran de chargement avec progression ; tout ce qui sera vu est **préparé avant** (pas de bégaiement au premier affichage). **Budget : 10 s au plus avant de pouvoir jouer** (décision de Noé du 6 décembre, `DESIGN.md`) : on voit loin sans tout charger, le reste arrive par morceaux en jouant (`world.prebuild` s'arrête à 8 s). Mesures du testeur du 6 décembre : tous les jeux prêts en moins de 4 s en rendu logiciel (`tools/results/notes.md`).

## Techniques obligatoires
1. **Visibilité par direction de caméra** (mission 3) : on ne construit/montre que ce qui est devant (avec une marge latérale et un petit rayon derrière). Les zones derrière la caméra sont en « veille » (retirées de la scène), pas détruites. Changement de caméra (vue arrière/avant) : **aucune pause** — voir préchauffage.
2. **Préchauffage** (`loader.warm`, `warmCameraModes`) : compiler shaders, envoyer textures/géométries au GPU, **derrière l'écran de chargement** et en tâche de fond, y compris pour les objets de l'autre caméra. Interdit : créer un matériau ou charger une texture au moment où le joueur change de vue.
3. **Distance** : les entités lointaines (monstres, trafic, piétons, arbres) ne sont ni chargées ni simulées. Rayon d'activation lu dans `ctx.perf.tier`. Seuls le ciel, le soleil et le relief très lointain restent (peu coûteux).
4. **LOD** : version simplifiée au-delà de X mètres ; arbres lointains = billboards ou instances très légères.
5. **Instanciation** (`InstancedMesh`) pour tout ce qui se répète (arbres, lampadaires, bâtiments modulaires, débris) ; **fusion de géométries** statiques par zone ; matériaux et géométries **partagés**.
6. **Pools d'objets** (particules, balles, débris, piétons) : aucune création/destruction en boucle.
7. **Travaux lourds découpés** via `ctx.perf.schedule` (génération de terrain, construction de villes) : ≤ 3 ms/image.
8. **Ombres** : une seule lumière qui ombre, carte 1024–2048, distance limitée, ombres qui suivent la caméra par pas (pas de scintillement) ; mises à jour 1 image sur 2 si besoin.
9. **Résolution adaptative** (noyau) : baisse vite, remonte lentement ; plafonner `pixelRatio` (≤ 1,5).
10. **DOM** : on n'écrit dans le DOM que si la valeur change ; pas de `innerHTML` dans une boucle ; animations CSS sur `transform`/`opacity` seulement.
11. **Pas de physique/IA hors zone**, pas de `raycast` sur toute la scène, pas de recherche linéaire sur des milliers d'objets (grille spatiale).
12. **Particules** : budgets par palier (`tier.particles`), sprites groupés, pas de lumières dynamiques (halos = sprites).
13. **Audio** : minimal et léger (le son est la priorité la plus basse de Noé).

## Mesure (sans campagne de tests)
Touche **F3** : incrustation FPS / ms / appels / triangles (fournie par le noyau, `settings.showFps`). Chaque mission note dans son `AGENT.md` sa consommation attendue (appels, triangles) pour que le chef vérifie à vue.

## Anti-patterns connus (déjà vus dans la v17)
- Une pause de ~3 s au passage en vue arrière → matériaux/textures créés au premier affichage.
- Un grand « glow » additif plein écran qui se dilate → utiliser des sprites à dégradé radial.
- Un `setHex` par image sur un matériau partagé sans besoin.

## Mesures de la mission 3 (ciel, météo et rendu) — `renderer.info`, navigateur sans GPU
- **Ciel `realistic` : 2 appels de rendu, 1 triangle**, + 600/1000/1400 points d'étoiles (low/medium/high). **Pire cas : 3 appels** (orage avec éclair en cours, ou transition pluie→neige) ; 1 appel sous un ciel couvert. **`flat` : 2 à 4 appels.** Cible « ≤ 6 » tenue partout. Temps GPU sur MacBook Air M1 / GPU intégré : non mesuré (F3, à faire par Noé).
- **Pluie/neige** : un seul objet chacun, tout calculé dans le shader ; 2 500 / 5 500 / 9 000 gouttes (low/medium/high), 2 500 / 4 500 / 7 000 flocons ; l'intensité cache des gouttes, rien n'est reconstruit.
- **Préchauffage** : passage en vue intérieure = +0 programme et 8 ms au pire, contre +2 programmes et un rendu de **882 ms** sans préchauffage (`?nowarm=1` dans la démo).
- **Streamer** : ~2 000 m de conduite au palier low, géométries stables (286), aucun programme compilé en route ; 0 travail tant que la caméra reste dans la même 0,15 cellule ; constructions ≤ 3 ms/image via `schedule` (les gros travaux en générateur, tranches ≤ 1 ms).
- Ombres : 1 carte 1024 (low) ou 2048 (medium/high), distance 60/90/130 m ; `shadowsHalfRate` divise par deux le coût de la passe d'ombre ; la caméra d'ombre ne bouge que par pas de texel (56 déplacements pour 400 pas de 1,6 cm).
- Le brouillard du ciel finit à 97 % de `viewDistance` (rétréci par la météo) ; le streamer charge jusqu'à 90 % devant : aucune bordure visible.

## Recettes (code court)
**Ne montrer que le visible (cellules)**
```js
const st = createStreamer(ctx, { cell: 64, build: function* (cx, cz) { const g = new THREE.Group(); /* … */ yield; return g; } });
// update(dt) : st.update(camera.position, forward);
```
**Ne simuler que l'utile**
```js
const rel = createRelevance(ctx);
for (const m of monsters) if (rel.isRelevantXZ(m.x, m.z, 120)) m.think(dt);
```
**Zéro pause au changement de vue**
```js
await warmCameraModes(ctx, [camBack, { camera: camInterior, enter: () => cockpit.visible = true, leave: () => cockpit.visible = false }, camFront], [vehicle.group]);
```
**Répété = instancié** : `const b = createInstanceBatch(treeGeo, treeMat, 400); b.add(x, 0, z, { yaw, scale, color }); b.commit();`
**Statique = fusionné** : `cell.add(mergeStatic(houseMeshes, { relativeTo: cell }));`
**Loin = simplifié** : `scene.add(createLod([{ object: full, distance: 0 }, { object: low, distance: 60 }, { object: null, distance: 220 }]));`
**Pas de création en boucle** : `const bullets = createObjectPool(makeBullet, 40, { track: true });` puis `get()` / `release()`.
**Proches sans balayer** : `grid.update(car, car.x, car.z); grid.query(x, z, 30, tmpArray);`
**Ciel/ombres économes** : `createSky(ctx, { shadowsHalfRate: true })` sur machine faible ; `sky.follow(player)` chaque pas.
**Régler le ciel** : `attachSkyDebug(ctx, sky)` sous `?debug` ; démo `common/sky/demo/index.html?hour=18&az=-90&weather=storm`.
**Météo** : `sky.weather.set('rain', { duration: 20 })` ou `sky.weather.auto(true)` ; lire `sky.weather.rain / wetness / wind` et `sky.brightness` (phares). Sur machine faible : `createSky(ctx, { precipitation: false })` ou palier `low` (2 500 gouttes).

## Mesures de la vague C (Agent 9) — appels de rendu, `tools/smoke.py` (navigateur sans GPU)
Le navigateur sans GPU donne des appels et des triangles **fiables** (indépendants du GPU) mais des fps sans valeur : rien ci-dessous n'a été mesuré sur un M1.
| Page | Avant | Après `batchRigidMeshes` sur les créatures | Budget |
|---|---|---|---|
| Libre (palier auto) | 73 appels · 106 k tri | 60 appels · 95 k tri | ≤ 350 · ≤ 1,2 M |
| Goofy (1 loup à l'écran) | 223 appels · 405 k tri | 191 appels · 409 k tri | ≤ 350 · ≤ 1,2 M |
| Démo créatures (19 animaux) | 277 appels · 50 k tri | **45 appels** · 50 k tri | |
**Goofy avec les créatures.** Une créature non fusionnée coûte ≈ 12 appels (7 pièces, ×2 avec les ombres) et un loup de Goofy 42. Goofy peut afficher 8 animaux sauvages + des monstres : 14 créatures donnent environ 180 + 14 × 12 ≈ 350 appels et plus si les 14 sont proches. Avec la fusion : 180 + 14 × 2 ≈ 210. **Le budget de 350 n'est tenable avec des créatures qu'avec `batchRigidMeshes`.**
**Où vont les appels de Goofy** (`inspectScene`, depth 3) : ≈ 150 sur 224 viennent du monde, un `InstancedMesh` par **chunk et par type d'objet** (pins, pins enneigés, buissons, roches, herbe…), soit « chunks visibles × types » ; la passe d'ombres en ajoute ≈ 45. Les leviers sont dans `games/goofy/world/22-chunks.js` (Agent 2) : réunir les types qui partagent un matériau et la même règle d'ombre dans un seul mesh par chunk (6 types → 2 ou 3), ou n'ombrer que les arbres proches.
**Libre au palier maximal** (`?quality=high`) : 160–186 appels, triangles 0,6 M à l'arrêt mais 1,3 à 1,5 M (p95) en roulant, **au-dessus du budget de 1,2 M** ; l'instantané de `smoke.py` ne compte que 10 à 17 images rendues sans GPU, c'est indicatif. Un M1 pousse sans problème 1,5 M de triangles par image ; le risque de lag vient plutôt du temps CPU (appels, construction des cellules) que des triangles. À mesurer sur le Mac de Noé avant de toucher au palier.
Outils : `inspectScene` / `formatInspect` (diagnostic par groupe), `batchRigidMeshes` (fusion de pièces rigides). Batterie et résolution adaptative sont dans `common/core/perf.js` (hors de mes dossiers) : le noyau plafonne déjà à 60 i/s, suspend le rendu onglet caché et baisse la résolution quand l'image dépasse 20 ms ; ce qui manque, c'est un palier « économie » quand l'ordinateur sur batterie est faible (`navigator.getBattery`, absent de Safari et Firefox) : demande au noyau dans `LIVRAISON.md`.

**Trafic et passants.** Une voiture complète coûte ≈ 9 appels + les ombres, et le palier maximal autorise 22 voitures : jusqu'à 200 appels. `createFarProxy` (`common/render`) la remplace au-delà de 60 m par un seul mesh sans ombre : sur 20 voitures de la démo des véhicules, **190 → 101 appels réels**. Il reste à l'intégrer dans le code du trafic (Agent 8 / jeux).

**Mesure sur M1.** `common/render/demo/mesure-m1.html` : page que Noé lance sur son Mac (Zen/Helium) ; elle conduit chaque jeu seule et produit un JSON (fps, p95 du temps d'image, appels, triangles, GPU, batterie). C'est la seule mesure de temps qui compte : celles de `smoke.py` (sans GPU) ne valent que pour les appels et les triangles.

## Chargement de Goofy (vague D) — mesuré avec `common/render/demo/banc-chargement.py`
Conditions : réseau bridé « 3G rapide » (1,6 Mbit/s, 562 ms d'aller-retour), cache vide, serveur qui compresse le texte (gzip), page « Jouer » cliquée. Le temps après le clic est mal mesuré ici (le calcul sans GPU retarde l'émission des requêtes) ; **les octets, eux, sont fiables.**
| Base | Requêtes · octets avant « Jouer » | « Jouer » visible HTTP/2 · HTTP/1.1 | Après le clic |
|---|---|---|---|
| `41c9b29` (avant les modèles 3D) | 119 · 539 Ko | **4,8 s** · 13,5 s | rien |
| `601d9e3` (modèles de bâtiments GLB) | 157 · 755 Ko | **8,0 s** · 19,4 s | **66 requêtes, 2,7 Mo** (65 GLB) |
| `601d9e3`, GLB compressés par le serveur | 157 · 755 Ko | 7,5 s | **77 requêtes, 678 Ko** |
**Ce qui compte.** (1) Les **GLB se compressent à 18 %** (bâtiments : 2,5 Mo → 451 Ko en gzip ; 366 fichiers GLB, 12,5 Mo au total sous `assets/models/`) : activer la compression pour `.glb` (`model/gltf-binary`) sur l'hébergement économise 2 Mo à chaque première partie ; beaucoup d'hébergements ne compressent que le texte. (2) Le temps avant « Jouer » est dominé par le **nombre de requêtes** (139 modules JS), pas par les octets : en HTTP/1.1 (6 connexions par hôte) 157 requêtes × 562 ms ≈ 19 s ; HTTP/2 les multiplexe. **L'objectif ≤ 10 s est tenu en HTTP/2 (8,0 s), pas en HTTP/1.1.** Pour le tenir en HTTP/1.1 il faudrait assembler les modules en quelques paquets (outil d'assemblage dans la fabrication : décision du chef, non faite). (3) Le service worker ne précharge rien tout seul (le bouton « hors connexion » le déclenche) : il ne concurrence pas la première visite. (4) La liste de préchargement de `games/goofy/index.html` était périmée (126 modules sur 137 ; 99 sur 106 à la mesure précédente) : régénérée avec `python3 games/goofy/make-preload.py .` (à refaire à chaque ajout de module ; gain mesuré : 0,6 à 1,2 s selon le protocole). (5) Les 65 modèles de bâtiments sont tous demandés après le clic : les charger **par morceaux, autour du joueur d'abord**, est le levier suivant (code de `common/world`, hors de mes dossiers).

## Assembler les modules de Goofy : `games/goofy/make-bundle.mjs` (outil prêt, **non activé**)
Mesuré sur `309f077` (3G rapide, cache vide, serveur qui compresse ; les GLB sont mesurés non compressés) :
| Page | Requêtes avant « Jouer » | Octets avant « Jouer » | « Jouer » en HTTP/1.1 | « Jouer » en HTTP/2 |
|---|---|---|---|---|
| `index.html` (139 modules) | 157 | 763 Ko | **19,4 s** | 7,5 s |
| `index.bundle.html` (1 fichier, minifié) | **21** | 525 Ko | **6,2 s** | 5,8 s |
Le jeu assemblé a été vérifié : `smoke.py` 0 erreur, 85 appels / 76 k triangles (contre 82 / 77 k), les 80 modèles GLB se chargent après le clic, capture de Goofy en jeu vue. `node games/goofy/make-bundle.mjs` écrit `games/goofy/bundle.js` (458 Ko, 179 Ko compressés, 1,2 s) et `games/goofy/index.bundle.html` ; **`index.html` n'est pas modifié**.
- **Piège traité** : `import.meta.url` (feuille de style des cascades, manifeste des modèles, GLTFLoader…) désignerait `bundle.js` après assemblage et les URL relatives partiraient du mauvais dossier (une version naïve perdait en silence les modèles GLB et la feuille de style). L'outil réécrit chaque occurrence en `new URL('<chemin d'origine relatif>', import.meta.url).href`.
- **Coût d'adoption** : un outil de développement (`esbuild`, `npm i --no-save esbuild`, pas une dépendance du jeu) ; `bundle.js` est un fichier généré à refaire à chaque modification d'un module (comme `make-preload.py`) ; en mode assemblé les erreurs pointent dans le fichier minifié (`--debug` donne une version lisible avec carte des sources). Intégration possible dans `chef/build_root.py` (servir `index.bundle.html` à la place de `index.html` dans la racine fabriquée) : **décision du chef, non faite.**
- Sans l'outil, l'objectif ≤ 10 s est déjà tenu en HTTP/2 (7,5 s) et pas en HTTP/1.1 (19,4 s). Le service worker (hors connexion) n'est pas touché.

## Z-fighting et pop-in (vague D, Agent 9) — ce qui est mesuré, et ce qui ne l'est pas
Signalement de départ (`STATUS.md`) : « bande de sol rayée à grande vitesse (z-fighting entre vue lointaine et proche) ».
- **Écart vue lointaine / vue proche (Libre, mesuré)** : le monde superpose des cellules lointaines très simplifiées (grille de 8 points par cellule de 128 m) sous les cellules proches, avec `polygonOffset` (≈ 2 cm de profondeur à 100 m, très peu). J'ai lancé un rayon vers le bas sur les deux maillages en 378 points entre 0 et 300 m du joueur : la vue lointaine est **toujours au-dessous** de la vue proche (médiane −1,41 m, au plus −0,76 m, **0 % de points où elle est au-dessus**). Le monde la rabaisse donc déjà d'environ 1,4 m : le maillage grossier ne peut pas percer le détail, et le z-fighting entre les deux anneaux n'est **pas** confirmé au départ de Libre. **Non mesuré** : Goofy (monde pas encore construit pendant la mesure sans GPU) et la vitesse élevée.
- **Hypothèse non vérifiée à tester sur le Mac de Noé** : à grande vitesse la file de construction des cellules proches (`maxQueue 6`) peut ne pas suivre ; là où une cellule proche manque, on voit la vue lointaine **1,4 m plus bas** : une marche de 1,4 m, qui ressemble à une « bande » et à du pop-in, sans être du z-fighting. Si c'est cela, le remède est une brume qui masque la marche ou une file plus rapide près de la caméra, pas un réglage de profondeur.
- **Plan proche de la caméra** (noyau : `near = 0,1`, `far = 2000`) : `common/render/demo/zfight.html` mesure, par tranche de distance, la part de pixels où le mauvais de deux plans parallèles (écart 2 à 20 cm) s'affiche, selon le plan proche (0,1 à 1 m) et le plan lointain (1000 ou 2000 m). Dans mon environnement sans GPU **aucun pixel faux n'apparaît** (0,0 % partout, même quand le plan du dessous est dessiné en dernier) : je ne peux donc ni reproduire le défaut ni prouver qu'un autre plan proche l'améliorerait, et **je ne propose pas de changer `near`** sans mesure. **À ouvrir sur le Mac de Noé** : la table dira, pour son GPU, à partir de quelle distance un écart de X cm se met à scintiller.
- **Brume et distance de vue** : le ciel règle déjà la brume par palier (`far = 0,97 × viewDistance`, `near = 0,38 × viewDistance`) : le bord de l'anneau de cellules reste dans la brume. Pas de changement proposé.

## Pour Noé : mesurer sur ton Mac (10 minutes, deux pages)
Ce sont les seules mesures de temps qui comptent ; celles de `tools/smoke.py` n'ont pas de GPU et ne valent que pour les appels de rendu et les triangles.
1. Lance le jeu comme d'habitude : double-clic sur `LANCER.command` (le jeu s'ouvre sur `http://localhost:8000/`, ou 8001, 8002… si le port est pris : l'adresse est affichée dans la fenêtre noire).
2. Dans **le navigateur avec lequel tu joues** (Zen ou Helium), ouvre `http://localhost:8000/common/render/demo/mesure-m1.html`. Garde cet onglet au premier plan, **ne touche ni au clavier ni à la souris**. Choisis « Les trois », qualité « automatique », durée 30 s, clique sur **Lancer** (≈ 3 minutes). À la fin : **Copier le résultat** et colle-le dans la conversation.
3. Refais-le une fois **sur batterie** (débranché) si tu veux voir la différence ; dis-le en collant.
4. Ouvre `http://localhost:8000/common/render/demo/zfight.html`, attends l'affichage des tableaux (quelques secondes) et colle-les aussi : ils disent si ton écran scintille sur les surfaces superposées.
Ce que je regarde dans le résultat : `fpsMoyen` (visé 60), `msImage.p95` (visé ≤ 20 ms), `imagesLentesPct` (images à plus de 20 ms), `appels` et `triangles` (budgets 350 et 1,2 M), `jouerVisibleS` (chargement visé ≤ 10 s), `batterie` au début et à la fin.


## Compression des .glb (agent 9, 21 déc.)
**La version du 21 déc. était fausse** (positions et UV quantifiées, textures externes intégrées : le sol de Libre disparaissait, voir la note du chef ci-dessous). Ses chiffres (25,3 → 12,0 Mo, 28,2 Mo) ne sont pas à retenir.

### Compression des .glb : état au 22 déc. (chef, lot 77)
- Le décodeur est branché : `vendor/meshopt/meshopt_decoder.js` (MIT), chargé par `common/core/loader.js` et `common/creatures/glb.js`, sans effet sur les modèles non compressés.
- **Compression NON activée** : l'essai sur les 682 modèles donne 69,6 Mo → 28,2 Mo, mais `meshopt()` quantifie aussi les coordonnées de texture avec `KHR_texture_transform`, que le `GLTFLoader` r128 ne gère pas (« Custom UV sets… not yet supported », 40 avertissements) ; dans Libre le sol et la route ont disparu à l'écran. À faire (agent 9) : soit passer à un `GLTFLoader` récent, soit compresser sans quantifier les UV (`quantizeTexcoord` désactivé dans le dernier maillon), puis revérifier Libre et les véhicules avec captures avant `--apply`.

### Compression sans perte (agent 9, après le 22 déc.)
`node chef/compress_glb.mjs assets` (dépendance hors dépôt : `npm i meshoptimizer`) n'encode que les octets de géométrie et d'animation (meshopt sans filtre) ; chaque bloc est redécodé et comparé octet par octet ; UV, textures, matériaux et nœuds ne changent pas. Sans `--apply`, rien n'est modifié dans `assets/`.
Mesure : 665 fichiers compressés, 17 gardés tels quels, **69,6 → 42,7 Mo**. Chargement complet, mesuré sur un `main` plus ancien (e11afe0) : Libre 19,7 → 11,6 Mo, Chaos Road 8,2 → 6,0 Mo.
Avant `--apply` : appliquer `common/render/PATCH-smoke-meshopt.patch`, sinon `smoke.py models` annonce des centaines de modèles en défaut (sa page de test n'a pas le décodeur). Non vérifié : version portable, gzip de GitHub Pages, M1.

## Profil automatique des trois jeux (agent 9)
`python3 common/render/profil-auto.py` (ou `python3 tools/smoke.py profil` après `common/render/PATCH-smoke-profil.patch`) : triangles (passe principale, passe d'ombre) au point de départ de Libre, Chaos Road et Arcade, comparés à `common/render/profil-reference.json`. Code 1 si une erreur JavaScript, ou une hausse de plus de 12 % et de plus de 8 000 triangles. Après un changement voulu : `--ref`. Limites : un point de vue par jeu, géométrie seulement (pas la fluidité).
Démarrage à 5 Mbit/s simulés : scène prête en 4,6 à 6,1 s (mesure sur e11afe0). Préchargement supplémentaire essayé : aucun gain, non retenu.

## Liste du 27 déc. (agent 9) : chargement, portable et hors ligne, fuites
**Chargement, cache vide** (gzip, mesuré jusqu'à la voiture en scène, sans vrai GPU) : à 4 Mbit/s et 100 ms, Libre 6,3 s, Chaos Road 5,7 s, Arcade 5,1 s. Objectif ≤ 10 s tenu, rien à réduire pour l'instant.
**Modèles compressés (déjà dans `main`)** : la version `portable/` ouverte en `file://` lance les trois jeux sans erreur, modèles affichés. Hors connexion (`smoke.py offline`) : Libre, Chaos Road, Arcade sans erreur ; les pages de démo échouent (comme avant la compression).
**Fuites mémoire** (`smoke.py orphans --game goofy --minutes 3`) : textures orphelines **48 → 3**, géométries 78 → 62. Causes : squelettes des modèles animés jamais libérés, étiquettes et géométries des boss. Correctifs : `common/render/dispose.js` et `common/render/PATCH-fuites.patch`. Le reste des géométries vient des réserves volontaires du trafic (`traffic.js`, `staticVehicle`), une par type et couleur. Une seule mesure de 3 minutes de chaque côté : à confirmer sur une longue session.

## Paliers de qualité et PC de bureautique (agent 9, 28 déc.)
Trois paliers existent (`common/core/perf.js`), choisis d'après la carte graphique : Intel UHD et rendu logiciel = `low`, inconnu ou Iris Xe = `medium`, M1 = `high`.
**Les mesures de triangles faites jusqu'ici sans carte graphique (dont mes « 97 à 110 k » pour Libre et la référence du profil) sont celles du palier `low` seulement.**
| Point de départ, passe principale | low | medium | high |
|---|---|---|---|
| Libre | ≈ 105 k | ≈ 490 k | 0,65 à 1,23 M (selon le monde et le chargement) |
| Chaos Road | ≈ 113 k | ≈ 140 k | ≈ 153 k |
| Arcade | ≈ 10 k | ≈ 11 k | ≈ 11 k |
La végétation fait l'essentiel de l'écart dans Libre (voir `docs/requests/9-1-arbres-lointains-libre.md`). La fluidité réelle sur un PC de bureautique n'est **pas** mesurée : il faut la machine. `profil-auto.py --palier medium|high` surveille maintenant les autres paliers.

## Palier automatique sur PC faible (agent 9, 28 déc.)
Vérifié en simulant le nom de la carte dans Libre : UHD 620 et GT 730 → `low` (≈ 120 k triangles), Apple M1 → `high` (≈ 850 k). Le jeu ne remonte jamais de palier tout seul.
Correctif proposé (`docs/requests/9-1-palier-pc-faible.patch`, `common/core/`) : petites cartes dédiées (GT 2xx à 7xx, 210, NVS, Radeon HD/R5) → `low` ; GT 1030, MX, Quadro d'entrée et Radeon intégrés récents (680M, 780M…) → `medium` ; après 20 s, un PC encore trop lent descend de palier et le jeu s'en souvient 7 jours ; choisir de nouveau « auto » efface ce souvenir.
Limite : dans Libre, le monde est construit avec le palier du démarrage ; une baisse en cours de partie ne l'allège qu'au lancement suivant. Seuils non essayés sur de vraies machines.

## Saccades (agent 9, 28 déc.)
Mesure : durée des images en roulant 45 s au turbo, dessin neutralisé (travail JavaScript seul), palier `high`.
Cause principale dans Libre : la construction d'une cellule (`common/world/cell.js`) enchaîne végétation, tri par quarts et géométrie sans pause. `docs/requests/9-1-saccades-cellules.patch` ajoute 7 `yield`.
| trois lancements | pire image | images > 100 ms | images > 50 ms |
|---|---|---|---|
| avant | 300 / 1566 / 383 ms | 11 / 18 / 10 | 13 / 24 / 14 |
| avec pauses | 217 / 200 / 317 ms | 6 / 12 / 10 | 19 / 25 / 23 |
Les longs gels sont raccourcis, pas supprimés (plus d'images moyennes, c'est le travail étalé). Restent des étapes de 40 à 105 ms d'un seul tenant et la création des voitures du trafic (`createVehicle`). Chaos Road : nettement moins touché (pire ≈ 110 ms). Non isolés : l'arrivée en ville, le changement de biome et la poursuite.

## Chargement après le lot 105 (agent 9, 28 déc., mesuré sur 8c14288)
Cache vide, gzip, jusqu'à la voiture en scène. À 4 Mbit/s et 100 ms : Libre 7,5 à 7,7 s, Chaos Road 7,2 à 7,8 s, Arcade 5,8 à 6,2 s. À 10 Mbit/s et 60 ms : 5,4 s, 4,5 s, 4,5 s. Objectif ≤ 10 s tenu. La machine de test fait varier les temps d'environ 1,5 s d'un jour à l'autre.
Environ 1 Mo mais 160 à 196 fichiers avant de jouer : sur une connexion lente, c'est surtout le nombre d'allers-retours qui compte.

## Tour de qualité (agent 9, 29 déc.)
Une minute de conduite par jeu, captures. **Chaos Road** : un sapin passant contre la caméra remplissait un tiers de l'écran. `common/render/near-shrink.js` (`shrinkNearCamera`) amincit les arbres à moins de 6 m, par sommet, sans coût par pixel ; branchement dans `docs/requests/9-14-arbre-camera.patch`. Vérifié sur une scène de test (avant/après) ; en jeu : 0 erreur, image de départ inchangée, la situation exacte du défaut n'a pas été reproduite. L'ombre de l'arbre ne change pas.
**Arcade** : voiture cachée derrière un immeuble (`docs/requests/9-3-arcade-voiture-cachee.md`). **Libre** : rien de visible à corriger ; les 40 avertissements `KHR_texture_transform` en console sont sans effet (jeu d'UV 0).

## À-coups par biome et voitures du trafic (agent 9, 29 déc.)
Libre, palier `high`, 25 s en roulant après un départ forcé (`?at=`) : taïga, désert et neige ont 3 à 12 images > 50 ms, la jungle 19 à 27. Les gels de 1 à 3 s tombent dans la première seconde de conduite.
Deux causes : construction des cellules (67 %, déjà étalée) et voitures du trafic, redécoupées à chaque apparition. `docs/requests/9-8-reserve-decoupe-vehicules.patch` mémorise la découpe : sur des pièces de test, 73 → 9 ms par voiture, résultat identique ; en jeu, la découpe passe de 8 % à 3 % du temps des à-coups. Le nombre d'images longues varie trop d'un lancement à l'autre pour chiffrer un gain en jeu.
Non mesurés : arrivée en ville et poursuite (pas trouvé comment les provoquer depuis un script).
