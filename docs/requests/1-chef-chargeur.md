# Chargeur : type audio, erreurs lisibles, warm() réel, libération, textures partagées
De : mission 1 (Socle)   Vers : chef
Urgence : confort (hors GLTFLoader : voir `1-chef-gltfloader.md`)
État : faite (le chef, 4 décembre)

## Contexte
Contrat §9 : manifeste `gltf | texture | json`, `loader.gltf(id)`, `loader.warm(object3D, camera)`. `PERFORMANCE.md` impose le préchauffage derrière l'écran de chargement, **y compris pour les objets de l'autre caméra** (pause de ~3 s en v17).

**Trou d'ordonnancement du contrat (déjà présent en v0)** : §2 dit « `assets` → `init` → `start` », mais un jeu n'a `ctx` (donc `ctx.loader.register`) que dans ses crochets : avant `init`, rien ne peut enregistrer les manifestes, et chaque id de `assets` échouerait avec « ressource inconnue ».

## Besoin (API souhaitée)
À reporter dans `CONTRACT.md` §2 et §9 :
- **Nouveau crochet optionnel `register(ctx)`** dans la définition d'un jeu, appelé (et attendu s'il est asynchrone) **avant** le chargement des `assets` : ordre `register` → `assets` → `init` → `start`. C'est là qu'on appelle `ctx.loader.register(manifeste, import.meta.url)` pour les manifestes des modules et du jeu.
- Nouveau type **`audio`** (décodé en `AudioBuffer`, jouable par `ctx.audio.play(id)`). Texture `{ data:true }` = non sRGB.
- `load(ids, onProgress)` charge 4 ressources à la fois, tente **toutes** les autres même si l'une échoue, puis lève **une** `Error` listant chaque échec (id, URL, cause) en français.
- **`warm(objet, caméra?, {scene?, shadows?})` est réel** : l'objet est dessiné une fois, **seul**, dans un carré de 2×2 pixels de l'écran, avec les lumières et le brouillard de la vraie scène : mêmes shaders que le vrai rendu, **ombres comprises**, textures et géométries envoyées au GPU, enfants masqués (niveaux de détail, flammes, dégâts) inclus. Tout est remis en l'état (visibilité, culling, parent et rang dans le parent). Vérifié : après `warm`, le premier vrai rendu ne crée **aucun** programme de shader neuf (un objet témoin non préchauffé en crée un). Coût : mise à jour des matrices de la scène + un dessin minuscule → au chargement ou en tâche de fond. `warmMany(objets, caméra, onProgress) → Promise` : un objet par image via `perf.schedule`.
- `animations(id)`, `json(id)`, `has(id)`, `stats()`, `dispose(id)` (libère le GPU ; seulement quand plus aucune copie n'est affichée), `disposeAll()`, `disposeObject(obj)` (pour un objet qui a ses propres ressources).
- Partage : `shared(clé, factory)` (un seul exemplaire d'une texture/matériau commun), `radialGradient(taille)` (halo pour flammes et phares : sprite à dégradé radial, jamais de sphère additive).
- `GLTFLoader` est chargé à la demande depuis `vendor/three/GLTFLoader.js` (fichier à déposer : voir l'autre demande).

RÉPONSE : Fait : intégré au noyau v1 ; GLTFLoader déposé dans vendor/three/.
