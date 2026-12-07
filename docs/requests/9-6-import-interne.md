# Goofy : cheats.html importe un fichier interne du noyau
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C8 de `docs/REVUE.md`.
Où : `games/goofy/cheats.html:64`

Un autre dossier ne s'importe que par son `index.js`.

## Besoin (API souhaitée)
Importer depuis `common/core/index.js` dès que `createSave` y est exporté (voir `9-1-export-createsave.md`).

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/goofy/cheats.html:64` (`common/core/save.js`). Dépend de `9-1-export-createsave.md`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai : `games/goofy/cheats.html:64` importe `common/core/save.js`. `check-imports` le signale maintenant. Tu peux passer par `common/core/index.js`, qui exporte `createSave` (`:7`).

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `games/goofy/cheats.html:10` redirige vers `index.html?triche` ; plus d'import interne du noyau.
