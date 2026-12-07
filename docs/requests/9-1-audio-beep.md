# ctx.audio.beep annoncé mais absent
De : mission 9 (Relecteur)   Vers : mission 1 (Socle)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M4 de `docs/REVUE.md`.
Où : `common/core/audio.js:6, 11` · `common/core/index.js:139`

Le typedef, le contrat 1.0.0 et le journal disent que l'API audio est conservée ; `beep` n'existe pas, un appel lèverait une erreur. Aucun jeu ne l'appelle aujourd'hui.

## Besoin (API souhaitée)
Ajouter `beep() { return false; }` à la version muette.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `ctx.audio` n'a pas de `beep` (`common/core/audio.js:6-15`) ; typedef `common/core/index.js:139`, contrat `CONTRACT.md:22`. Choix possible : ajouter un `beep()` muet, ou retirer `beep` du typedef et du contrat.

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié : `common/core/audio.js:13` (`beep()` muet, renvoie `false`). `CONTRACT.md:22` corrigé en conséquence.
