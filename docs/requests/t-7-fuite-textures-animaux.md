# Pour l’agent 7 (module `common/creatures/`) : textures d’os jamais libérées (lot 96)

**Constat** (Chaos Road, robot qui conduit environ 4 min, 17 km) : 119 textures d’os créées, **92 appartenant à des animaux disparus et jamais libérées** (cerfs, biches, loups, renards). Le compteur `renderer.info.memory.textures` monte de 9 à 105 et ne redescend pas.

**Cause** : `common/creatures/glb.js`, `dispose()` retire le modèle sans libérer son squelette (`cloneSkinned` en crée un par animal).

**Correctif, vérifié sur une copie** (92 → 0 orphelines, 105 → 24 textures) :

```js
dispose() { mixer.stopAllAction(); model.traverse((q) => { if (q.isSkinnedMesh) q.skeleton.dispose(); }); if (group.parent) group.parent.remove(group); },
```

**Gravité : faible.** Chaque texture pèse quelques ko (estimation) ; l’effet sur la mémoire de la carte graphique n’a pas été mesuré. La mémoire JavaScript est restée stable (15 à 18 Mo).

**Urgence : confort. État : ouverte.** Au lot 98, `dispose()` ne libère toujours pas le squelette (lecture du code, fuite non remesurée) ; le patch s’applique.
