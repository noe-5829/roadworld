# Contrat des modules (API_VERSION 1.0.0)

Ce document fait loi. Les `index.js` de `common/*` en sont l'incarnation (les stubs v0 existent déjà : mêmes noms, mêmes signatures). Une mission peut **ajouter** des fonctions ou des options (rétro-compatible) en les documentant dans la section du module concerné **de son propre `AGENT.md`**, et en le signalant au chef. Elle ne **supprime ni ne renomme** rien. Changement cassant : demande au chef (`docs/requests/`).

Conventions : mètres, secondes, radians, Y haut, avant = −Z. Noms d'événements `domaine:verbe`. Aucun module ne touche à `window` (sauf `THREE` en lecture).

## 1. Le contexte `ctx` (créé par le noyau, passé à `game.init(ctx)` et aux `createXxx(ctx, …)`)
| Champ | Type | Rôle |
|---|---|---|
| `THREE` | namespace | Three.js r128 |
| `renderer` `scene` `camera` `canvas` `container` | objets Three / DOM | un seul renderer ; `ctx.setCamera(cam)` pour remplacer la caméra |
| `events` | `EventBus` | `on(nom, fn) → off()`, `off`, `emit(nom, payload)` |
| `settings` | Réglages | `get(k)`, `set(k, v)`, `all()`, `reset()` — communs aux 3 jeux |
| `save` | Sauvegarde du jeu | `get(k, défaut)`, `set`, `update(k, fn, défaut)`, `flush`, `export()`, `import(json)`, `clear` |
| `input` | Entrées | voir §3 |
| `loader` | Chargeur | voir §9 |
| `perf` | Performances | voir §7 |
| `ui` | Interface | voir §5 |
| `origin` | Origine flottante | `update(x, z)` ; `toScene(x, z) → {x,z}` ; événement `world:rebase` (ajouté par la mission 1) |
| `time` | `{now, dt, scale}` | temps de simulation (pas fixe 1/60) |
| `paused` `pause()` `resume()` `quitToMenu()` | — | pause = fige `update`, ouvre le menu pause |
| `audio` | Audio minimal | `play(id)`, `beep(freq, dur)`, volumes liés aux réglages (ajouté par la mission 1) |
| `log(...)` | — | journal préfixé |

## 2. Définition d'un jeu (`games/<id>/game.js`)
```js
import { defineGame } from '../../common/core/index.js';
export default defineGame({
  id: 'libre', title: 'Libre',
  assets: ['vehicles/sedan', 'nature/pine'],     // ids du manifeste, chargés derrière l'écran de chargement
  bindings: { accelerate: ['z','ArrowUp'], … },  // actions (voir §3)
  saveSchema: 1, saveMigrations: { 2: (old) => nouveau },
  init(ctx) {}, start() {}, update(dt) {}, render(alpha) {},   // dt = 1/60 constant
});
```
Ordre : `assets` → `init` → `start`. `update` n'est jamais appelé en pause. Pas de `requestAnimationFrame` dans un jeu.

## 3. Entrées (`ctx.input`)
Actions standard (réutilise ces noms quand ils conviennent) : `accelerate brake left right handbrake nitro camera interact pause fire jump up down map`. Un jeu peut en ajouter.
`bind({action:[touches]})`, `rebind(action, touches)`, `down(action)`, `pressed(action)` (front montant depuis la dernière étape), `axis(negAction, posAction)`, `mouse {x,y,dx,dy,buttons}`.
Touches = `event.key` ; lettres en minuscule (AZERTY ET QWERTY : donner `['z','w']`). Défaut du chef : **AZERTY d'abord** (Z avancer, Q/D tourner, S freiner). Les touches personnalisées sont stockées dans `settings.keybinds[jeu][action]`.

## 4. Sauvegarde et réglages
Sauvegarde : clé `roadworld.<jeu>` `{v, data}` ; migrations par version ; écriture différée 2 s + `pagehide`. Réglages : `roadworld.settings.v1` : `quality ('auto'|'low'|'medium'|'high')`, `resolutionScale`, `volume {master,music,sfx}`, `showFps`, `reducedMotion`, `language`, `keybinds`. **Jamais** d'accès direct à `localStorage` hors du noyau. Export/import de sauvegarde en fichier : boutons dans les réglages (mission 2) appelant `ctx.save.export()/import()`.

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
Thème par jeu : attribut `data-theme="arcade|libre|goofy"` sur `<body>`, qui ne change QUE des variables CSS de `tokens.css`.

## 6. Ciel (`createSky(ctx, opts)`, mission 3)
`opts : { style:'realistic'|'flat', dayLengthSec, startHour, stars, clouds, shadows }` → `{ group, sun, hemi, sunDir, daylight(0..1), hour, setTime(h), update(dt), follow(pos), dispose() }`. Le module possède la lumière directionnelle, l'hémisphérique, le brouillard et la couleur de fond. Événement `sky:phase {phase}` (`dawn|day|dusk|night`). Le jeu appelle `update(dt)` à chaque pas et `follow(position)` avec la position (scène) de la caméra ou du joueur.

## 7. Rendu et performances (mission 1 pour `ctx.perf`, mission 3 pour `render`)
`ctx.perf` : `quality`, `tier {pixelRatio, shadowMapSize, shadowDistance, viewDistance, density, particles, maxCars, maxPeople}`, `budget`, `stats {fps, frameMs, drawCalls, triangles}`, `setQuality(q)`, `schedule(fn, priorité)` (travaux lourds découpés, ≤ 3 ms/image), événement `perf:quality`.
`common/render` : `createStreamer(ctx, { cell, build(cx,cz) → Object3D|Promise, loadRadius, unloadRadius })` → `{ update(camPos, camForward), clear(), stats }` ; `warmCameraModes(ctx, cameras, objects)` ; `createObjectPool(factory, size)`. Les `tier.*` dictent les densités : **tout jeu lit `ctx.perf.tier`** pour dimensionner végétation, trafic, particules, distance de vue.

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
Événements : `vehicle:crash {vehicle, impulse, point}`, `vehicle:destroyed {vehicle}`, `person:dead {person, cause}`. La collision monde/objets reste côté jeu (le jeu fournit la hauteur du sol et les obstacles à `step` via `vehicle.world = { groundAt(x,z), blocked(x,z,r) }`). **Règle absolue** : pas de fumée qui vient vers la caméra (voir mission 4).

## 9. Ressources
Manifeste = objet `{ 'module/nom': { type:'gltf'|'texture'|'json', url:'…' } }`, URL relative au fichier qui l'enregistre (`loader.register(manifest, import.meta.url)`). Chaque module a un `manifest.js`. `loader.gltf(id)` renvoie une copie ; `loader.warm(object3D, camera)` précompile avant affichage. Format de modèle : **GLB** de préférence, ≤ 20 000 triangles par véhicule, ≤ 2 matériaux, textures ≤ 1024².

## 10. Événements (liste officielle)
| Événement | Charge utile | Émis par |
|---|---|---|
| `game:start` `game:pause` `game:resume` `game:quit` | `{id}` ou rien | noyau |
| `core:resize` | `{width,height}` | noyau |
| `settings:change` | `{key,value}` | réglages |
| `perf:quality` | `{quality,tier}` | perf |
| `world:rebase` | `{dx,dz}` | origine flottante |
| `sky:phase` | `{phase}` | ciel |
| `vehicle:crash` `vehicle:destroyed` | voir §8 | véhicules |
| `person:dead` | `{person,cause}` | personnages |
Les événements **propres à un jeu** sont préfixés par l'id du jeu : `arcade:wanted`, `goofy:boss`, `libre:easteregg`.

## 10 bis. Ajouts déjà décidés (v1.1, rétro-compatibles — présents dans le contrat dès leur livraison)
- Mission 1 : `ctx.audio`, `ctx.origin`, `color(hex)` (règle de couleurs), `input.describe()`, `input.lockPointer()`, `settings.fpsCap` (30/60/illimité), incrustation F3.
- Mission 2 : `ui.card.show({...})`, `ui.garage.show({...})`, thèmes `data-theme`.
- Mission 3 : `createRelevance(ctx)`, `createInstanceBatch`, `mergeStatic`, `createLod`, `createSpatialGrid` (dans `common/render`).
Tant qu'un ajout n'est pas livré, ne l'appelle pas sans vérifier qu'il existe (`if (ctx.audio) …`).

## 11. Ajouter à ce contrat
Écris une demande `docs/requests/<de>-<vers>-<sujet>.md` (qui, quoi, pourquoi, proposition d'API). Le chef tranche, met à jour ce fichier, `API_VERSION` et `docs/CONTRACT-CHANGELOG.md`.


## Précisions de la version 1.1.0 (3 décembre 2026)
- **Origine flottante** : `monde = scène + décalage` ; `ctx.origin.x/.z` = le décalage, `origin.step` = 1000 m. `origin.update(x, z)` (position de scène) renvoie `true` s'il y a recentrage et émet `world:rebase {dx, dz}` = le vecteur à **soustraire** à toutes les positions de scène (objets Three et nombres gardés à part). Le noyau ne déplace rien lui-même. `toScene(x, z, out?)`, `toWorld(x, z, out?)`, `shift(objets, payload)`, `reset()`. Les jeux génèrent le terrain en coordonnées **monde** et placent avec `toScene`.
- **Couleurs** : voir `ARCHITECTURE.md` ; `color(hex)`, `setColor(cible, hex)`, `colorArray([...])`, `toScreenHex(couleur)`.
- **Cycle de vie** : pause automatique quand la fenêtre perd le focus ou que l'onglet est caché ; en pause le décor n'est redessiné que s'il change (`ctx.requestRender()`) puis une fois par seconde ; `settings.fpsCap` (30 / 60 / illimité) ; perte du contexte WebGL : événements `core:contextlost` et `core:contextrestored` ; paramètres d'URL `?debug`, `?quality=low|medium|high`, `?fps=1` ; touche F3 = incrustation ; `boot()` renvoie `null` si le jeu ne peut pas démarrer (un écran d'explication s'affiche). `ctx` gagne `audio`, `origin`, `color`, `gpu`, `debug`, `apiVersion`.
- **Entrées** : réassignation des touches mémorisée, manette, souris verrouillée, `ctx.input.describe()`.
- **Sauvegarde** : copie de secours, migrations, import validé ; une sauvegarde **par jeu** (export et import de fichier dans les réglages).
- **Son** : désactivé (décision de Noé) ; `ctx.audio` garde son API mais ne fait rien.
- **Texte long** : Pixelify Sans (Fredoka écartée, décision du chef) ; titres : Silkscreen.
- **Reprise d'une ancienne sauvegarde** : `defineGame({ legacySave: [{ key: 'route-infinie-v17', into: 'progress' }, { key: 'gabriel-img', into: 'gabriel', raw: true }] })`. Au premier lancement, si la sauvegarde du jeu est vide, le noyau copie ces clés (JSON, ou texte brut avec `raw: true`) dans `ctx.save`, sans jamais effacer l'ancienne clé.

## Ajouts de la mission 4 au §8 (4 décembre 2026)
Détail complet : `common/vehicles/AGENT.md`, `common/people/AGENT.md`, `common/fx/AGENT.md`.
- **Véhicules** : `createVehicle(ctx, { model, style: 'lowpoly'|'voxel', color, physics: 'arcade'|'realistic'|'goofy', hp, detail, halos, world })` ; `controls { throttle (−1 = recule), steer, brake, handbrake, nitro, jump, fly, dash, lift, aim }` ; `vehicle.world = { groundAt(x,z), blocked(x,z,r,alt) }` ; `damage`, flammes sur le capot, explosion, épave, vue intérieure avec sapin, feux arrière toujours allumés ; 28 modèles (`listVehicles()`).
- **Événements** : `vehicle:crash`, `vehicle:destroyed`, `person:dead`.
- **Personnages** : `createPerson` (civil, cop, swat, player), `createCrowd(ctx, { max, style })`, `person.play('idle'|'walk'|'run'|'jump'|'fall'|'shoot'|'dead')`.
- **Effets** : `createFx(ctx)` (même instance par `ctx`) : `explosion`, `sparks`, `debris`, `flame`, `smoke`, `tireMark`, `scorch`, `setInteriorView`.
