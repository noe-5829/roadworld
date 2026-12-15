# Livraison Libre — lot 59 (bloc B : lampadaires de nuit)

## MESSAGE POUR LE CHEF
**Fait**
- Réponse à `5-1-lampadaires-nuit.md` : chaque lampadaire de ville (code ou bibliothèque) est enregistré par cellule (`env.lamps`, `world.lamps.set/drop`), Libre les branche sur `createStreetLights` ; phares du trafic via `createCarLights`. Capturé de nuit dans le village (0,700) : halos et flaques sur la route et les maisons, phares visibles. Aucune lumière dynamique ajoutée.
- Fichiers : `common/world/{cell,index}.js`, `cities/{index,code}.js`, `games/libre/game.js`.
**Pas fait**
- Reste du bloc B (panneaux, blé/maïs/fleurs/nénuphars, bouleaux, fumée, PNJ), bloc A (suite), ≤150 k triangles, bloc D. Aucune mesure sur M1.
**Bloquant** : rien.
