# cheats.html : importer par l'index du noyau
De : chef   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
`node tools/check-imports.mjs` signale `games/goofy/cheats.html:64` : import de `../../common/core/save.js`. Maintenant que `createSave` est exporté, utilise `import { createSave } from '../../common/core/index.js'`.
Même défaut dans `games/goofy/save/v17-import.js` (accès direct au stockage du navigateur) : décision de Noé, Goofy repart de zéro, **supprime ce fichier** et son appel.

RÉPONSE :
