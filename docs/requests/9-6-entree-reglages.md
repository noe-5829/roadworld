# Goofy : entrée discrète des réglages jamais branchée
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point C7 de `docs/REVUE.md`.
Où : `common/ui/index.js:36` · `games/goofy/ui/style.css:56` · `games/goofy/index.html:45` · `docs/requests/6-2-bouton-discret.md:18`

La réponse à la demande 6-2 dit que Goofy appelle `addHiddenEntry` ; aucun appel n'existe. Seul le carré de l'écran d'accueil mène à la triche.

## Besoin (API souhaitée)
Dans `init` : `ctx.ui.settings.addHiddenEntry({ label:'Triche', onOpen:() => location.href = 'cheats.html' })`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `common/ui/index.js:36` existe ; aucun appel dans `games/`. `games/goofy/index.html:45` (carré vers `cheats.html`).

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. Aucun appel à `addHiddenEntry` dans `games/`. `games/goofy/index.html:45`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Vérifié : `games/goofy/game.js:17` appelle `ctx.ui.settings.addHiddenEntry`.
