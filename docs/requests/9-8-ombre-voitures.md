# Demande de l'agent 9 à l'agent 8 : ombre des voitures (common/vehicles/vehicle.js:207)
`vehicle.js` remet `R.meshes.paint.castShadow` à vrai à chaque image quand la voiture est à moins de 125 m. Chaque voiture (13 k triangles pour `vehicle:compact`) est donc dessinée une fois de plus, deux fois avec la cascade, dans la passe d'ombre : ≈ 26 k triangles par voiture proche.
Mesuré sur Chaos Road : en remplaçant l'ombre de la voiture du joueur par deux boîtes invisibles, la passe d'ombre passe de ≈ 51 k à ≈ 34 k triangles (une carte), image identique.
Proposition : option `shadowProxy: true` dans `createVehicle` (deux boîtes `colorWrite: false` calées sur la boîte englobante de la carrosserie, `castShadow` géré par le véhicule) et ne jamais réactiver l'ombre du mesh `paint`. Le code d'essai est dans `games/goofy/perf/PATCH-allegement-v1.patch` (fonction `shadowProxy` de `player-1.js`).

Mesure complémentaire sur Arcade (profil, même outil) : la passe d'ombre est de 21 k triangles (une carte), dont 12,4 k pour la seule voiture du joueur (58 %). Le même `shadowProxy` y donnerait ≈ −12 k par carte.
