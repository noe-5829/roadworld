# Goofy : écrans hors de la direction artistique commune
De : mission 2 (Interface, polices, couleurs)   Vers : mission 6 (Goofy)
Urgence : confort
État : ouverte

## Contexte
Demande de Noé : même direction artistique sur tout le projet (menus, accueil, pause, réglages, boutiques, HUD) : Silkscreen pour les titres, Pixelify Sans pour le texte, mêmes boutons, mêmes cartes, une couleur d'accent par jeu (Goofy = violet). Référence : `docs/DESIGN.md`. Parcours fait sur `main` (mission 2), captures dans la livraison.

Déjà conforme : pause (`common/ui/pause.js`, accent violet), réglages, commandes du menu, thème `goofy` (`tokens.css`).

## Écrans qui s'en écartent
1. **Écran d'accueil** (`games/goofy/index.html`, `#start`, `#mid`, `#cmds`, `#scrcol`) : composition v17. Logo en texte violet (`.logo`, `ui/style.css`), phrase, bouton « Jouer » fait main, aucun bouton « Réglages » ni « Commandes ». Aide `#playhint` illisible (point M7 de `docs/REVUE.md`, `ui/style.css:47`).
   Besoin : utiliser `createTitleScreen` de `common/ui` (logo, phrase, « Jouer » principal, « Réglages » et « Commandes » secondaires, pied de page). L'aperçu de voiture et les onglets FACE/PROFIL peuvent rester à droite si Noé le veut ; à décider avec lui.
2. **Colonne « Commandes » de l'accueil** (`#cmds`, `ui/style.css:33-37`) : doublon de l'écran Commandes commun. Besoin : ouvrir `ui.controls` à la place.
3. **Boutique** (`#gshop`, `#shop`, `ui/style.css:14-16`) : titres et lignes en styles propres (taille fixe en `--u`, prix rouges). Besoin : classes communes (`rw-card`, `rw-num`) et jetons de couleur.
4. **Onglets de l'aperçu** (`#tabs button`, `ui/style.css:53`) : bouton propre. Besoin : bouton commun (`rw-btn--small`) ou onglet commun.
5. **Panneau d'aide (touche H)** : le composant est prêt (`createPanelCycle` dans `common/ui/panels.js`). Besoin : brancher la touche H sur `next()` (états : les deux, le premier, l'autre, aucun).

Non examinés : `cheats.html` (page de triche) et les fins de partie. À vérifier avant de clore.

## Besoin (API souhaitée)
`createTitleScreen({ logo, tagline, buttons, footer })` et `createPanelCycle(...)`, tous deux exportés par `common/ui/index.js`.

RÉPONSE :
