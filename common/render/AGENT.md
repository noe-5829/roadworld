# Mission 3 — Rendu et optimisation (`common/render/`)

Import unique : `import { … } from '../../common/render/index.js'`. Contrat : §7. Démo : `common/sky/demo/` (touche C : trois caméras ; `?nowarm=1` pour voir la pause sans préchauffage).
Contrôlé avec le vrai Three r128 sous Node : lots d'instances (échange, couleurs, plein), fusion (sommets, normales, repère relatif), LOD (hystérésis), pertinence (devant/derrière/côté/vue de dessus), calage des ombres (jamais hors grille de texels).

## `createStreamer(ctx, { cell, build, loadRadius?, unloadRadius?, backFactor?, parent?, place?, maxQueue?, onLoad?, onUnload? })`
`update(camPos, camForward)` à chaque pas (positions en **scène**) ; `clear()`, `cellAt(x,z)`, `forEachLoaded(fn)`, `refresh()`, `dispose()`, `stats {loaded, visible, asleep, pending, built, freed}`.
- `build(cx, cz)` renvoie un `Object3D`, une `Promise`, ou un **générateur** (`function*` avec `yield`, `return objet`) découpé en tranches ≤ 1 ms. Origine locale = coin de la cellule en coordonnées monde ; le streamer place l'objet (origine flottante : `world:rebase` géré, hypothèse monde = scène + décalage, lu par `ctx.origin.toWorld(0,0)`).
- Rayon devant = `loadRadius` (défaut 90 % de `tier.viewDistance`), derrière = `backFactor` (0,4) ×. Construction via `ctx.perf.schedule`, les plus utiles d'abord (proches et devant). Cellules hors vue : **veille** (retirées de la scène, réveil instantané) ; libérées au-delà de `unloadRadius` (1,6 × `loadRadius`). Hystérésis 18 %. Rien n'est recalculé tant que la caméra a bougé de < 0,15 cellule et tourné de < 3,5°.
- Libération : géométries seulement ; marquer `geometry.userData.shared = true` pour les géométries réutilisées ; matériaux partagés jamais libérés (`disposeMaterials` pour forcer).
- Mesuré sous Node (faux contexte) : portée visible 177 m devant / 73 m derrière (cell 50, R 180) ; un demi-tour ne reconstruit rien ; le générateur est avancé par tranches.
- Mesuré dans le navigateur (démo, palier low, ~2 000 m de conduite) : le nombre de géométries se **stabilise** (286, pas de fuite), ≈ 74 cellules en scène, **aucun programme compilé** en route.
- Coût de `update` : rien tant que la caméra n'a pas bougé de 0,15 cellule ni tourné de 3,5° ; sinon un balayage de (2n+1)² cellules (≈ 530 à 1 100 selon palier et taille de cellule) → choisir `cell` de 48 à 128 m.

## `createRelevance(ctx, opts?)` → `isRelevant(position, radius)`, `isRelevantXZ(x, z, radius)` (sans allocation), `weight(position, radius)`
Cône du champ de la caméra **active** + marge latérale (12 m) + rayon de sécurité autour (22 m). Vue de dessus / orthographique : disque autour du point visé, taille de l'écran. `radius` = distance maximale d'intérêt (défaut ½ distance de vue).

## `warmCameraModes(ctx, cameras, objects?, opts?)` → `Promise`
À `await` derrière l'écran de chargement. `cameras` : caméras ou `{ camera, enter?(), leave?() }`. `objects` : objets à préparer ; **cachés, ils sont rendus visibles le temps du préchauffage puis remis tels quels** (`reveal:false` pour l'empêcher), donc un habitacle caché n'a pas besoin de `enter/leave`. Dessine la vraie scène (mêmes lumières/brouillard/ombres → mêmes programmes) dans une cible 16×16, culling coupé, une fois par caméra ; initialise les textures. L'encodage de la cible est celui de l'écran (sinon les programmes seraient différents en r128).
**Mesuré** (démo, trois caméras dont une vue intérieure avec habitacle caché en matériaux Phong/transparent) :
| | passage en vue intérieure |
|---|---|
| avec préchauffage | +0 programme · rendu le plus long 8 ms |
| `?nowarm=1` (sans) | **+2 programmes · un rendu de 882 ms** (la pause de la v17) |

## Outils d'économie
- `createInstanceBatch(geo, mat, max, opts)` : `add / set / setColor / remove / clear / commit` (plage modifiée seulement), couleur par instance (tampon créé d'avance : Three r128 le dimensionne sur `mesh.count`, ne pas le créer après `count = 0`). `frustumCulled=false` : un batch par cellule du streamer.
- `mergeStatic(meshes, { relativeTo, castShadow, dispose })` : un mesh par matériau (position, normales, uv, couleurs de sommets).
- `createLod(levels, { hysteresis, bias })` : `[{object, distance}]`, `object:null` = coupé au loin ; hystérésis 8 %.
- `createObjectPool(factory, size, { onGet, onRelease, max, track })` : `get, release, prewarm, releaseAll, forEachActive`.
- `createSpatialGrid(cell)` : `insert, update, remove, query(x,z,r,out), forEachInRadius, nearest` (vérifié = force brute sous Node).
- `disposeObject(obj, { materials })`.
