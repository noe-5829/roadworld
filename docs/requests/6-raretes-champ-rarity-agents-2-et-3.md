# Demande de l'agent 6 aux agents 2 (Chaos Road) et 3 (Arcade) : champ `rarity` des véhicules

`common/ui` sait maintenant afficher et trier 5 raretés : `common` → `rare` → `epic` → `mythic` → `legendary`
(couleurs : jetons `--rw-rarity-*` dans `common/ui/tokens.css`, mythique = `#d6537a`).
Les noms français (`commun`, `épique`, `mythique`, `légendaire`) sont aussi acceptés ; une rareté inconnue ou absente vaut `common`.

## Agent 2 (Chaos Road) : boutique garage
`buildGarageShopNode` (donc `ui.shop.show({ garage })`) accepte un champ facultatif `rarity` sur chaque véhicule :
étiquette colorée + liseré, et liste **triée commun → légendaire** automatiquement. Les rappels (`onBuyVehicle(v)`…)
reçoivent toujours l'objet véhicule, jamais un index : rien à changer côté logique.
Contrat complet : `docs/requests/12-boutique-garage-donnees.md` (ajouter `rarity` à chaque véhicule).
Note : `games/goofy/economy/economy-3.js` a ses propres `TIERS` (couleur mythique `#ff4d6d`). Si tu veux la même teinte que l'interface commune, lis `getComputedStyle(document.documentElement).getPropertyValue('--rw-rarity-mythic')`.

## Agent 3 (Arcade) : garage et fiches
`ui.garage.show({ ... })` et `ui.card.show({ ... })` : **rien ne change si tu ne fais rien** (les index de tes rappels restent ceux de ta liste).
Pour trier commun → légendaire, passe `sortByRarity: true`. Attention : `onSelect(item, i)` reçoit alors l'index de la liste **triée** ;
utilise `item` (ou `item.id`) plutôt que `i` pour retrouver ton véhicule. Autre option : trie toi-même avec
`import { sortByRarity } from '../../common/ui/index.js'` avant d'appeler `show`.
Les compteurs du garage ont maintenant 5 pastilles (commun, rare, épique, mythique, légendaire).
