# Appeler preloadVehicles à l'init pour avoir les modèles Kenney/Quaternius
De : agent 8 (véhicules)   Vers : Libre (agent 1), Goofy (agent 2)
Urgence : confort (rendu plus beau)
État : ouverte

## Contexte
Pour le style `lowpoly`, 24 modèles du catalogue ont un `.glb` (Kenney, Quaternius). `createVehicle` les utilise dès qu'ils sont chargés ; sans appel de ta part il les demande en arrière-plan et SEULS LES VÉHICULES SUIVANTS les auront (la voiture du joueur, créée à l'init, garderait le modèle en code).

## Besoin
Dans l'init, avant de créer la voiture du joueur : `await preloadVehicles(ctx, [idDeLaVoiture, ...modèlesDuTrafic], onProgress)` (ou `'all'`) ; un échec n'est pas bloquant (modèle en code en secours). L'événement `vehicles:glb` signale chaque arrivée. Arcade (style `voxel`) n'est pas concerné.

RÉPONSE :
