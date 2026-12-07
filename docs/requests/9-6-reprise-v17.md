# Goofy : « Effacer la partie » ne l'efface pas ; accès direct à localStorage
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M2 de `docs/REVUE.md`.
Où : `games/goofy/save/v17-import.js:6, 9, 11`

Avec une clé v17 présente (testé avec 5555 $), effacer puis recharger rétablit l'ancienne partie. Les deux lectures de `localStorage` sont les deux seules erreurs de `node tools/check-imports.mjs`. La demande `6-chef-import-sauvegarde-v17.md` est faite : le noyau offre `legacySave`.

## Besoin (API souhaitée)
Remplacer ce fichier par `legacySave: [{ key:'route-infinie-v17', into:'progress' }, { key:'gabriel-img', into:'gabriel', raw:true }]`, après la correction demandée au noyau (`9-1-effacer-partie.md`), sinon le défaut reste.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
**La demande change.** Noé a décidé le 6 décembre que Goofy repart de zéro (`docs/DIRECTION.md:23`). Il ne faut donc plus porter la reprise sur `legacySave` (ce que demandait la revue du 5 décembre) : il faut **retirer** `games/goofy/save/v17-import.js` et son appel (`games/goofy/game.js:5, 16`), ainsi que les commentaires qui l'annoncent (`games/goofy/gabriel/63-gabriel.js:72`). Cela supprime les deux erreurs de `check-imports` (`v17-import.js:9, 11`) et le défaut « Effacer la partie » (M2). L'image choisie pour Gabriel se garde dans `ctx.save`. Si Noé voulait finalement une reprise, elle passerait par `legacySave` (`CONTRACT.md` § 2).

## Revue du 7 décembre 2026 (`4012f4c`)
**Plus grave qu'annoncé.** Le noyau efface maintenant les anciennes clés d'un jeu qui déclare `legacySave` ; Goofy ne le déclare pas et lit `localStorage` lui-même. Résultat : « Effacer la partie » vide `roadworld.goofy`, mais la clé `route-infinie-v17` reste et `importV17` la relit au rechargement (`games/goofy/save/v17-import.js:6` n'importe que si `progress` manque, `:9-10` lit la clé). L'argent, les achats et le Léviathan de la v17 reviennent, contre `docs/DIRECTION.md:25`. Retirer la reprise (comme dit plus haut : `games/goofy/game.js:5, 16`, `save/v17-import.js`) règle les deux.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `games/goofy/save/` ne contient plus que `cheats.js`, aucune référence à `route-infinie-v17` ni `gabriel-img` dans `games/goofy/`, `check-imports` répond OK. « Effacer la partie » vide donc bien le jeu.
