# Arcade : écarts avec la direction artistique commune
De : mission 2 (Interface, polices, couleurs)   Vers : mission 7 (Arcade)
Urgence : confort
État : ouverte

## Contexte
Demande de Noé : même direction artistique sur tout le projet, une couleur d'accent par jeu (Arcade = jaune). Référence : `docs/DESIGN.md`. Parcours fait sur `main` (mission 2).

Déjà conforme : missions, personnage, réglages, pause (composants communs), garage (fond = couleur de rareté, prévu par `DESIGN.md` section 3), thème `arcade`.

## Écrans qui s'en écartent
1. **Accueil** (`games/arcade/screens/index.js`, `screens/arcade.css`) :
   - le bouton « Jouer » est vert (`rw-btn--good`, `screens/index.js:19`). Le principe est un bouton principal à l'accent (jaune) : utiliser le bouton principal par défaut, ou `createTitleScreen` de `common/ui`.
   - le sous-titre « ROAD WORLD » est dédoublé et illisible (`screens/arcade.css:4-5`, point M8 de `docs/REVUE.md`).
   - « Easter eggs » passe sur deux lignes dans la grille (`screens/index.js`) : libellé plus court ou bouton plus large.
2. **Espacements** : le titre de l'accueil et la grille de boutons ont des marges en dur ; à aligner sur `createTitleScreen` si vous l'adoptez.

## Besoin (API souhaitée)
`createTitleScreen({ logo, tagline, buttons, footer })` (exporté par `common/ui/index.js`) pour l'accueil, ou au minimum le bouton principal par défaut à la place de `rw-btn--good`.

RÉPONSE :
