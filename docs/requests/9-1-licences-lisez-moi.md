# check-licenses échoue sur un fichier de notes
De : mission 9 (Relecteur)   Vers : mission 1 (Socle)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point T4 de `docs/REVUE.md`.
Où : `assets/ui/LISEZ-MOI.md:1` · `tools/check-licenses.mjs`

Seul échec de l'outil : `assets/ui/LISEZ-MOI.md` est compté comme une ressource.

## Besoin (API souhaitée)
Ignorer les `LISEZ-MOI.md` / `README.md`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `node tools/check-licenses.mjs` : 1 échec, `assets/ui/LISEZ-MOI.md`.

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié : `node tools/check-licenses.mjs` répond « OK (374 fichier(s) vérifié(s)) ».
