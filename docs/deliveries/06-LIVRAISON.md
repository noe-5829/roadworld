## MESSAGE POUR LE CHEF
- **Fait** : (1) les deux panneaux de Goofy ont quitté l'écran de jeu ; (2) le menu Échap a 4 onglets (Reprendre, Boutique, Commandes, Réglages) + Quitter ; la boutique de Goofy y est complète, avec achats ; (3) bug bloquant corrigé : après des Réglages ouverts depuis l'accueil, la vraie pause perdait sa barre d'onglets.
- **Vérifié** : `check-imports` OK, `check-licenses` OK (694), `smoke pages --only goofy` 0 erreur ; test réel dans Goofy (Jouer → Échap → les 4 onglets → achat du Blindage 5 000 → 2 000 $, « Possédé » → Commandes 17 touches → Réglages → Retour → Reprendre) ; captures vues.
- **Bloquant / à faire par l'agent 2** : touches de Goofy dans `bindings`, et migration de l'accueil (touche `index.html` et `boot/`) : `docs/requests/12-goofy-agent2-accueil-bindings.md`.
- **Assets** : aucun nouveau (icônes existantes de `icons.js`).
- **Pas encore fait (liste suivante)** : étoiles `createStars` (5 branches), HUD identique dans Arcade, barre de nitro, boutique « garage » (véhicules, équipements), page de triche, fuite DOM garage/card.

## Ce qui change
- `common/ui/pause.js` : onglet Commandes ; barre d'onglets masquée (et non détruite) hors pause ; « Retour » des réglages revient à la pause.
- `common/ui/shop.js` : `refresh()` (relit argent et articles après achat).
- `common/ui/hud.css` : `.hud--goofy .g-panel` masqué.
- `common/ui/screens.css` : onglet actif sombre à liseré d'accent ; liste des commandes ; notifications en bas quand un menu est ouvert.
- `common/ui/AGENT.md` : documentation.
- `games/goofy/shop/shop.js` (nouveau) : `getShop()`, `getCommands()`, `installShop()`.
- `games/goofy/ui/ui-2.js` : import et appel unique de `installShop()` dans `updateHud()`.
- `games/goofy/ui/style.css` : `#gshop` masqué.

## Vérifications
Voir ci-dessus ; captures `d11-goofy-jeu.png` (écran de jeu dégagé), `d11-goofy-boutique.png`, `d11-goofy-commandes.png`.

## Non fait
- Libre et Arcade : le menu à 4 onglets s'affiche, sans erreur console, y compris Libre après des Réglages ouverts depuis l'accueil (le cas du bug). Ils n'ont pas de `getShop` : leur onglet Boutique est vide tant que leurs agents ne le fournissent pas.
- Pas de test manette ni tactile.
