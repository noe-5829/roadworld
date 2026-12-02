# Mission 3 — CIEL, LUMIÈRE ET OPTIMISATION INVISIBLE

**Tu es l'agent 3 sur 7.** Tu possèdes : `common/sky/`, `common/render/`, `docs/PERFORMANCE.md`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/PERFORMANCE.md` (**ta bible**), `docs/CONTRACT.md` §6–7, `docs/DESIGN.md` §4–5.

## But
Deux choses : (1) un **ciel et un soleil vraiment magnifiques** (Noé : « il y a vraiment un truc à faire avec le soleil, le ciel… j'aimerais que ce soit magnifique »), jour comme nuit ; (2) l'**optimisation qui ne se voit pas** : ne montrer/charger que ce qui est vu, sans pause, pour consommer moins de batterie et de GPU sans rien perdre au gameplay.

## Livrables — Ciel (`common/sky/`)
1. `createSky(ctx, opts)` **complet**, API du contrat §6 (n'en change aucun nom). Deux styles :
   - `'realistic'` (Libre, Goofy) : dôme de ciel à dégradé physiquement plausible (zénith → horizon, halo autour du soleil), **disque solaire + halo** (sprite à dégradé radial), **lune + étoiles** la nuit, **nuages** (couche en billboards ou dôme à bruit, très peu coûteux, qui dérivent), **aube/crépuscule** riches (orangés, roses discrets, jamais de violet criard), brouillard dont la couleur suit l'heure, lumière hémisphérique + directionnelle cohérentes.
   - `'flat'` (Arcade) : ciel à aplats, soleil bas, **longues ombres plates**, nuages en cubes simples ou absents.
2. **Cycle jour/nuit** : `dayLengthSec`, `startHour`, courbe réglable (`plan` : liste de points `{hour, …}`) pour reproduire la règle de Noé — *journée courte, nuit qui tombe lentement* (voir `legacy-v17/11-sky.js`, `DAY_PLAN` 1000 s) ; `daylight` (0..1) ; événement `sky:phase`.
3. **Ombres** : une seule lumière qui ombre, carte 1024–2048 selon `ctx.perf.tier`, **caméra d'ombre qui suit** le joueur par pas (pas de scintillement), distance limitée ; option « ombres 1 image sur 2 ».
4. `follow(position)` : le ciel et la lumière suivent la caméra (le ciel n'est jamais « rattrapé »), compatible origine flottante.
5. Mesures : coût en appels de rendu et en triangles écrit dans ton `AGENT.md` (cible : ciel complet ≤ 6 appels).

## Livrables — Rendu et optimisation (`common/render/`)
6. **`createStreamer`** (API contrat §7) : grille de cellules autour de la caméra ; rayon de chargement **plus grand devant que derrière** (poids selon la direction de la caméra) ; construction des cellules via `ctx.perf.schedule` (≤ 3 ms/image) ; cellules hors vue mises en **veille** (retirées de la scène, pas détruites) puis libérées au-delà de `unloadRadius` ; hystérésis (pas de clignotement) ; lit `ctx.perf.tier.viewDistance`.
7. **Direction de caméra** : `createRelevance(ctx)` → `isRelevant(position, radius)` (devant la caméra + marge latérale + petit rayon derrière, selon la caméra active) pour que les jeux n'actualisent/simulent que les entités utiles (monstres, trafic, piétons, arbres).
8. **Préchauffage** : `warmCameraModes(ctx, cameras, objects)` — précompile les matériaux et envoie textures/géométries au GPU pour **toutes** les caméras (intérieur, arrière, avant, isométrique) **derrière l'écran de chargement**, afin qu'un changement de vue ne produise **aucune pause** (la v17 avait ~3 s de blocage).
9. **Outils d'économie** : `createInstanceBatch(geometry, material, max)` (instances avec couleurs par instance, mise à jour par lots), `mergeStatic(meshes)` (fusion de géométries statiques par zone), `createLod(levels)` (distance), `createObjectPool` (déjà au contrat ; finalise), `createSpatialGrid(cell)` (recherche d'entités proches sans balayer toute la liste).
10. **`docs/PERFORMANCE.md`** : tu en es propriétaire. Affine les budgets avec tes mesures, ajoute une section « recettes » avec du code court pour chaque technique.

## Dépend de
`core` (`ctx.perf`, `ctx.events`, `ctx.loader.warm`) — utilise le stub v0 en attendant.

## Entrées fournies (`inputs/`)
`legacy-v17/` : `11-sky.js` (ciel et cycle), `10-rendering.js`, `22-chunks.js` (chunks, végétation instanciée), `20-terrain-shader.js`, `51-particles.js` ; `repo/docs/reference/smashy/` (ambiance de ciel : captures d'un jeu de référence — étude seulement).

## Pièges
- Pas de `new` dans les boucles chaudes ; pas de lumières dynamiques multiples ; pas de grand additif plein écran qui se dilate (utilise des sprites à dégradé radial) ; sprites `fog:false`.
- Couleurs : respecte la règle de couleurs du noyau (Three r128 traite les hex bruts comme linéaires).
- Le ciel ne doit **jamais** couper à la distance de vue.

## Fini quand
Le jeu modèle (`games/_template`) affiche un ciel complet avec cycle jour/nuit réglable en un seul coup d'œil, `createStreamer` charge/décharge une grille de démonstration sans à-coup, `warmCameraModes` est documenté et utilisable ; `AGENT.md`, `PERFORMANCE.md` et `LIVRAISON.md` à jour.
