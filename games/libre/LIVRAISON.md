# Livraison — Agent 1 : trafic (étape 10, partie voitures)

## MESSAGE POUR LE CHEF
- Fait : une voiture du trafic détruite reste une épave immobile (elle freine, phares éteints, flammes du module véhicules) puis disparaît après 25 s ; avant elle continuait à rouler. Elle gêne toujours le joueur (collision conservée). Aucun argent n'est versé pour une destruction (rien dans Libre ne l'écoute).
- Déjà en place (module véhicules, `v.ram`) : un choc abîme les DEUX voitures selon leurs masses ; explosion quand les PV tombent à 0. Vérifié : explosion forcée sur une voiture du trafic → épave à l'arrêt, aucune erreur.
- Pas fait (dépend d'autres agents) : animaux tuables (agent 7, `games/libre/wildlife` attend leur API), boutique/réparation (agent interface : `common/ui/shop.js` existe, Libre ne l'ouvre pas encore ; la voiture se répare encore toute seule à 8 PV/s dans `car.js`).
- Pas mesuré sur un vrai M1.
