# Libellés des actions et touches personnalisées en double
De : mission 9 (Relecteur)   Vers : mission 2 (Interface)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point T2 de `docs/REVUE.md`.
Où : `common/ui/settings.js:8, 103` · `common/core/input.js:20` · `common/core/boot.js:80`

Deux tables de libellés ; les touches sont enregistrées par l'interface et par le noyau.

## Besoin (API souhaitée)
Garder la table et l'enregistrement du noyau (`describe()`, `rebind`), retirer ceux de l'interface.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `common/ui/settings.js:8, 115` · `common/core/input.js:5` · `common/core/boot.js:82`.

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié : `common/ui/settings.js` n'a plus de table `ACTION_LABELS` et lit `ctx.input.describe()` (`:81-84`).
