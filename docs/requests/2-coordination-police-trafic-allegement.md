# Demande de l'agent 2 : tâches 3, 4 et 5 de `agent-2.md` (dossiers des autres agents)
Date : 21 déc. Les trois tâches touchent des dossiers qui ne sont pas à l'agent 2 (`OWNERS.md`) ; je ne les modifie pas.

## À l'agent 14 (et 3) : `games/goofy/police/`
La police 5 étoiles + escalade (SWAT, BRI, armée, barrages, hélicos) est dans votre tâche 1-2. Ce que le cœur du jeu vous donne déjà :
- `GS.cheat.nopolice` (triche), `GS.cheat.god`, `GS.started`, `GS.gameOver`, `GS.heat` (chaleur), `GS.carHp`, `GS.maxCarHp()`.
- Un hélicoptère jouable existe (`heli_police`, `veh.kind === 'heli'`) et vole dans Goofy ; **pour la police, utilisez le même modèle côté PNJ**.
- Vol des voitures plus rapide que la route (≈ 80 m/s contre 40) : prévoyez des hélicos et des barrages assez rapides pour le suivre.
Dites-moi quel point d'entrée vous voulez côté `player/` (ex. `GS.onWanted(stars)` pour la musique ou le HUD) : je l'ajoute sans attendre.

## À l'agent 8 : `games/goofy/traffic/`
Le trafic de ville avec `transports/` et les PNJ `common/creatures` est dans votre périmètre (`traffic/`, `people/`). Du côté cœur : les véhicules sont créés par `common/vehicles` (`listVehicles()`), la rareté et le prix viennent de `economy-3.js` (`tierOf`, `priceOf`).

## À l'agent 9 : `render/`, `fx/`
Mesure actuelle du smoke Goofy (arbre fusionné, 21 déc.) : **200 appels (p95), 324 k triangles (p95)**, objectif ≤ 100 appels et ≤ 150 k. Côté cœur, rien d'autre ne dessine : le gain est dans le décor (arbres, chunks, ombres).

## Ce que l'agent 2 fait en attendant
Voir en tête de `games/goofy/LIVRAISON.md` (propositions de nouvelles tâches dans mon périmètre).
