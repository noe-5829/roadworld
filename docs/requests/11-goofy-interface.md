# Goofy : interface, boutique et remorquage (suite de l'issue agent-interface-menus)
De : mission 2 (Interface et menus)   Vers : mission 6 (Goofy)
Urgence : haute (décisions de Noé du 8 déc.)
État : ouverte

## À faire dans games/goofy/
1. **Overlays à supprimer** : l'écran « Nouvelle partie / Ta progression » qui reste visible derrière la pause, et le panneau de commandes de l'accueil. Décision de Noé : plus d'overlays séparés ; tout passe par le menu pause (Échap).
2. **Accueil** : `createTitleScreen({ size: 'large', ... })` (logo, phrase, Jouer, Réglages, Commandes). L'aperçu de voiture peut rester à droite (à décider avec Noé).
3. **Boutique** : fournir `ctx.getShop()` → `{ title: 'Boutique', cash, items, onBuy }`. Articles : améliorations de la voiture, réparation, armes (mitrailleuse, lance-roquettes, lames et pointes, canon amélioré). `onBuy(item)` renvoie `true` si l'achat est fait.
4. **Remorquage** (écran voiture détruite : garder l'écran) : le prix dépend de l'argent du joueur, du coût de réparation et du niveau de la voiture. Jamais au hasard. Voir `games/goofy/player/64-survival.js` et `vehicle.js` (`remorqu`).
5. **Nitro** : la rangée basse est déjà symétrique dans le HUD commun (`hud.js`, `hud--goofy`) ; le jeu doit alimenter `nitro(v)`.

## Attendu de l'interface
`ctx.getShop` est lu à chaque ouverture de l'onglet Boutique. Rien d'autre à brancher.

## Mise à jour mission 2 (9 déc.) : pourquoi l'accueil de Goofy n'est pas migré
J'ai étudié la migration vers `createTitleScreen`. Elle est bloquée par une dette du jeu, pas par l'interface :
- `games/goofy/game.js` déclare seulement `bindings: { pause: [...] }` ; toutes les touches de conduite sont lues au clavier brut (`player/30-state.js`). L'écran Commandes commun (`ctx.input.describe()`) n'afficherait donc que « Pause », et la réassignation n'aurait aucun effet.
- La colonne « Commandes » de l'accueil est aujourd'hui le seul endroit où le joueur voit les touches de Goofy. La supprimer sans autre solution ferait perdre cette information.
- Éléments à préserver dans une migration : `#start`, `#play` (désactivé et « Chargement… » avant `prepareMenu()`), `#settingsbtn`, `#pgcard` et ses `#pg-*`, `#pgwipe`, `#gabrow` (clic = choisir l'image) et `#gabfile`.

**Ordre proposé** (mission 6) : 1) déclarer toutes les touches dans `bindings` et les lire via `ctx.input` (suppression de la dette) ; 2) ensuite, migrer l'accueil : `createTitleScreen` pour logo, Jouer, Réglages, Commandes ; déplacer `#pgcard`/`#pgwipe`/`#gabrow` dans la boîte de l'accueil ; ajouter `GS.title.hide()` dans `startGame()` ; 3) supprimer `#cmds` et son CSS. Je peux faire l'étape 2 dès que l'étape 1 est fusionnée.

RÉPONSE :
