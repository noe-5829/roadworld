# Contrat des modules (API_VERSION 1.1.0)

Ce document fait loi. Les `index.js` de `common/*` en sont l'incarnation (les versions finales sont livrées ; les ébauches v0 ont disparu). Une mission peut **ajouter** des fonctions ou des options (rétro-compatible) en les documentant dans la section du module concerné **de son propre `AGENT.md`**, et en le signalant au chef. Elle ne **supprime ni ne renomme** rien. Changement cassant : demande au chef (`docs/requests/`).

Conventions : mètres, secondes, radians, Y haut, avant = −Z. Noms d'événements `domaine:verbe`. Aucun module ne touche à `window` (sauf `THREE` en lecture).

## 1. Le contexte `ctx` (créé par le noyau, passé à `game.init(ctx)` et aux `createXxx(ctx, …)`)
| Champ | Type | Rôle |
|---|---|---|
| `THREE` | namespace | Three.js r128 |
| `renderer` `scene` `camera` `canvas` `container` | objets Three / DOM | un seul renderer ; `ctx.setCamera(cam)` pour remplacer la caméra |
| `events` | `EventBus` | `on(nom, fn) → off()`, `off`, `emit(nom, payload)` |
| `settings` | Réglages | `get(k)`, `set(k, v)`, `all()`, `reset()` — communs aux 3 jeux |
| `save` | Sauvegarde du jeu | `get(k, défaut)`, `has`, `set`, `update(k, fn, défaut)`, `flush`, `export()`, `import(json)`, `restoreBackup()`, `status()`, `clear` |
| `input` | Entrées | voir §3 |
| `loader` | Chargeur | voir §9 |
| `perf` | Performances | voir §7 |
| `ui` | Interface | voir §5 |
| `origin` | Origine flottante | `update(x, z)` ; `toScene(x, z) → {x,z}` ; événement `world:rebase` (ajouté par la mission 1) |
| `time` | `{now, dt, scale}` | temps de simulation (pas fixe 1/60) |
| `paused` `pause()` `resume()` `quitToMenu()` | — | pause = fige `update`, ouvre le menu pause |
| `audio` | Audio (muet) | **Son désactivé** : `play`, `engine`, `music`, `stopMusic`, `unlock` ne font rien. `beep(freq, dur)` existe (depuis la 1.2.0) et renvoie `false` : muet comme le reste |
| `log(...)` | — | journal préfixé |
| `origin` `color(hex)` `gpu` `debug` `apiVersion` | — | origine flottante, couleurs, GPU détecté, `?debug`, version du contrat |
| `game` | définition | le `defineGame` en cours |
| `setCamera(cam)` `requestRender()` | — | changer de caméra ; redessiner pendant la pause |

## 2. Définition d'un jeu (`games/<id>/game.js`)
```js
import { defineGame } from '../../common/core/index.js';
export default defineGame({
  id: 'libre', title: 'Libre',
  assets: ['vehicles/sedan', 'nature/pine'],     // ids du manifeste, chargés derrière l'écran de chargement
  bindings: { accelerate: ['z','ArrowUp'], … },  // actions (voir §3)
  saveSchema: 1, saveMigrations: { 2: (old) => nouveau },
  legacySave: [{ key, into, raw }],             // reprise d'anciennes clés (facultatif)
  register(ctx) {},                             // enregistre les manifestes avant le chargement des `assets`
  init(ctx) {}, start() {}, update(dt) {}, render(alpha) {},   // dt = 1/60 constant
});
```
Ordre : `register` → `assets` → `init` → `start`. `update` n'est jamais appelé en pause. Pas de `requestAnimationFrame` dans un jeu.

## 3. Entrées (`ctx.input`)
Actions standard (réutilise ces noms quand ils conviennent) : `accelerate brake left right handbrake nitro camera interact pause fire jump up down map`. Un jeu peut en ajouter.
`bind({action:[touches]})`, `rebind(action, touches)`, `resetBindings(action?)`, `down(action)`, `pressed(action)` (front montant depuis la dernière étape), `axis(negAction, posAction)`, `analog(action)`, `listen(cb)`, `describe()`, `lockPointer()`, `unlockPointer()`, `pointerLocked`, `gamepadConnected`, `mouse {x,y,dx,dy,buttons}`.
Touches = `event.key` ; lettres en minuscule. **Obligatoire dans les trois jeux, à pied comme en voiture : Z Q S D et les flèches** (Z/↑ avancer, S/↓ freiner puis reculer, Q/← et D/→ tourner). Les alias QWERTY (`w`, `a`) sont facultatifs. Un jeu ne lit pas le clavier à côté de `ctx.input` pour ces actions. Les touches personnalisées sont stockées dans `settings.keybinds[jeu][action]`. La manette et les libellés français ne connaissent que les noms standard (`handbrake`, pas un synonyme).
**Interagir / descendre : touche F dans Libre et Goofy** (action `interact`). Arcade, indépendant, garde E (et F pour tirer).

## 4. Sauvegarde et réglages
Sauvegarde : **une seule par jeu**, clé `roadworld.<jeu>` `{v, data}`, avec copie de secours `roadworld.<jeu>.bak` ; migrations par version ; écriture différée 2 s + `pagehide` + onglet caché. Réglages communs : `roadworld.settings.v1` : `quality ('auto'|'low'|'medium'|'high')`, `resolutionScale`, `fpsCap (30|60|0)`, `showFps`, `reducedMotion`, `language`, `keybinds` (plus de réglage de volume). **Jamais** d'accès direct à `localStorage` hors du noyau. Export/import de sauvegarde en fichier : boutons dans les réglages (mission 2) appelant `ctx.save.export()/import()`.

## 5. Interface (`ctx.ui`, mission 2)
```
ui.hud.mount(layoutId)        // 'arcade' | 'libre' | 'goofy' | 'minimal'
ui.hud.set(clé, valeur)       // score, cash, timer, wanted (0–6), health (0–1), speed, ammo, slots[], minimap(canvas|fn), action {icon, onPress}
ui.hud.unmount()
ui.pause.open() / close()     // menu pause : Reprendre · Réglages · Commandes · Quitter vers le menu
ui.loading.show(titre) / progress(0–1) / hide()
ui.toast(texte, { kind: 'info'|'good'|'bad', duration })
ui.banknote(fromPx:{x,y}, montant)   // billets qui s'envolent vers le compteur d'argent
ui.modal({ title, body, actions:[{label, kind, onPress}] })
ui.gameOver({ title, rows:[{label,value}], actions:[…] })
```
Ajouts livrés (détail dans `common/ui/AGENT.md`) :
```
ui.hud.set : nitro, hint, biome, counters, help ; ui.hud.photo(on?) ; ui.hud.panel(on?)
ui.card.show({ items, index, onSelect, onBack })
ui.garage.show({ items, index, stage, cash, onSelect, onPaint, onUpgrade, onPlay, onBack })
ui.settings.open(onClose?) ; ui.settings.addHiddenEntry({ label, onOpen }) ; ui.controls.open()
exports de common/ui : createUI, icon(nom), iconNames, PALETTE
```
Thème par jeu : attribut `data-theme="arcade|libre|goofy"` sur `<body>`, qui ne change QUE des variables CSS de `tokens.css`.

## 6. Ciel (`createSky(ctx, opts)`, mission 3)
Options et retours étendus, météo `sky.weather` (8 états) : voir `common/sky/AGENT.md`.

`opts : { style:'realistic'|'flat', dayLengthSec, startHour, stars, clouds, shadows }` → `{ group, sun, hemi, sunDir, daylight(0..1), hour, setTime(h), update(dt), follow(pos), dispose() }`. Le module possède la lumière directionnelle, l'hémisphérique, le brouillard et la couleur de fond. Événement `sky:phase {phase}` (`dawn|day|dusk|night`). Le jeu appelle `update(dt)` à chaque pas et `follow(position)` avec la position (scène) de la caméra ou du joueur.

## 7. Rendu et performances (mission 1 pour `ctx.perf`, mission 3 pour `render`)
`ctx.perf` : `quality`, `tier {pixelRatio, shadowMapSize, shadowDistance, viewDistance, density, particles, maxCars, maxPeople}`, `budget`, `stats {fps, frameMs, drawCalls, triangles}`, `setQuality(q)`, `schedule(fn, priorité)` (travaux lourds découpés, ≤ 3 ms/image), événement `perf:quality`.
`common/render` : `createStreamer(ctx, { cell, build(cx,cz) → Object3D|Promise, loadRadius, unloadRadius })` → `{ update(camPos, camForward), clear(), stats }` ; `warmCameraModes(ctx, cameras, objects)` ; `createObjectPool(factory, size)`. Aussi exportés : `createRelevance`, `createInstanceBatch`, `mergeStatic`, `createLod`, `createSpatialGrid`, `disposeObject`. Les `tier.*` dictent les densités : **tout jeu lit `ctx.perf.tier`** pour dimensionner végétation, trafic, particules, distance de vue.

## 8. Véhicules, personnages, effets (mission 4)
```js
createVehicle(ctx, { model, style:'lowpoly'|'voxel', color, physics:'arcade'|'realistic'|'goofy', hp })
→ { group, state:{x,z,y,yaw,speed,…}, hp, maxHp,
    step(dt, {throttle:-1..1, steer:-1..1, brake:0..1, handbrake, nitro}),
    damage({point, normal, impulse}), repair(n), explode(), dispose() }
createPerson(ctx, { look:'civil'|'cop'|'swat'|'player'|…, style:'lowpoly'|'voxel', color })
→ { group, play('idle'|'walk'|'run'|'jump'|'fall'|'shoot'|'dead'), update(dt), dispose() }
createFx(ctx) → { update(dt), explosion(pos, power), sparks(pos, normal, n), debris(pos, palette, n), flame(obj, offset, size)→{stop()}, smoke(pos, size), dispose() }
```
Événements : `vehicle:crash {vehicle, impulse, point}`, `vehicle:destroyed {vehicle}`, `person:dead {person, cause}`. La collision monde/objets reste côté jeu (le jeu fournit la hauteur du sol et les obstacles à `step` via `vehicle.world = { groundAt(x,z), blocked(x,z,r) }`). `vehicle.world.surface(x,z)` est facultatif : il renvoie la nature du sol (`'road'|'grass'|'sand'|'snow'|'water'…`) et règle l'adhérence ; `common/world` le fournit (§10 ter). **Règle absolue** : pas de fumée qui vient vers la caméra (voir mission 4).

## 9. Ressources
Manifeste = objet `{ 'module/nom': { type:'gltf'|'texture'|'json'|'audio', url:'…' } }`, URL relative au fichier qui l'enregistre (`loader.register(manifest, import.meta.url)`). Un module qui charge des fichiers les déclare dans son `manifest.js` ; le nom `manifest.js` est réservé à cet usage (`common/world/manifest.js` le fait depuis le 7 décembre ; `games/goofy/manifest.js` est une liste de scripts : REVUE C10). `loader.gltf(id)` renvoie une copie ; `loader.warm(object3D, camera)` précompile avant affichage. Format de modèle : **GLB** de préférence, ≤ 20 000 triangles par véhicule, ≤ 2 matériaux, textures ≤ 1024². Uniquement des fichiers du dépôt (hors connexion).

## 10. Événements (liste officielle)
| Événement | Charge utile | Émis par |
|---|---|---|
| `game:start` `game:pause` `game:resume` `game:quit` | `{id}` ou rien | noyau |
| `core:resize` | `{width,height}` | noyau |
| `settings:change` | `{key,value}` | réglages |
| `perf:quality` | `{quality,tier}` | perf |
| `world:rebase` | `{dx,dz}` | origine flottante |
| `sky:phase` | `{phase}` | ciel |
| `sky:weather` `sky:lightning` `sky:thunder` | voir `common/sky/AGENT.md` | ciel |
| `core:contextlost` `core:contextrestored` | rien | noyau |
| `vehicle:crash` `vehicle:destroyed` | voir §8 | véhicules |
| `person:dead` | `{person,cause}` | personnages |
| `stunts:jump` `stunts:land` `stunts:trick` `stunts:distance` `stunts:money` | voir § 10 quinquies | cascades (si le jeu donne `events: ctx.events` au tracker) |
Les événements **propres à un jeu** sont préfixés par l'id du jeu : `arcade:wanted`, `goofy:boss`, `libre:easteregg`.

## 10 bis. Ajouts v1.1 (rétro-compatibles, tous livrés)
- Mission 1 : `ctx.audio` (muet), `ctx.origin`, `color(hex)`, `input.describe()`, `input.lockPointer()`, `settings.fpsCap`, incrustation F3.
- Mission 2 : `ui.card`, `ui.garage`, `ui.settings`, thèmes `data-theme`.
- Mission 3 : `createRelevance`, `createInstanceBatch`, `mergeStatic`, `createLod`, `createSpatialGrid`, `disposeObject`.
- Mission 4 : voir « Ajouts de la mission 4 au §8 » plus bas.

## 10 ter. Monde commun (`common/world`, mission 5 : ajout rétro-compatible de la 1.2.0, utilisé par Libre ; Goofy doit l'adopter)
La carte partagée de Libre et de Goofy (relief, climat et 10 biomes portés de Goofy, `relief.js` ; routes, villages et modèles Kenney de Libre) : relief infini, eau, routes, villages et villes, bâtiments, végétation, décor, collisions, chargement par morceaux de 128 m. **Aucune règle de jeu** (ni argent, ni score, ni easter egg) ; Arcade a son propre monde (`games/arcade/world/`). Les jeux n'importent que `common/world/index.js`. Source de vérité : le code (`index.js`, JSDoc) et `common/world/AGENT.md` ; la proposition d'origine (`docs/requests/5-monde-commun.md`) n'a pas reçu de réponse du chef. Version du contrat : le code dit toujours 1.1.0 ; la mise à 1.2.0 revient au chef (`docs/requests/9-chef-contrat-monde.md`).
```js
import { createWorld } from '../../common/world/index.js';
const world = createWorld(ctx, {
  seed: 0,                         // 0 = la carte de référence (celle de Goofy) ; état global du module : une seule carte par page
  quality: 'max',                  // 'max' | 'standard' | 'light' (vocabulaire du monde, distinct de ctx.perf.quality 'low|medium|high')
  features: { ramps, pads, villages, sites, vegetation, water },   // tous vrais par défaut
  hooks: { decorate(env, h) {} },  // le jeu dessine ses monuments dans la cellule (env : maillage, colliders, exclusions ; h(i, j) : hauteur)
});
await world.load(onProgress);      // modèles GLB une fois ; un échec laisse les modèles en code
await world.prebuild(x, z, rayon, onProgress, budgetMs = 8000);   // derrière l'écran de chargement ; s'arrête à son budget de temps, le reste arrive en jouant
world.update(camPos, forward, dt, time, daylight);   // à chaque pas
world.groundAt(x, z, y?) · world.push(x, z, y, r) → { x, z, nx, nz, hit } · world.padAt(x, z) · world.heightAt · world.biomeOf · world.biomeName(x, z)
world.vehicleWorld({ solid: true }) → { groundAt, blocked(x,z,r,alt) → {nx,nz}|false, surface(x,z) }   // pour createVehicle
world.surface(x, z) → 'road' | 'water' | 'snow' | 'sand' | 'grass'   // 'road' sur les routes et dans les villes ; même réponse que vehicleWorld().surface
world.setThin(k)                   // 0,25..1 : moins d'objets dans les nouvelles cellules si le jeu rame
world.quality · world.config
```
(`world.streamer` et `world.farStreamer`, `colliders`, `water`, `state`, `models`, `materials` sont visibles sur l'objet mais internes : ne pas s'en servir.)
Niveaux de qualité (`QUALITY`) : `max` (relief 32×32 par cellule, végétation 100 %, vue ×1), `standard` (16×16, 70 %, ×0,8), `light` (12×12, 40 %, ×0,6). Deux anneaux de cellules de 128 m : tout le détail autour de la voiture (`max(140, min(420, 0,55 × viewDistance × vue))` m), puis, jusqu'à 0,95 × `viewDistance`, un relief grossier 8×8 sans objets ni collisions (`farStreamer`). `ctx.perf.tier.viewDistance` fixe la portée.
Exports pour les jeux : `SEA, CELL, BIOME_FR, S, WARP, LANE_HALF, HWY_HALF, halfWidth, isHwy, roadX, roadZ, roadTangent, nearestRoad, roadAllowed, roadFeatures, settlementAt, settlementNear, settlementWeight, heightAt, biomeOf, biomeAt, normalAt, QUALITY`, bruit `hash2, noise2, fbm, rng`, outils de maillage `MeshBuilder, template, box, cyl, blob, gable, wedge, lin, mix, shade`.
Limites connues : `ctx.origin` n'est pas utilisé (coordonnées absolues : REVUE C12) ; les trois qualités ont été vues à l'écran par l'Agent 1 (`common/world/AGENT.md`), pas encore par le testeur.

## 10 quater. Autres ajouts de la 1.2.0 (rétro-compatibles)
- **Noyau** : `createSave(gameId, schema?, migrations?, opts?)` et `createSettings(events)` sont exportés par `common/core/index.js`, pour le menu principal et les pages annexes (comme `games/goofy/cheats.html`). Un jeu n'en a pas besoin : il reçoit `ctx.save` et `ctx.settings`. Une page annexe passe par `common/core/index.js`, jamais par `common/core/save.js` (`check-imports` le vérifie, pages HTML comprises).
- **Audio** : `ctx.audio.beep(freq?, dur?, opts?)` existe et renvoie `false` (§1).
- **Interface** : `createPanelCycle({ first, second }, { initial?, onChange? })` (`common/ui`) fait tourner deux panneaux sur une même touche : `both → first → second → none`. `next()` passe à l'état suivant et le renvoie, `set(état)` l'impose, `state()` le lit, `PANEL_STATES` liste les états. Le composant ne lit aucune touche : le jeu déclare l'action et appelle `next()`. Première utilisation prévue : touche H de Goofy.
- **Interface** (suite) : `createTitleScreen({ logo, tagline, buttons, footer, size })` (`common/ui/title.js` ; `size: 'large'` pour un accueil plein écran) : l'écran-titre commun ; `icon(nom)` et `iconNames` (pictogrammes) ; `PALETTE` (peintures du garage). Aucun jeu ne branche encore l'écran-titre commun. Détails : `common/ui/AGENT.md`.
- **Sauvegarde** : reprise d'anciennes clés clé par clé et « Effacer la partie » complet (§ Précisions, `legacySave`).

## 10 quinquies. Créatures et cascades (ajoutées dans la 1.3.0)
Deux modules indépendants des jeux, construits en code : **aucun son, aucun fichier à charger, aucun réseau**. Les jeux n'importent que leur `index.js`. Libre les branche : les animaux (`games/libre/wildlife/index.js`, jamais de monstres) et les cascades (`games/libre/drive/car.js`, préréglage `libre`, argent versé par l'événement `money`). Goofy et Arcade ne les branchent pas encore (vague B). Détails, tableaux et réglages : `common/creatures/AGENT.md` et `common/stunts/AGENT.md`.
```js
// common/creatures (mission 11, Agent 7) : sans dépendance, pas même au noyau
import { createCreature, listCreatures, spawnForBiome, planSpawn, createBiomeTracker, monsterChance, spiderChance, resolveBiome, resolveType } from '../../common/creatures/index.js';
const c = createCreature('deer', { style: 'lowpoly', variant: 0 });   // style : 'lowpoly' (Libre, Goofy) | 'voxel' (Arcade) ; type par id, nom français ou alias
scene.add(c.group); c.face(dx, dz); c.play('walk');                    // l'avant du modèle est −Z ; 'idle' | 'walk' | 'run' | { speed }
c.update(dt);                                                          // le JEU déplace le groupe
listCreatures({ biome: 'taiga', kind: 'animal' });                     // biomes : taiga, birch, desert, plains, mountain, city (BIOME_IDS)

// common/stunts (mission 12, Agent 9) : dépend de common/vehicles (état) et common/ui (HUD) ; stunts.css est précaché
import { createStuntTracker, createAirControl, createStuntHud } from '../../common/stunts/index.js';
const tracker = createStuntTracker(vehicle, { config: 'goofy', events: ctx.events });   // 'libre' | 'goofy' | 'arcade' | { preset, … }
tracker.on('money', ({ amount }) => { /* le jeu encaisse */ });         // aussi 'jump', 'trick', 'land', 'distance' ; relayés en « stunts:jump »… sur ctx.events
// par pas, dans cet ordre : vehicle.step(dt, air.filter(controls)) → air.update(dt, controls) → tracker.update(dt)
```
Le tracker suit `world:rebase` tout seul quand on lui donne `events: ctx.events`. Il lit seulement `vehicle.state` et `vehicle.group.quaternion` ; la distance de route demande `world.surface()` (§ 10 ter). Aucune règle de jeu dans ces modules : l'argent, le score et la sauvegarde restent aux jeux.

**Événements des cascades** (`tracker.on(nom, fn)` ; relayés en `stunts:<nom>` sur `ctx.events` si `events` est donné ; angles en degrés, longueurs en mètres, durées en secondes, argent en $ entiers) :
| Événement | Quand | Charge utile |
|---|---|---|
| `jump` | décollage confirmé (0,18 s en l'air : une bosse ne compte pas) | `{ x, z, y, speed, vy }` |
| `trick` | trick validé en l'air (`pending: true`) ou au sol (`twoWheels`, `perfectLanding`) | `{ type, name, label, count, degrees, dir, points, total, combo, pending, landing?, money? }` ; `type` : `barrelRoll` `backflip` `frontflip` `spin` `twoWheels` `perfectLanding` |
| `land` | atterrissage d'un saut confirmé | `{ distance, airTime, height, impact, tilt, clean, bail, perfect, counted, tricks[], trickPoints, combo, comboMult, farm, jumpMoney, trickMoney, money, record{distance,airTime,height,trickScore}, from{x,z}, x, z }` (`distance` = longueur du saut ; `bail` = raté, retombé sur le toit ou le nez) |
| `distance` | tous les `distance.step` mètres de route | `{ delta, road, all, money }` |
| `money` | à chaque versement : **c'est lui que le jeu branche sur son argent** | `{ amount, source: 'jump' \| 'trick' \| 'distance', total }` |

`tracker.update(dt)` renvoie l'argent versé pendant le pas, `tracker.lastJump` le dernier `land`, `tracker.stats` les totaux. Préréglages `libre`, `goofy`, `arcade` (`STUNT_PRESETS`) ; la distance de route compte seulement `surface(x, z) === 'road'`. Mode d'emploi complet : `common/stunts/AGENT.md`.

## 11. Ajouter à ce contrat
Écris une demande `docs/requests/<de>-<vers>-<sujet>.md` (qui, quoi, pourquoi, proposition d'API). Le chef tranche, met à jour ce fichier, `API_VERSION` et `docs/CONTRACT-CHANGELOG.md`.


## Précisions de la version 1.1.0 (3 décembre 2026)
- **Origine flottante** : `monde = scène + décalage` ; `ctx.origin.x/.z` = le décalage, `origin.step` = 1000 m. `origin.update(x, z)` (position de scène) renvoie `true` s'il y a recentrage et émet `world:rebase {dx, dz}` = le vecteur à **soustraire** à toutes les positions de scène (objets Three et nombres gardés à part). Le noyau ne déplace rien lui-même. `toScene(x, z, out?)`, `toWorld(x, z, out?)`, `shift(objets, payload)`, `reset()`. Les jeux génèrent le terrain en coordonnées **monde** et placent avec `toScene`. *État au 6 décembre : ni `common/world/` ni Arcade ne l'appliquent encore (REVUE C12, C13) ; Libre en hérite.*
- **Couleurs** : voir `ARCHITECTURE.md` ; `color(hex)`, `setColor(cible, hex)`, `colorArray([...])`, `toScreenHex(couleur)`.
- **Cycle de vie** : pause automatique quand la fenêtre perd le focus ou que l'onglet est caché ; en pause le décor n'est redessiné que s'il change (`ctx.requestRender()`) puis une fois par seconde ; `settings.fpsCap` (30 / 60 / illimité) ; perte du contexte WebGL : événements `core:contextlost` et `core:contextrestored` ; paramètres d'URL `?debug`, `?quality=low|medium|high`, `?fps=1` ; touche F3 = incrustation ; `boot()` renvoie `null` si le jeu ne peut pas démarrer (un écran d'explication s'affiche). `ctx` gagne `audio`, `origin`, `color`, `gpu`, `debug`, `apiVersion`.
- **Entrées** : réassignation des touches mémorisée, manette, souris verrouillée, `ctx.input.describe()`.
- **Sauvegarde** : copie de secours, migrations, import validé ; une sauvegarde **par jeu** (export et import de fichier dans les réglages).
- **Son** : désactivé (décision de Noé) ; `ctx.audio` garde son API mais ne fait rien.
- **Texte long** : Pixelify Sans (Fredoka écartée, décision du chef) ; titres : Silkscreen.
- **Reprise d'une ancienne sauvegarde** : `defineGame({ legacySave: [{ key: 'route-infinie-v17', into: 'progress' }, { key: 'gabriel-img', into: 'gabriel', raw: true }] })`. Le noyau copie ces clés (JSON, ou texte brut avec `raw: true`) dans `ctx.save`, **clé par clé** : une clé n'est reprise que si la sauvegarde du jeu ne la contient pas déjà. La reprise n'a lieu qu'**une fois** (marqueur `roadworld.<jeu>.legacy`). `ctx.save.clear()` (« Effacer la partie ») efface la sauvegarde, sa copie de secours **et les anciennes clés déclarées**, puis empêche toute reprise ultérieure. *L'exemple ne vaut que pour le format : depuis le 6 décembre, Goofy repart de zéro (`DIRECTION.md`) et a retiré sa reprise le 7 décembre ; une reprise qui n'est pas déclarée dans `legacySave` survivrait à « Effacer la partie ».*

## Ajouts de la mission 4 au §8 (4 décembre 2026)
Détail complet : `common/vehicles/AGENT.md`, `common/people/AGENT.md`, `common/fx/AGENT.md`.
- **Véhicules** : `createVehicle(ctx, { model, style: 'lowpoly'|'voxel', color, physics: 'arcade'|'realistic'|'goofy', hp, detail, halos, world })` ; `controls { throttle (−1 = recule), steer, brake, handbrake, nitro, jump, fly, dash, lift, aim }` ; `vehicle.world = { groundAt(x,z), blocked(x,z,r,alt) }` ; `damage`, flammes sur le capot, explosion, épave, vue intérieure avec sapin, feux arrière toujours allumés ; 28 modèles (`listVehicles()`).
- **Événements** : `vehicle:crash`, `vehicle:destroyed`, `person:dead`.
- **Personnages** : `createPerson` (civil, cop, swat, player), `createCrowd(ctx, { max, style })`, `person.play('idle'|'walk'|'run'|'jump'|'fall'|'shoot'|'dead')`.
- **Effets** : `createFx(ctx)` (même instance par `ctx`) : `explosion`, `sparks`, `debris`, `flame`, `smoke`, `tireMark`, `scorch`, `setInteriorView`.
