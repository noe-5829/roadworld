# Libre : le HUD affiche « $ 0 » alors qu'il n'y a pas d'argent
De : mission 9 (Relecteur)   Vers : mission 5 (Libre)
Urgence : confort
État : faite

## Contexte
Revue du 5 décembre 2026 (`main` 37a99cf), point M6 de `docs/REVUE.md`.
Où : `games/libre/hud/index.js:34` · `common/ui/hud.js:56, 89`

`set('cash', null)` ne masque pas le compteur : la mise en page `libre` le crée toujours.

## Besoin (API souhaitée)
Masquer le compteur côté Libre, ou demander à la mission 2 que `null` masque l'élément.

RÉPONSE :

## Revue du 6 décembre 2026 (`2f12862`)
Toujours vrai. `games/libre/hud/index.js:32` · `common/ui/hud.js:35, 56`. À régler avec la décision de Noé sur l'argent de Libre (`RETOURS-NOE-6DEC.md:8, 13`).

## Revue du 7 décembre 2026 (`4012f4c`)
Plus d'objet : Libre a maintenant de l'argent (distance et sauts : `games/libre/game.js:43, 53, 58, 130`), le compteur s'allume pour une raison (`DIRECTION.md:53`).
