## MESSAGE POUR LE CHEF
- **Fait** (ce zip remplace le lot 2) :
  1. **HUD identique dans les trois jeux** (`common/ui/hud.js`, `hud.css`) : une rangée basse commune `h-dock` — VIE à gauche, vitesse (et munitions) au centre sans « km/h », NITRO à droite, mêmes dimensions. Mesuré : Libre, Goofy et Arcade ont les mêmes positions (vie x=379, vitesse centrée à 640, nitro x=748, écart de symétrie 1 px). Une jauge non utilisée garde sa place (invisible).
  2. **Bug « barre de nitro » : cause trouvée pour Arcade.** Arcade envoyait déjà `h.set('nitro', …)` mais sa disposition de HUD n'avait aucune barre de nitro pour l'afficher. Elle s'affiche maintenant, vérifié dans le vrai jeu (nitro visible, vie visible). Le composant lui-même suit bien sa valeur (100 % → 97 %, 50 % → 49 %, 10 % → 10 %, 0 → 0 %). Pas de modification de `games/arcade/`.
  3. **Étoiles de police** : `createStars` (`common/ui/stars.js`) — vraies étoiles à 5 branches, jaunes pleines si acquises, contour vide sinon, clignotent quand la police cherche ; Goofy 0–5, Arcade 0–6, Libre aucune ; démo « Étoiles » dans la vitrine ; section dans `AGENT.md`.
  4. **Goofy refait sur la base `main` (v17)** : panneau « Boutique » de l'écran de jeu masqué ; `games/goofy/shop/shop.js` branche la boutique complète (achats via `GS.buyShop`) et la liste des touches dans le menu Échap (onglets déjà fusionnés dans `common/ui`).
- **Vérifié** : `check-imports` OK, `check-licenses` OK (694), `smoke pages` 0 erreur sur Goofy, Arcade et Libre ; test réel dans Goofy (Jouer → Échap → 4 onglets → achat du Blindage 5 000 → 2 000 $, « Possédé » → Commandes 17 touches → Réglages → Retour → Reprendre) ; HUD mesuré dans les trois dispositions ; HUD vu dans le vrai Arcade ; captures vues.
- **Ligne du chef gardée** : `common/ui/hud.css`, pas de `transition` sur les barres du HUD (non touchée).
- **Arcade, bouton « sortie »** : déjà retiré par la mission d'Arcade (seul le bouton « Tir » reste, et il appelle bien `S.player.fire()`).
- **Bloquant** : aucun côté interface. À faire par l'agent 2 : touches de Goofy dans `bindings`, migration de l'accueil (`docs/requests/12-goofy-agent2-accueil-bindings.md`).
- **Assets** : aucun nouveau.
- **Pas encore fait** (ordre de ma liste) : boutique commune « garage » (véhicules, équipements, avant/après), page de triche et « Effacer la partie » de Goofy, cartes et points de passage, fuite DOM `ui.card`/garage (`docs/requests/8-10-ui-garage-card-dom-detache.md`), chargement ≤ 10 s (préchargement par priorité).

## Ce qui change
- `common/ui/hud.js` : `mkDock()` (rangée basse commune), nitro ajouté aux dispositions Arcade et Libre, étoiles via `createStars` (5 pour Goofy, 6 pour Arcade), `hud.set('wanted', n | { level, searching })`.
- `common/ui/hud.css` : règles de la rangée `h-dock` et des étoiles ; anciennes règles `a-bl`, `l-bl`, `g-bc`, `g-mid` et « lampes » supprimées.
- `common/ui/stars.js` (nouveau), `index.js` (export), `AGENT.md`.
- `menu/vitrine.js` : démo « Étoiles ».
- `games/goofy/shop/shop.js` (nouveau), `ui/ui-2.js` (import et `installShop()`), `ui/style.css` (`#gshop` masqué ; règle qui réduisait les étoiles de Goofy retirée).

## Vérifications
Captures : `arcade-hud-reel.png` (vrai Arcade), `hud-goofy.png`, `hud-libre.png`, `etoiles-vitrine.png`, `goofy-boutique.png`.

## Non fait
- Test manette et tactile.
- Libre : la rangée basse est vérifiée dans mon banc d'essai et par `smoke`, pas en partie réelle (Libre n'envoie pas de nitro : emplacement réservé et invisible).
