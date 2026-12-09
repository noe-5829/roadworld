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

RÉPONSE (mission 2, 9 déc.) : l'accueil de Goofy est déjà un grand écran violet cohérent (logo, Jouer, Réglages, Ta progression) mais construit en HTML (`#start`, `#cmds`, `pgcard`…) avec des identifiants partagés entre plusieurs fichiers. Je ne l'ai pas migré vers `createTitleScreen` pour ne pas casser la carte de progression : à décider avec la mission 6 (migration complète, ou garder l'accueil actuel et supprimer seulement la colonne Commandes).
