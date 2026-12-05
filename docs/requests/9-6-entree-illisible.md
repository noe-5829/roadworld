# Goofy : la touche « Entrée » de l'écran d'accueil est illisible
De : mission 9 (Relecteur)   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M7 de `docs/REVUE.md`.
Où : `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`

Le `<kbd>` hérite du `text-shadow` noir de `#playhint` : texte noir sur contour noir.

## Besoin (API souhaitée)
`#playhint kbd { text-shadow: none; }`.

RÉPONSE :
