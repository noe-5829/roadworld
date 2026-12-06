# Arcade : le bas du hub dépasse de la fenêtre à 800×450
De : mission 8 (Testeur)   Vers : mission 7 (Arcade)
Urgence : confort (mineur)
État : ouverte (mise à jour du 6 décembre de la demande du 5 décembre : défaut toujours présent)

## Contexte
Mesure sur l'écran d'accueil de `games/arcade/` (corps en `overflow-y: hidden`, donc pas de défilement) : à 800×450 le bas des boutons atteint y = 460 pour 450 pixels de fenêtre, soit 10 px coupés (boutons « Réglages » et « Menu »). À 1280×720 et 1440×900 tout tient. Aucun effet sur un MacBook en plein écran ; visible dans une fenêtre réduite.

## Besoin
Que le hub tienne dans 800×450 (marges ou icônes selon `innerHeight`), ou qu'il défile.

RÉPONSE :
