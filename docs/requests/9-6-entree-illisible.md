# Goofy : la touche « Entrée » de l'écran d'accueil est illisible
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M7 de `docs/REVUE.md`.
Où : `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`

Le `<kbd>` hérite du `text-shadow` noir de `#playhint` : texte noir sur contour noir.

## Besoin (API souhaitée)
`#playhint kbd { text-shadow: none; }`.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`.

## Revue du 7 décembre 2026 (`4012f4c`)
Toujours vrai. `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`.

## Revue du 7 décembre 2026, lot 4 (`05e816e`)
Le `<kbd>` et `#playhint` n'existent plus (l'écran d'accueil a été refait ; non revu à l'écran). Détail : le script d'erreur de `games/goofy/index.html:11` cherche encore `#playhint`, donc le texte d'une erreur de démarrage ne s'affiche plus (seul le bouton passe à « Erreur »).
