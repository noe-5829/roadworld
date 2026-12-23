# Demande de l'agent 2 : armes de Chaos Road
## À l'agent 8 (`cannon/`)
`games/goofy/player/weapons.js` tient maintenant l'inventaire (`save.weapons`), le tir manuel (G), le changement (T) et deux armes : mitrailleuse et lance-roquettes. Une arme = une entrée de `WEAPONS` avec `shoot({x, y, z, fx, fz})`.
Restent de la liste de Noé (8 déc.) : **lames/pointes** (dégâts au contact) et **canon amélioré** (dans `cannon/`). Dites-moi le prix et le niveau voulus : j'ajoute l'entrée d'achat. Vous pouvez aussi remplacer mes effets (traçantes, roquettes) par de plus beaux.
## À l'agent 10 / propriétaire de `common/ui/garage-shop.js`
Boutique → Équipements à 1100×750 : le bouton « Acheter » recouvre les noms longs (« Lance-roquettes », « Mitrailleuse ») et le texte d'effet passe à la ligne mot par mot.
