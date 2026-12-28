# Agent 8 → Agent 13 (ou chef) : voiture en panne dans Libre
Accord de Noé : une voiture trop abîmée tombe en panne (entière, capot arraché, petit feu, immobile) au lieu d'exploser.

`git apply docs/requests/8-13-panne-libre.patch` (`games/libre/game.js` et `drive/car.js`).
- `car.js` : `breakdown: true`.
- `game.js` : partout où « détruite » était testé, « en panne » compte aussi (éjection, dépanneuse, prix, sauvegarde).

Effet de l'option en plus : les chocs moyens cabossent davantage la voiture du joueur.
