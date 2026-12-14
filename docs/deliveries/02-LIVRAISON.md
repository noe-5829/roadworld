## MESSAGE POUR LE CHEF
- **Fait** (ce zip remplace le lot 3 et le contient) :
  1. **Boutique « garage » commune** (`common/ui/garage-shop.js`, branchée sur `shop.js`) : sous-onglets Véhicules · Équipements · Articles ; acheter, choisir, améliorer un véhicule ; acheter, équiper, retirer un équipement ; valeurs vitesse, puissance, vie, nitro = véhicule + équipements ; au survol d'une action, « avant → après » (barre verte qui monte, rouge qui baisse). Fonctionne en fenêtre (`ui.shop.show({ garage })`) et dans l'onglet Boutique du menu Échap. Démo : vitrine → « Boutique garage ».
  2. **HUD identique dans les trois jeux** (rangée VIE · vitesse · NITRO ; Arcade n'avait aucune barre de nitro : cause du bug « nitro » côté Arcade) ; mesuré identique au pixel près ; vérifié dans le vrai Arcade.
  3. **Étoiles de police** `createStars` (5 branches, Goofy 0–5, Arcade 0–6).
  4. **Goofy sur base v17** : panneau Boutique masqué ; `games/goofy/shop/shop.js` branche les articles et la liste des touches dans le menu Échap.
- **Vérifié** : `check-imports` OK, `check-licenses` OK (694), `smoke pages` 0 erreur sur Goofy, Arcade et Libre ; parcours complet de la boutique garage (achat 1 500 → 700 $, choisir, aperçu 40 → 45 / 35 → 55 / 50 → 70 / 20 → 15, améliorer, bouton désactivé quand l'argent manque, équiper +6 vitesse, retirer) ; boutique garage dans la pause (2 colonnes, 3 sous-onglets) ; captures vues.
- **Ligne du chef gardée** : `hud.css`, pas de `transition` sur les barres du HUD.
- **Bloquant / dépend d'autres agents** : les données de véhicules et d'équipements (valeurs 0–100, prix, niveaux) doivent venir des jeux : `docs/requests/12-boutique-garage-donnees.md`. Goofy v17 n'en a pas (la liste `SHOP` reste dans l'onglet Articles). Agent 2 aussi : touches dans `bindings` et accueil (`docs/requests/12-goofy-agent2-accueil-bindings.md`).
- **Assets** : aucun nouveau.
- **Pas encore fait** (ma liste) : page de triche et « Effacer la partie » de Goofy, cartes et points de passage, fuite DOM `ui.card`/garage (`8-10-ui-garage-card-dom-detache.md`), chargement ≤ 10 s.

## Ce qui change
- `common/ui/garage-shop.js` (nouveau) ; `shop.js` (option `garage`, onglet Articles) ; `screens.css` (styles de la boutique garage) ; `AGENT.md` (contrat).
- `common/ui/stars.js` (nouveau), `hud.js`, `hud.css`, `index.js` : étoiles et rangée basse commune.
- `menu/vitrine.js` : démos « Étoiles » et « Boutique garage ».
- `games/goofy/shop/shop.js` (nouveau), `ui/ui-2.js`, `ui/style.css`.
- `docs/requests/12-boutique-garage-donnees.md` (nouveau).

## Vérifications
Captures : `garage-avant-apres.png`, `garage-equipements.png`, `garage-dans-la-pause.png`, `arcade-hud-reel.png`, `etoiles-vitrine.png`.

## Non fait
- Pas de branchement du garage dans un jeu réel : aucun jeu n'expose encore ces données.
- Test manette et tactile ; test sur téléphone de la boutique garage.
