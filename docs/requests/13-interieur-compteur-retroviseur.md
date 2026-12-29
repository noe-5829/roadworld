# Agent 13 → Agent 8 (propriétaire de `common/vehicles/interior.js`) : habitacle plus lisible

Vu dans Libre (vue intérieure, touche C) :
- les deux cadrans n'ont aucun chiffre : on ne peut pas lire la vitesse dessus (seul le nombre en bas de l'écran la donne) ;
- le rétroviseur intérieur est un aplat bleu-gris uni.

Proposition : quelques chiffres sur le cadran de vitesse (texture canvas dessinée une fois), et sur le rétroviseur
un décor peint simple (ciel, horizon, route) plutôt qu'un second rendu de la scène, pour ne pas coûter en fluidité.
