## MESSAGE POUR LE CHEF
- **Fait** : (1) **`createStars`** (`common/ui/stars.js`) : vraies étoiles à 5 branches (SVG), jaunes pleines si acquises, contour vide sinon, clignotement quand la police cherche ; Goofy 0–5, Arcade 0–6, Libre aucune ; plus aucun carré ; démo dans la vitrine (« Étoiles ») ; une section dans `common/ui/AGENT.md`. (2) **Côté Goofy refait sur la base `main`** (v17) : le panneau « Boutique » de l'écran de jeu est masqué, `games/goofy/shop/shop.js` branche la boutique complète (achats via `GS.buyShop`) et la liste de touches dans le menu Échap (onglets Boutique et Commandes déjà fusionnés dans `common/ui`).
- **Vérifié** : `check-imports` OK, `check-licenses` OK (694), `smoke pages` 0 erreur sur Goofy, Arcade et Libre ; test réel dans Goofy (Jouer → Échap → 4 onglets → achat du Blindage 5 000 → 2 000 $, « Possédé » → Commandes 17 touches → Réglages → Retour → Reprendre) ; étoiles testées dans le HUD de Goofy (5) et d'Arcade (6), niveau 9 plafonné, clignotement actif ; captures vues.
- **Ligne du chef gardée** : `common/ui/hud.css`, pas de `transition` sur les barres du HUD (je n'y ai pas touché).
- **Bloquant** : aucun côté interface. À faire par l'agent 2 : touches de Goofy dans `bindings` et migration de l'accueil (`docs/requests/12-goofy-agent2-accueil-bindings.md`, déjà sur `main`).
- **Assets** : aucun nouveau.
- **Pas encore fait** : HUD identique dans Arcade (symétrie, pas de nitro), nitro de Goofy (aide à l'agent 2), page de triche, boutique « garage » (véhicules et équipements), fuite DOM `ui.card`/garage (`docs/requests/8-10-ui-garage-card-dom-detache.md`).

## Ce qui change
- `common/ui/stars.js` (nouveau), `hud.js` (étoiles via `createStars` : 5 pour Goofy, 6 pour Arcade ; `hud.set('wanted', n | { level, searching })`), `hud.css` (règles des étoiles à la place des anciennes « lampes »), `index.js` (export), `AGENT.md`.
- `menu/vitrine.js` : démo « Étoiles ».
- `games/goofy/shop/shop.js` (nouveau), `games/goofy/ui/ui-2.js` (import et appel de `installShop()`), `games/goofy/ui/style.css` (`#gshop` masqué ; règle qui réduisait les étoiles de Goofy supprimée).

## Vérifications
Voir ci-dessus. Captures : `etoiles-vitrine.png`, `etoiles-hud-arcade.png`, `goofy-jeu.png`, `goofy-boutique.png`.

## Non fait
- Test manette et tactile.
- Pas d'étoile dans Libre (aucune par décision) : pas testé dans le jeu complet.
