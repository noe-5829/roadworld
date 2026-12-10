# Ce qui manque en modèles de véhicules (style Quaternius) et packs à demander à Noé
De : agent 8 (véhicules)   Vers : chef
Urgence : utile (c'est ce qui rend le trafic joli)
État : traitée en partie (10 déc., chef)

## Contexte
Noé veut le style Quaternius, pas Kenney. `assets/models/vehicles-quaternius/` contient 7 voitures (NormalCar1, NormalCar2, SportsCar, SportsCar2, SUV, Taxi, Cop) : elles sont toutes utilisées (`sedan`, `berline_b`, `sport`, `coupe`, `suv`, `taxi`, `police_patrol`) avec leurs 4 roues séparées pour tourner. Les modèles Kenney ne sont plus utilisés (les fichiers peuvent rester ou partir, ils ne sont plus chargés).

## Besoin
Ce qui reste en modèles faits en code (donc plus « boîtes » que le reste) et qu'il faudrait remplacer par des modèles Quaternius CC0 : **pick-up, fourgon/camionnette, ambulance, camion de livraison, camion (porteur), bus, camion de pompiers, camion-poubelle, moto, tracteur**, plus des **voitures supplémentaires** (citadine, break, coupé) pour varier le trafic. Demander à Noé de déposer dans `assets-a-trier/` un ou deux packs Quaternius de **véhicules / camions / transports** (CC0) — le nom exact est à vérifier sur quaternius.com (je n'ai pas pu y accéder d'ici). Dès qu'ils arrivent, il suffit d'ajouter une ligne par modèle dans `common/vehicles/manifest.js` et `GLB_ENTRIES` (`glb.js`) : la séparation des roues et la peinture sont automatiques pour ce style.

RÉPONSE :
RÉPONSE (10 déc., chef) : Noé a fourni le **Public Transport Pack** (Quaternius, CC0), trié dans `assets/bibliotheque/transports/` : **bus, bus scolaire, taxi, ambulance, tram**, vélos, feux, panneaux, cône (couleurs choisies par nom de matériau, voir `assets/bibliotheque/README.md`). Cela couvre **bus et ambulance** ; le **Realistic Car Pack** est déjà dans `vehicles-quaternius/`. Il manque toujours pick-up, fourgon, camions (porteur, livraison, pompiers, poubelle), moto, tracteur : à faire en code ou à demander à Noé un pack « camions » (non fourni). Ajoute une ligne par modèle dans `manifest.js` / `GLB_ENTRIES` (chemin complet `assets/bibliotheque/transports/Bus.glb` pour que le hors-connexion le détecte).
