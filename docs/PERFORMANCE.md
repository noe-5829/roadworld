# Performance — l'optimisation qui ne se voit pas

Noé : « il faut un maximum d'optimisation qui ne se voit pas au gameplay, qui consomme moins de batterie et de performance, sans perdre d'expérience de jeu ». Les vrais studios ont des équipes ; nous, nous sommes des IA qui écrivent du JavaScript dans un navigateur : **donc chaque choix d'architecture doit être économe dès le départ**.

## Cibles
- **60 images/s à 1080p** sur MacBook Air M1 et sur PC portable à carte graphique intégrée (Intel Iris/UHD, AMD Vega). Jamais de pause visible (> 50 ms) en jeu.
- Batterie raisonnable : rendu **suspendu** quand l'onglet est caché, résolution adaptative, pas de travail inutile.
- Budget par image (palier `high`) : **≤ 350 appels de rendu**, **≤ 1,2 M de triangles visibles**, **≤ 3 ms** de travaux planifiés, **0 allocation** dans les boucles chaudes (pas de `new Vector3()` par image).
- Mémoire : textures ≤ 1024² (sauf ciel), un véhicule ≤ 20 000 triangles, ≤ 2 matériaux.
- Chargement : écran de chargement avec progression ; tout ce qui sera vu est **préparé avant** (pas de bégaiement au premier affichage). **Budget : 10 s au plus avant de pouvoir jouer** (décision de Noé du 6 décembre, `DIRECTION.md`) : on voit loin sans tout charger, le reste arrive par morceaux en jouant (`world.prebuild` s'arrête à 8 s). Mesures du testeur du 6 décembre : tous les jeux prêts en moins de 4 s en rendu logiciel (`tools/results/notes.md`).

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
