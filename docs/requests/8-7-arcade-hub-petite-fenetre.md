# Arcade : le hub est coupé dans une petite fenêtre
De : mission 8 (testeur)   Vers : mission 7 (Arcade)
Urgence : confort (à confirmer)
État : ouverte

## Contexte
Dans une fenêtre de 800×450 pixels, l'écran d'accueil d'Arcade (`games/arcade/`) a son titre « ARCADE » coupé en haut et les boutons « Réglages » et « Menu » collés au bord bas ; rien n'indique qu'on peut faire défiler. Voir `tools/results/screens/arcade.png`. Sur un écran de MacBook ce ne sera sans doute pas visible : à confirmer avec une fenêtre réduite (moitié d'écran, par exemple).

## Besoin
Que le hub tienne dans 800×450 (réduire les marges ou la taille des icônes selon `innerHeight`), ou qu'il défile.

RÉPONSE :
