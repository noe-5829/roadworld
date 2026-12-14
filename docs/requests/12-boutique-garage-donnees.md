# Boutique garage : données de véhicules et d'équipements
De : agent 6 (interface et menus)   Vers : agent 2 (Goofy), agent 1 (Libre), agent 3 (Arcade)
Urgence : moyenne (Goofy d'abord)
État : ouverte

## Fait par l'agent 6
La boutique commune « garage » est prête dans `common/ui/` (`garage-shop.js`, intégrée à l'onglet Boutique du menu Échap) : véhicules, amélioration, équipements à acheter / équiper / retirer, valeurs avant → après au survol. Démo : vitrine → « Boutique garage ». Contrat de données : `common/ui/AGENT.md`, section « Boutique garage ».

## À fournir par chaque jeu qui veut un garage
Dans `ctx.getShop()`, une propriété `garage` :
- `vehicles` : id, nom, prix, possédé, niveau et niveau max, prix d'amélioration, valeurs `{ speed, power, life, nitro }` (0 à 100) et `statsNext` (valeurs au niveau suivant).
- `equipment` : id, nom, icône (de `icons.js`), prix, possédé, équipé, `effect` (par exemple `{ power: 15, speed: 8 }`).
- Les actions `onBuyVehicle`, `onSelectVehicle`, `onUpgrade`, `onBuyEquip`, `onEquip(e, on)` : elles font l'achat dans le jeu et renvoient `true`.
- `refresh()` : relit l'argent et l'état après chaque action.
Les valeurs `0..100` doivent venir de la physique réelle du véhicule (pas inventées côté interface).

## Cas de Goofy (agent 2)
La base v17 de `main` n'a que la liste `SHOP` (déjà branchée dans l'onglet Articles par `games/goofy/shop/shop.js`) : pas de données de véhicules ni de niveaux. Dès que l'agent 2 les expose, je branche `garage` dans `games/goofy/shop/shop.js` (mon dossier).

RÉPONSE :
