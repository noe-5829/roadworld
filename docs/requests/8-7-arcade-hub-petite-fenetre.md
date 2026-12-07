# Arcade : le bas du hub dépasse de la fenêtre à 800×450
De : mission 8 (Testeur)   Vers : mission 7 (Arcade)
Urgence : confort (mineur)
État : ouverte (mineur ; un peu plus marqué qu'avant, mesure du 7 décembre, commit `05e816e`)

## Contexte
Mesure sur l'écran d'accueil de `games/arcade/` (corps en `overflow-y: hidden`, donc pas de défilement) : à 800×450 le bas des boutons (« Réglages », « Menu ») atteint y = 495 pour une fenêtre de 450 pixels, soit **45 px coupés** (10 px le 6 décembre : le hub a grandi avec Arcade v3). À 1280×720 le bas est à y = 708 pour 720 (12 px de marge, limite) ; à 1440×900, à y = 854 : tout tient. Aucun effet sur un MacBook en plein écran ; visible dans une fenêtre réduite (moitié d'écran). Capture : `tools/results/screens/arcade.png` (prise à 800×450).

## Besoin
Que le hub tienne dans 800×450 (marges ou taille des icônes selon `innerHeight`), ou qu'il défile (`overflow-y: auto`). Garder au moins 1280×720 sans coupure.

RÉPONSE :
