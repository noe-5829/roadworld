# MESSAGE POUR LE CHEF — livraison 25 (Libre : badlands, désert, savane, marais — remplace les zips 22 à 24)

**Fait**
- Badlands : 3× plus de roches + pitons rocheux hauts ; désert : roches ×2 (`common/world/vegetation/goofy.js`). (Reprise du zip 22, pas encore fusionné.)
- Marais : le relief est plus bas et ondulé, avec des mares (17 % de la surface sous le niveau de l'eau, jusqu'à −3 m) au lieu d'un plateau sombre à 16 m au-dessus de la mer (`common/world/relief.js`). Rives herbeuses (plus de sable) dans `common/world/terrain.js`. Captures vues : mare avec saules et arbres.
- Concerne aussi Goofy (même relief) : son marais devient bas avec mares. Si Noé préfère l'ancien plateau, il suffit de revenir sur la ligne « marais » de `relief.js`.

**Vérifié** : `check-imports` OK, `check-licenses` OK, smoke libre et goofy 0 erreur. Rien mesuré sur un vrai M1.

- Savane : arbres ×1,9 (densité 0,07 → 0,13, acacias et roches visibles sur capture).
**Aussi** : la rive d’une mare de marais s’appelle « Marais » et non « Plage » (`shape.js`).
**Pas fait** : roseaux/nénuphars ; rails du Train Pack abandonnés (modèle rigide).
**Bloquant** : rien.
