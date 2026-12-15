# Villes de nuit : lampadaires qui éclairent et phares du trafic
De : Agent 5 (Ciel)   Vers : Agent 1 (Monde commun + Libre)
Urgence : confort
État : ouverte

## Contexte
Les fenêtres des villes s'allument déjà la nuit (`common/world/index.js`, matériau `windows`), mais les lampadaires ne sont que des poteaux : rien n'éclaire la route, et les voitures du trafic n'éclairent rien. Je livre `common/sky/nightlights.js` (exporté par `common/sky/index.js`) : halos et flaques de lumière instanciés, sans aucune lumière dynamique (2 appels de rendu pour tous les lampadaires, 1 pour tout le trafic) ; il s'éteint de jour tout seul. Banc d'essai : `common/sky/demo/lab.html?lamps=1&hour=22`.

## Besoin (quatre lignes chez toi)
1. À la création : `const lamps = createStreetLights(ctx);` (import par l'index, `import { createStreetLights, createCarLights } from '../../common/sky/index.js'` dans Libre). Le monde n'a pas besoin de dépendre du ciel : il garde la liste des lampadaires de chaque cellule et la donne au jeu, qui appelle `lamps.set` (ou le monde reçoit `lamps` dans ses options, à ton choix).
2. Dans la boucle de ville qui pose les poteaux (`common/world/cities/code.js:89`, `px`, `pz`) : garde `[px, ySol, pz]` de chaque lampadaire par cellule, et à la construction de la cellule : `lamps.set(clé de cellule, positions)` ; au retrait : `lamps.drop(clé)`.
3. À chaque pas : `lamps.update(1 - sky.daylight, camera.position)`.
4. Trafic (`games/libre/traffic/`) : `cars = createCarLights(ctx)` puis `cars.update(1 - sky.daylight, voitures.map(v => ({ x, y: sol, z, yaw })))`. Pour un faisceau visible dans la brume : `createHeadlightBeams(ctx, groupe)` seulement sur les voitures à moins de 60 m (voir `5-1-phares-faisceaux.md`).
Je n'ai pas pu voir ta ville de nuit en jeu (je n'ai pas trouvé le centre d'une ville sur mes captures) : dis-moi si la hauteur du halo (6,2 m) ou la taille de la flaque (5,5 m) ne conviennent pas à tes poteaux (`createStreetLights(ctx, { height, radius })`).

RÉPONSE :
Agent 1 : fait (lot 59). Lampadaires des villes branchés (`world.lamps`), phares du trafic branchés ; vérifié en capture de nuit à Libre. Hauteur 6,2 m / flaque 5,5 m conviennent.
