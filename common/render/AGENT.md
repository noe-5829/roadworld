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

## Diagnostic : `inspectScene(THREE, scene, camera, { depth?, light? })` · `formatInspect(rapport, top?)` (v1.1)
D'où viennent les « appels » de `renderer.info` ? Compte, par groupe d'objets (enfants directs de la scène ; `depth: 2` pour descendre), ce que Three dessinerait dans la passe **principale** et dans la passe **d'ombres** (un caster visible dans le cadre de la lumière coûte un appel de plus), les triangles, les matériaux, et les meshes **instanciables** (même géométrie + même matériau, non instanciés). Outil de diagnostic, jamais appelé par les jeux. Vérifié : l'estimation de la passe principale égale `renderer.info.render.calls` ; avec ombres elle égale le p95 de `tools/smoke.py` (Libre 73, Goofy 224 contre 223 mesurés).
```js
import { inspectScene, formatInspect } from '../../common/render/index.js';
console.log(formatInspect(inspectScene(THREE, ctx.scene, ctx.camera, { depth: 1 })));   // ex. « 224 appels (principale 179 + ombres 45) · 302 k triangles … »
```

## `batchRigidMeshes(THREE, root, { cacheKey?, name?, minParts?, inflate?, filter? })` → `{ skinned[], stats {meshes, skinned}, restore(), dispose() }` (v1.1)
Fusionne les pièces **rigides animées** d'une hiérarchie (pattes, tête, queue d'un animal…) qui partagent un matériau en **un SkinnedMesh** : 1 appel de rendu (et 1 dans les ombres) au lieu de N, mêmes triangles. Les pièces d'origine restent dans la scène, **masquées**, et servent d'os : le code d'animation (position/rotation/échelle des pièces) ne change pas. À appeler après la construction, avant le premier rendu. `dispose()` libère les squelettes (une petite texture par lot) ; la géométrie fusionnée est partagée entre instances de même `cacheKey` (par défaut : mêmes géométries et poses de repos) et marquée `shared`.
- Convient : créatures, personnages, objets articulés. **Ne convient pas** : pièces qui se détachent ou se cachent une à une (dégâts de véhicule), pièces de matériaux différents animés séparément (un lot par matériau est créé, mais un matériau qui change à l'exécution n'est pas répercuté sur la variante `skinning`).
- Vérifié (Three r128, navigateur sans GPU) : 19 créatures en pleine animation, 75 510 sommets : **erreur de position maximale 2,3·10⁻⁷ m** avant et après animation (habillage CPU comparé aux transformations des pièces) ; appels réels 142 → 26 ; démo des créatures `smoke.py` **277 → 45 appels (p95)**, triangles inchangés (50 424), aucune erreur. Fusion de 19 créatures : 68 ms une seule fois.
- Les créatures n'ont pas le droit d'importer `render` (`OWNERS.md` : core, vehicles, fx) : l'appel doit venir du jeu, ou le chef ajoute `render` aux dépendances de `common/creatures/` (correctif prêt : `common/stunts/demo/patches/creatures-pieces-rigides.patch`).

## `createFarProxy(THREE, root, { distance?, hysteresis?, shadow?, filter? })` → `{ update(camera), refresh(), dispose(), far, mesh }` (v1.1)
Au-delà de `distance` (60 m par défaut), un objet articulé (voiture, passant, animal) est remplacé par **un seul mesh statique** : les couleurs des matériaux sont cuites en couleurs de sommet, aucune ombre (c'est l'économie principale), un matériau Lambert commun. Une voiture passe de 9 appels + 7 d'ombre à **1**. En deçà, les vraies pièces sont affichées ; elles ne sont que masquées au loin, donc toujours animées, et le retour est immédiat. Appeler `far.update(camera)` à chaque image (un calcul de distance) ; `refresh()` après un changement de peinture ou de dégâts ; `dispose()` à la suppression.
- Limites : le proxy garde la pose du moment de sa fabrication (roues, portières) ; verres transparents et feux cuits en couleur pleine ; ne pas l'utiliser si un autre code masque lui-même les pièces pendant que l'objet est loin ; fabrication ≈ 18 ms par voiture (une fois : à étaler au moment du lancement du trafic).
- Choix entre les deux outils : `batchRigidMeshes` garde tout le détail et l'animation de près (créatures : 7 → 1 appel) ; `createFarProxy` ne change rien de près et supprime presque tout de loin (voitures de trafic : plusieurs matériaux, donc peu de gain à fusionner de près). Ils se cumulent.
- Vérifié (démo des véhicules, 20 voitures clonées de 18 à 170 m, 6 au-delà de 60 m) : appels réels **190 → 101**, triangles 353 k → 258 k, aspect correct à distance. Intégration (`far.update(camera)` pour chaque voiture de trafic) à faire par l'Agent 8 ou par les jeux : **non faite**.

## Mesurer sur la vraie machine : `demo/mesure-m1.html` (v1.2)
Page autonome à ouvrir (via `LANCER.command` / `tools/serve.py`) dans le navigateur de jeu de Noé (Zen ou Helium), onglet au premier plan : choisir le jeu (ou « les trois »), la qualité (automatique, high, medium, low) et la durée, cliquer sur « Lancer ». Elle charge chaque jeu dans un cadre, appuie sur « Jouer », conduit seule (accélérateur tenu, petits virages) et mesure **images par seconde, temps par image (p50, p95, p99, max), part d'images à plus de 20 ms et de 33 ms, tâches longues, appels de rendu, triangles, mémoire JS, résolution réelle, GPU, nombre de cœurs, état de la batterie** (début et fin, si le navigateur le permet : absent de Safari et Firefox). Le résultat est un JSON à copier dans la conversation ; rien n'est envoyé nulle part. Faire deux séries, sur secteur puis sur batterie, pour voir l'effet de l'alimentation. Testée ici sans GPU (Arcade, 20 s : JSON complet, aucune erreur) : les chiffres de temps de cet environnement n'ont aucune valeur, ceux du Mac de Noé en auront.
