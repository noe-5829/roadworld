# Demande 9 → 7 (copie chef, 2, 1) : une créature = un seul appel de rendu

**Pourquoi** (fiche Agent 9, tâche 4 ; cible « Goofy ≤ 350 appels même avec les créatures »). Une créature = 7 meshes (+ 7 dans la passe d'ombres), un loup de Goofy 21. 14 créatures proches suffisent à dépasser le budget.

**Outil** : `batchRigidMeshes(THREE, group, { cacheKey })` dans `common/render` (fusionne les pièces rigides en un SkinnedMesh ; les pièces d'origine, masquées, servent d'os, l'animation ne change pas). Vérifié : erreur de position ≤ 2,3·10⁻⁷ m sur 19 créatures animées ; **démo des créatures 277 → 45 appels** (`tools/smoke.py`), Libre 73 → 60, Goofy 223 → 191 (un seul loup), triangles identiques, 0 erreur.

**Correctif prêt** : `common/stunts/demo/patches/creatures-pieces-rigides.patch` (`git apply`, 4 lignes ajoutées dans `createCreature` : appel après la construction, option `batch: false` pour s'en passer, `dispose()` du lot). Ne touche ni `crowd.js` (mode `_noMesh`) ni `lod1`.

**Blocage d'architecture** : `OWNERS.md` donne à `common/creatures/` les dépendances core, vehicles, fx — pas `render`. Deux voies : (a) le **chef ajoute `render` aux dépendances** de la mission 11 (une ligne) et l'Agent 7 applique le correctif ; (b) sans changer `OWNERS.md`, **chaque jeu** (qui a `render`) appelle `batchRigidMeshes(THREE, creature.group, { cacheKey })` après `createCreature`, et `batch.dispose()` au retrait.
**À savoir** : la géométrie fusionnée est partagée entre créatures de même type/style/variante/échelle ; un lot crée une petite texture de squelette libérée par `dispose()` ; ne convient pas à des pièces qui se détachent une à une.
