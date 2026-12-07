# Pixelify Sans : « fi » se lit comme un « A »
De : mission 9 (Relecteur)   Vers : mission 2 (Interface)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M5 de `docs/REVUE.md`.
Où : `common/ui/base.css:12` · `menu/index.html:37`

La tuile Goofy du menu affiche « Route InAnie ». Touche tous les textes longs du menu et des jeux.

## Besoin (API souhaitée)
`font-variant-ligatures: none;` sur `html, body` (vérifié : corrige le rendu).

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai d'après le code (polices inchangées ; non revu à l'écran). `common/ui/base.css:12` · `menu/index.html:37`.

## Revue du 7 décembre 2026 (`4012f4c`)
Vérifié dans le code : `common/ui/base.css:14-16` (`font-variant-ligatures: none`). Pas revu à l'écran.
