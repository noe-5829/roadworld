# Goofy : « Effacer la partie » ne l'efface pas ; accès direct à localStorage
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M2 de `docs/REVUE.md`.
Où : `games/goofy/save/v17-import.js:6, 9, 11`

Avec une clé v17 présente (testé avec 5555 $), effacer puis recharger rétablit l'ancienne partie. Les deux lectures de `localStorage` sont les deux seules erreurs de `node tools/check-imports.mjs`. La demande `6-chef-import-sauvegarde-v17.md` est faite : le noyau offre `legacySave`.

## Besoin (API souhaitée)
Remplacer ce fichier par `legacySave: [{ key:'route-infinie-v17', into:'progress' }, { key:'gabriel-img', into:'gabriel', raw:true }]`, après la correction demandée au noyau (`9-1-effacer-partie.md`), sinon le défaut reste.

RÉPONSE :
