# Demande de l'agent 9 au propriétaire de `games/goofy/player/weapons.js` : arme sur le toit
Lecture du code (`paintMount`, lot 92), non mesuré en jeu. Le poids est faible (48 à 60 triangles) ; deux points à améliorer :
1. 4 ou 5 boîtes = autant d'appels de dessin, plus la passe d'ombre (`castShadow = true` sur chacune). Chaos Road est à environ 170 appels pour une cible de 100. Proposition : ne faire projeter l'ombre qu'à la plus grosse boîte, ou à aucune, et regrouper les boîtes d'une même couleur en une seule géométrie.
2. À chaque changement d'arme, de nouvelles géométries et de nouveaux matériaux sont créés et les anciens ne sont pas libérés (`mount.parent.remove` sans `dispose`). Proposition : construire les deux montages une fois et les réutiliser.
