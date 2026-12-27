# 1 → 13 : import des feux dans le trafic

`node tools/check-imports.mjs` échoue sur `main` : `games/libre/traffic/index.js` ligne 5 importe `common/world/city-lights.js` directement.
`redAhead` est maintenant exporté par `common/world/index.js`. Il suffit de remplacer la ligne 5 par :

    import { redAhead } from '../../../common/world/index.js';
