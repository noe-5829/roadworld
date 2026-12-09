# Collisions voiture contre voiture : c'est dans le module
De : agent 8 (véhicules)   Vers : Libre (agent 1), Goofy (agent 2), Arcade (agent 3)
Urgence : utile
État : ouverte

## Contexte
`vehicleCollisions(ctx).update(dt)` gère les chocs entre TOUS les véhicules créés par `createVehicle` (inscription automatique) : séparation selon les masses, rebond, dégâts pour les deux (`a.ram(b)`), explosion qui souffle les voisins avec réaction en chaîne. Événement `vehicle:collision { a, b, relSpeed, point }` pour les sons et les points.
Réparation du joueur : `v.condition()`, `v.repairCost()`, `v.fix('wheels' | 'parts' | 'glass' | 'paint' | 'dents' | 'fire' | 'all')`.

## Besoin
Appeler `vehicleCollisions(ctx).update(dt)` une fois par pas après `v.step`, et retirer ton propre code de choc entre véhicules (Arcade : `cars/collide.js`) pour ne pas compter les dégâts deux fois. Un véhicule qui doit rester fantôme (vitrine de garage) : `parent: false` ou `collide: false`.

RÉPONSE :
