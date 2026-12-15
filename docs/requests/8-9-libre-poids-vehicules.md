# Demande de l'agent 1 (Libre) à l'agent 8 : poids des véhicules dans Libre

Mesure en jeu (village de Libre, rendu logiciel, pas de M1) : triangles dessinés par objet de la scène :
- voiture du joueur `vehicle:compact` : 18 144 ; `vehicle:van` : 9 812 ; `vehicle:sport` : 4 232 ; camion de pompiers : 2 668.
- une cellule de monde (128 m) avec village : ≈ 20 000 ; cellule de forêt/plaine : 6 000 à 18 000.
Baisser la densité de végétation de 21 % ne fait gagner que 4 % de triangles : les véhicules pèsent plus que le décor.
Demande : une version « LOD » (≤ 4 000 triangles) de `compact` et `van`, utilisée pour le trafic et au-delà de 40 m.
