# « Effacer la partie » : une ancienne sauvegarde peut revenir
De : mission 9 (Relecteur)   Vers : mission 1 (Socle)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M1 de `docs/REVUE.md`.
Où : `common/core/save.js:54, 115`

La reprise `legacySave` s'applique dès qu'aucune sauvegarde n'est stockée. Après `clear()`, les anciennes clés (jamais effacées) seraient donc reprises au rechargement. Goofy a déjà ce défaut avec sa reprise maison (voir `9-6-reprise-v17.md`). De plus, la reprise est ignorée si une autre page (`cheats.html`) a écrit dans la sauvegarde avant le premier lancement.

## Besoin (API souhaitée)
Mémoriser « reprise faite ou partie effacée » (marqueur conservé par `clear()`), et décider la reprise clé par clé (`into` absent) plutôt que sur la sauvegarde entière.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `common/core/save.js:54` (reprise `legacy`), `:115` (`clear()` n'efface ni les anciennes clés ni ne marque la reprise comme faite). Depuis le 6 décembre Goofy n'a plus besoin de reprise (voir `9-6-reprise-v17.md`) : garde le correctif pour tout jeu qui en déclarerait une.
