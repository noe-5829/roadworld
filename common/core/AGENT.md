# Mission 1 — SOCLE (noyau, dépôt, ressources, outils) — état : v1 livrée

Propriétaire : mission 1 (`common/core/`, `vendor/`, `tools/`, `assets/audio/`). API publique = `index.js` (`boot`, `defineGame`, `createEventBus`, `API_VERSION`, `color`, `setColor`, `colorArray`, `toScreenHex`) ; tout le reste est interne. Le contrat v1.0.0 **n'a rien perdu** : tout est rétro-compatible, les ajouts sont détaillés dans `docs/requests/1-chef-*.md` (API 1.1.0).
But : un noyau solide, durable et économe sur lequel s'appuient les 6 autres missions. **Ne mets rien de spécifique à un jeu dans le noyau.**

## État
- **Fait** : démarrage robuste, couleurs, boucle à pas fixe avec plafond d'images, origine flottante, entrées, sauvegarde, réglages, chargeur, performances, F3, audio procédural, outils, documentation.
- **Reste** (demandes ouvertes au chef) : **`vendor/three/GLTFLoader.js`** (réseau coupé pendant la mission : aucun `.glb` ne se charge tant qu'il manque), report des ajouts dans `docs/CONTRACT.md` et la ligne « Couleurs » d'`ARCHITECTURE.md`, lanceurs.
- **Non essayé** (sans carte graphique, navigateur ni manette réels) : voir `LIVRAISON.md`.

## Fichiers
| Fichier | Rôle |
|---|---|
| `boot.js` | Vérifie WebGL, crée renderer + services (`ctx`), paramètres d'URL, pause au focus perdu, perte/retour du contexte GPU, charge le jeu |
| `loop.js` | Pas fixe 1/60, rattrapage borné (5), interpolation, plafond d'images, onglet caché = rien, pause = redessin seulement si nécessaire |
| `color.js` | Règle des couleurs (sRGB) et `color(hex)` |
| `origin.js` | Origine flottante (`ctx.origin`) |
| `input.js` | Actions, réassignation, AZERTY/QWERTY, manette, pointeur verrouillé, `describe()` |
| `settings.js` / `save.js` | Réglages validés / sauvegarde versionnée avec secours, quota, export/import |
| `loader.js` | Manifestes, 4 types, progression, `warm()` réel, cache, libération, textures partagées |
| `perf.js` / `gpu.js` | Paliers, résolution adaptative, `schedule`, stats / détection du GPU |
| `audio.js` | Web Audio procédural, bus master/music/sfx |
| `debug.js` | Bandeau d'erreurs, écran fatal, bandeau d'état, incrustation F3 |
| `events.js` / `api-version.js` | Bus d'événements / version du contrat (1.1.0) |

## Lancement et paramètres d'URL
`boot(() => import('./game.js'), { gameId, title, menuUrl })` renvoie `ctx`, ou **`null`** si WebGL manque ou si le jeu ne peut pas démarrer (ressource introuvable, `game.js` mal formé) : un écran en français explique alors pourquoi. Ne suppose pas qu'il renvoie toujours le contexte.
`?debug` (infos GPU/origine, erreurs avec pile, **pas de pause au changement de fenêtre**, incrustation toujours visible) · `?quality=low|medium|high` (cette session seulement) · `?fps=1` (incrustation sans F3). **F3** bascule l'incrustation (mémorisée dans `settings.showFps`).

## Couleurs (règle unique)
Sortie sRGB. Toute teinte écrite « comme à l'écran » passe par `color(hex)` :
```js
import { color } from '../../common/core/index.js';     // ou ctx.color
const mat = new THREE.MeshLambertMaterial({ color: color(0xac1f1d) });
ctx.scene.background = color('#47d6fd');
```
`setColor(cible, hex)` sans allocation · `colorArray([hex…])` pour les couleurs de sommets · `toScreenHex(c)` pour revenir à un hex d'écran (DOM). Textures de couleur : sRGB (le chargeur s'en occupe) ; textures de données : `{ type:'texture', data:true }`. glTF : déjà correct. Avec une sortie sRGB le calcul de lumière est linéaire : règle les intensités de lumière à l'œil.

## Boucle et plafond d'images
`update(1/60)` 0 à 5 fois par image, puis `render(alpha)` (alpha ∈ [0,1[ pour interpoler), puis dessin. `settings.fpsCap` : 30 / 60 (défaut) / 0 = illimité, pris en compte tout de suite. `ctx.time.scale` accélère/ralentit la simulation. Un jeu n'appelle jamais `requestAnimationFrame`. La pause (`pause` du jeu, perte de focus, onglet caché, Échap en souris verrouillée) vide aussi la sauvegarde.
**En pause, le décor ne change plus : il n'est redessiné que s'il le faut** (redimensionnement, changement de réglage ou de qualité, tâche `perf.schedule` exécutée) puis une fois par seconde par sécurité. Si tu modifies la scène pendant la pause (rare), appelle `ctx.requestRender()`. Le redimensionnement de la fenêtre est appliqué par la boucle juste avant le dessin (pas de clignotement) ; `core:resize` est émis une fois par changement.

## Origine flottante
`monde = scène + décalage`. À chaque pas, le jeu appelle `ctx.origin.update(x, z)` avec la position **de scène** du joueur. Dès que |x| ou |z| ≥ 1000 m, le noyau émet `world:rebase {dx, dz}` : **tout ce qui est en coordonnées de scène doit être décalé de −(dx, dz)**. Le noyau ne déplace rien lui-même.
```js
ctx.events.on('world:rebase', (p) => {
  ctx.origin.shift([...monde.objetsDeScene], p);        // position.x -= dx ; position.z -= dz
  voiture.state.x -= p.dx; voiture.state.z -= p.dz;     // et les nombres gardés à part (états, points de passage…)
});
const pw = ctx.origin.toWorld(sceneX, sceneZ);          // → {x,z} absolus (sauvegarde, carte, génération du terrain)
const ps = ctx.origin.toScene(worldX, worldZ);          // → {x,z} pour placer un objet
```
Les deux fonctions acceptent un 3ᵉ argument `out` (aucune allocation dans une boucle chaude). Génère toujours le terrain/la ville avec des coordonnées **monde** et place avec `toScene`. `ctx.origin.reset()` au début d'une partie. (Le code v17 de `ox/oz` n'était pas dans `inputs/` : la sémantique vient du contrat et de `LEGACY-V17.md`.)

## Entrées
```js
bindings: { accelerate: ['z', 'w', 'ArrowUp'], left: ['q', 'a', 'ArrowLeft'], slot1: ['1'], … }   // AZERTY ET QWERTY : donne les deux
input.down('accelerate') · input.pressed('jump') · input.axis('left', 'right') · input.analog('accelerate')
input.lockPointer()          // depuis un clic ; Échap relâche et met en pause
```
Les chiffres marchent sur la rangée du haut des deux claviers (sur AZERTY la touche donne `&` sans Maj ; elle est lue par sa position). Réassignation (mission 2) : `input.listen((touche) => input.rebind(action, [touche]))` ; c'est **mémorisé tout seul** dans `settings.keybinds[jeu]` et relu au démarrage. `input.resetBindings(action?)` rétablit les touches d'origine. `input.describe()` → `[{ action, label: 'Accélérer', keys: ['Z','W','↑'], pad: 'Gâchette D' }]` pour l'écran des commandes. Les touches sont ignorées pendant une saisie dans un `<input>` et avec Ctrl/Alt/Cmd. Manette « standard » (lecture seule) : seules les actions que le jeu a déclarées sont pilotées (gâchettes = `accelerate`/`brake`, stick gauche = `left`/`right`/`up`/`down`, A `jump`, B `handbrake`, X `interact`, Y `camera`, LB `nitro`, RB `fire`, Retour `map`, Menu `pause`).
`pressed('pause')` est géré par le noyau (une pression = une bascule) : ne le traite pas dans `update`. Si ton jeu ne déclare pas d'action `pause`, le noyau ajoute Échap et P ; déclare la tienne pour la remplacer.

## Sauvegarde et réglages
`ctx.save` (une clé `roadworld.<jeu>`) : `get/set/update/has/flush/clear`, écriture différée de 2 s + `pagehide` + onglet caché. **Copie de secours** automatique (`.bak`) ; si la principale est illisible on repart de la copie (`save.status().recovered`). Migrations `{ 2: ancien => nouveau }` ; une sauvegarde plus récente que le jeu n'est ni modifiée ni rétrogradée. `export()` → texte JSON ; `import(texte)` lève une `Error` **en français** si le fichier ne convient pas (l'état précédent passe en secours : `restoreBackup()` l'annule). Écriture refusée (quota) : le secours est sacrifié une fois, sinon `status().error` est renseigné et la partie continue.
Réglages (`roadworld.settings.v1`) toujours validés : une valeur invalide retombe sur son défaut. `fpsCap` : 30 / 60 / 0.

## Chargeur
**Ordre : `register(ctx)` → chargement des `assets` → `init(ctx)` → `start()`.** Un jeu n'a `ctx` que dans ses crochets : c'est dans `register(ctx)` (optionnel, peut être asynchrone) qu'il enregistre les manifestes des modules et les siens ; sans cela les ids de `assets` seraient « inconnus ».
```js
export default defineGame({ id: 'libre', title: 'Libre', assets: ['vehicles/sedan', 'ui/logo'],
  register(ctx) { ctx.loader.register(vehiclesManifest, import.meta.url); ctx.loader.register(monManifeste, import.meta.url); },
  init(ctx) { const car = ctx.loader.gltf('vehicles/sedan'); /* … */ }, update(dt) {} });
// ou, dans un module : ctx.loader.register({ 'vehicles/sedan': { type: 'gltf', url: './sedan.glb' },
                      'ui/logo': { type: 'texture', url: './logo.png' },
                      'vehicles/stats': { type: 'json', url: './stats.json' },
                      'audio/theme': { type: 'audio', url: './theme.ogg' } }, import.meta.url);
// puis, pour charger à la demande (hors assets) :
await ctx.loader.load(['vehicles/sedan'], (p, id) => …);       // 4 à la fois ; tout est tenté puis UNE Error liste les échecs
const car = ctx.loader.gltf('vehicles/sedan');                 // copie (géométries/matériaux PARTAGÉS)
await ctx.loader.warmMany([car, autre], ctx.camera, (p) => …); // un objet par image, via perf.schedule
```
`warm(objet, caméra?)` : l'objet est dessiné une fois, **seul**, dans un carré de 2×2 pixels de l'écran, avec les lumières et le brouillard de la vraie scène : ce sont les **mêmes shaders que le vrai rendu**, ombres comprises, et textures et géométries sont envoyées au GPU. Tout est remis en l'état (visibilité, culling, parent et rang). Les enfants masqués (niveaux de détail, flammes, dégâts) sont préchauffés aussi. Coût : une mise à jour des matrices de la scène + un dessin minuscule → **au chargement ou en tâche de fond**, y compris pour l'objet de l'autre caméra ; jamais 50 fois dans une même image. Si la scène a `shadowMap.autoUpdate = false`, appelle-le au chargement (une image d'ombres incomplète est possible sinon). `dispose(id)` seulement quand plus aucune copie n'est affichée. `shared(clé, factory)` : un seul exemplaire d'une texture/matériau commun. `radialGradient()` : halo pour flammes et phares.
**À savoir** : `GLTFLoader` se charge tout seul depuis `vendor/three/GLTFLoader.js` — **ce fichier manque encore** : voir `docs/requests/1-chef-gltfloader.md`. Tant qu'il manque, un chargement `gltf` échoue avec un message clair. Pour un modèle skinné/animé, clone avec `THREE.SkeletonUtils.clone(loader.get(id).scene)` (fichier à ajouter aussi).

## Performances
`ctx.perf.tier` (à lire par tout jeu pour dimensionner densité, particules, distance de vue, ombres) change quand la qualité change (`perf:quality`) : relis-le, ne le copie pas. Palier de départ selon le GPU (`ctx.gpu`) ; en `auto`, la résolution baisse vite et remonte lentement (en apprenant son plafond), puis, au pire, le noyau descend d'un palier (il ne monte jamais seul). `perf.schedule(fn, priorité)` : ≤ 3 ms par image au total (1,5 ms si l'image est déjà lente) ; `fn` renvoie `true` pour être rappelée ; la fonction renvoyée annule. **F3** : FPS, ms, appels, triangles, géométries, textures, mémoire GPU estimée.

## Audio
`ctx.audio.play('click' | 'coin' | 'impact', { intensity })`, `beep(freq, dur)`, `engine() → { set(vitesse01, gaz01), stop() }`, `music(id)`. Le contexte n'est créé qu'au premier **vrai** geste du joueur (clic, touche autre qu'Échap ou qu'une touche de modification : le navigateur ne reconnaît pas les autres, et créer le son à ce moment-là provoquerait un avertissement) : avant, `play` renvoie `false` sans erreur, et `engine()` / `music()` démarrent tout seuls ensuite. Suspendu quand l'onglet est caché ; moteurs coupés en pause ; 24 voix au maximum.

## Pièges
- `ctx.camera` peut changer (`ctx.setCamera`) : relis-le, ne le garde pas en variable.
- `renderer.info` est remis à zéro à chaque `render()` : lis `perf.stats` (rempli après le dessin).
- En pause, `game.update` et `game.render` ne sont pas appelés et le décor n'est redessiné que si nécessaire (voir « Boucle ») : une animation visuelle (eau, nuages) ne tourne pas en pause.
- **Tone mapping** : aucun par défaut (les aplats gardent leurs couleurs exactes : Arcade). La v17 utilisait `ACESFilmicToneMapping`, exposition 1,12 : Libre et Goofy peuvent le choisir dans `init` (`ctx.renderer.toneMapping`, `ctx.renderer.toneMappingExposure`), sans toucher à l'encodage de sortie.
- Le jeu modèle (`games/_template`) et les stubs des autres missions utilisent des hex bruts : ils paraissent **délavés** avec la sortie sRGB tant qu'ils n'ont pas été convertis avec `color()`. C'est attendu.
- Le noyau écoute `blur` : avec les outils de développement ouverts, la fenêtre perd le focus → pause ; utilise `?debug`.
- `renderer.shadowMap.enabled` est vrai (PCF) : c'est le ciel (mission 3) qui décide quelle lumière projette des ombres.
- Pas de `localStorage`, `window.x = …` ou import interne hors du noyau : `node tools/check-imports.mjs` le vérifie.

## Consommation attendue (noyau seul)
0 appel de rendu et 0 triangle ajoutés ; aucune allocation par image dans la boucle, les entrées et `perf.frame` (F3 : 4 mises à jour par seconde, uniquement si affichée) ; DOM de diagnostic créé à la demande. Plafond 60 sur écran 120 Hz : ≈ moitié moins de rendu. Pause : un dessin par seconde (au lieu de 60). Onglet caché : 0. `warm` : une image de travail par objet, jamais en jeu.

## Idées
- Rendu en pause « sur demande » (une seule image) si la batterie en pause compte.
- Mode « économie » (plafond 30 en batterie faible via `navigator.getBattery`) : non fait (API absente de Safari/Firefox).
