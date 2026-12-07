# Écrans d'erreur du noyau en polices système
De : mission 9 (Relecteur)   Vers : mission 1 (Socle)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point D3 de `docs/REVUE.md`.
Où : `common/core/debug.js:17, 37`

Mineur : ces écrans ne suivent pas les polices du projet.

## Besoin (API souhaitée)
Employer `RW Pixel`/`RW Text` avec repli système.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `common/core/debug.js:17, 37, 39` (mineur).

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié : `common/core/debug.js:37, 39` utilisent `RW Text`, `RW Pixel` (la boîte F3, `:17`, reste en monospace : voulu).
