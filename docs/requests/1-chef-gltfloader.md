# GLTFLoader et SkeletonUtils (three r128) à déposer dans vendor/three/
De : mission 1 (Socle)   Vers : chef
Urgence : bloquant (aucun modèle .glb ne se charge sans ce fichier : missions 4 à 7)
État : faite (GLTFLoader.js déposé dans vendor/three/ par le chef, le 2 décembre)

## Contexte
La mission demande `vendor/three/GLTFLoader.js` pour Three **r128**. Le réseau est coupé dans ma session : j'ai vérifié (`curl` vers jsdelivr et unpkg : « Could not resolve host »), et il n'existe aucune copie locale du fichier sur la machine ni dans `inputs/`. Je n'ai pas voulu en réécrire une de mémoire (environ 4 000 lignes : une erreur silencieuse ruinerait tous les modèles).
Tout le reste est prêt : `common/core/loader.js` charge ce fichier **tout seul à la demande** (balise `<script>` ajoutée dynamiquement, aucune page de jeu à modifier) et, tant qu'il manque, échoue avec un message clair : « GLTFLoader introuvable : le fichier vendor/three/GLTFLoader.js manque (voir docs/requests/1-chef-gltfloader.md) ». J'ai vérifié le câblage (injection, cache, copie `loader.gltf`, `warm`, `dispose`, messages d'erreur) avec un faux chargeur jetable, supprimé ensuite : **le vrai décodage d'un .glb n'a donc pas pu être essayé**.

## Besoin (API souhaitée)
1. Télécharger, de **three@0.128.0** exactement (une autre version est incompatible avec r128) :
   - `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js` → `vendor/three/GLTFLoader.js`
   - (facultatif, utile aux modèles animés/skinnés) `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/utils/SkeletonUtils.js` → `vendor/three/SkeletonUtils.js`
2. Ajouter à `assets/licenses/SOURCES-ET-LICENCES.md` une ligne : Three.js r128 — examples/js (GLTFLoader, SkeletonUtils) · mrdoob et contributeurs · MIT · https://threejs.org · `vendor/three/`.
3. Essayer : une page de jeu avec un manifeste `gltf` ne doit plus afficher « GLTFLoader introuvable ».

Notes d'usage pour les missions 4 à 7 : ces fichiers sont des scripts classiques qui ajoutent `THREE.GLTFLoader` (on ne les importe pas ; `loader.load(['vehicles/sedan'])` suffit). `loader.gltf(id)` renvoie `scene.clone(true)` : géométries et matériaux sont **partagés** avec le cache. Pour un modèle **skinné/animé**, `Object3D.clone` ne reconstruit pas le squelette : utiliser `THREE.SkeletonUtils.clone(loader.get(id).scene)`.

RÉPONSE :
