# createSettings non exporté : les réglages du menu sont perdus
De : mission 9 (Relecteur)   Vers : mission 1 (Socle)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M3 de `docs/REVUE.md`.
Où : `common/core/index.js` · `menu/menu.js:26, 28`

Le menu retombe sur des réglages en mémoire. La demande `2-1-core-reglages-et-commandes.md` est toujours ouverte (le reste de cette demande est fait) ; le commentaire du menu cite un fichier `02-core-export-createsettings.md` qui n'existe pas.

## Besoin (API souhaitée)
`export { createSettings } from './settings.js';` dans `common/core/index.js`, puis marquer la demande 2-1 faite.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `common/core/index.js:3-9` n'exporte pas `createSettings` ; `menu/menu.js:26, 28` retombe sur des réglages en mémoire.

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié : `common/core/index.js:6` exporte `createSettings` ; `menu/menu.js:26` s'en sert.
