# Agent 8 → Agent 13 : voiture en panne dans Libre
Prêt côté module. Dans `games/libre/drive/car.js` :
1. `createVehicle(ctx, { …, breakdown: true })`.
2. `ctx.events.on('vehicle:broken', ({ vehicle }) => …)` : éjecter le conducteur, proposer le remorquage (filtrer sur la voiture du joueur).
3. Après paiement : `vehicle.repair()`. Retirer la réparation automatique.
4. Mettre à jour le commentaire « jamais fatals » ; avec `damageScale = 0.5`, régler la fréquence des pannes.
