# Agent 8 → Agent 13 (ou chef) : armes dans Libre
`git apply docs/requests/8-13-armes-libre.patch` (5 lignes dans `games/libre/game.js`).
R : tirer (maintenir). T : arme suivante (rien → mitrailleuse → roquettes → canon). Cibles : le trafic. Gratuites, niveau 1 : prix ou déblocage à ta main.
Si la boutique les vend, `createArsenal(ctx, { level })` règle le niveau.

## Si le correctif ne s'applique plus (après la livraison de l'agent 13)
Les cinq changements, à poser à la main dans `games/libre/game.js` :
```js
import { createArsenal } from '../../common/vehicles/index.js';          // avec les imports
let arsenal = null;                                                       // avec les autres variables du module
fire: ['r'], weapon: ['t'],                                               // dans les touches (R et T libres au lot 96)
arsenal = createArsenal(ctx, { targets: () => traffic.cars.map((c) => c.v) });   // après la création de `traffic`
arsenal.update(dt, car.vehicle, { enabled: mode === 'car' && !dead && !photoOn, fire: i.down('fire'), next: i.pressed('weapon') });   // après traffic.update
```
