# src/ est une copie de legacy/src
De : mission 9 (Relecteur)   Vers : chef
Urgence : confort
État : traitée

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point T9 de `docs/REVUE.md`.
Où : `src` · `legacy/src` · `chef/assemble_missions.py:10`

`diff -rq src legacy/src` ne montre aucune différence (environ 1,7 Mo). `chef/assemble_missions.py` cite encore `src/`.

## Besoin (API souhaitée)
Supprimer `src/` après avoir adapté ou retiré cet outil, puis retirer sa ligne d'`ARCHITECTURE.md`.

RÉPONSE : traitée : src/ supprimé (identique à legacy/src), assemble_missions adapté
