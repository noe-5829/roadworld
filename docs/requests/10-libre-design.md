# Libre : écarts avec la direction artistique commune
De : mission 2 (Interface, polices, couleurs)   Vers : mission 5 (Libre)
Urgence : confort
État : ouverte

## Contexte
Demande de Noé : même direction artistique sur tout le projet, une couleur d'accent par jeu (Libre = vert). Référence : `docs/DESIGN.md`. Parcours fait sur `main` (mission 2). Le garage et son cadenas sont déjà demandés dans `9-5-garage-style.md` : cette demande les complète.

Déjà conforme : pause, réglages, commandes (composants communs), thème `libre`.

## Écrans qui s'en écartent
1. **Garage** (`games/libre/hud/index.js:60-81`) : bouton verrouillé avec l'émoji 🔒 (rendu illisible), styles en ligne. Besoin : bouton commun (`rw-btn`) et `icon('lock')` de `common/ui/icons.js` (ajouté par la mission 2).
2. **Journal des œufs** (`games/libre/eggs/index.js:118-132`) : styles en ligne et couleurs en dur (`#5fc58a`, `#777`), gras en `font-weight: 700` au lieu de Silkscreen. Besoin : composants communs (`rw-row`, `rw-card`) et jetons (`--rw-accent`, `--rw-gray`).
3. **Bandeau de touches** (`HELP` dans `games/libre/game.js:19`) : une ligne longue défile en bas de l'écran et coupe les extrémités. Ce n'est pas dans le HUD de référence (`DESIGN.md` section 3 : « infos inutiles à l'écran »). À décider avec Noé : le retirer, ou le replier sur la pause.
4. **Argent « $ 0 » en haut à droite** : affiché même sans argent gagné (point M6, `9-5-argent-hud.md`).

## Besoin (API souhaitée)
Composants communs et `icon('lock')`. Aucune nouvelle API.

## Mise à jour 7 décembre (issue #33, vague B)
Libre n'a pas d'écran d'accueil aujourd'hui : il entre directement dans le monde. L'écran-titre commun peut être ajouté au lancement (« Jouer », « Garage », « Réglages », « Commandes ») : exemple dans `common/ui/AGENT.md`, section « Brancher l'écran-titre dans un jeu ». Le composant est vérifié (clic sur « Jouer », `hide()`) et le liseré vert ressort sur le fond bleu du thème Libre.
À décider avec Noé : faut-il un accueil dans Libre, ou seulement un bouton « Menu » en pause ?

RÉPONSE :
