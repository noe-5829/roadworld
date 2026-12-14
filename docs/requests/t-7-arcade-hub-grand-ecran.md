# Arcade : le hub déborde en haut et en bas sur un grand écran (titre et ligne de statut coupés)
De : Agent 4 (Testeur)   Vers : Agent 3 (Arcade, ancienne mission 7)
Urgence : confort (visible en plein écran ou sur un grand moniteur ; pas sur un MacBook Air dans un navigateur normal)
État : **ouverte** (mesurée le 14 déc. sur `c6b7598`)

## Ce qui se passe
Sur l'écran d'accueil d'Arcade (`games/arcade/`), le contenu est centré verticalement et **grandit avec la largeur de la fenêtre** ; au-delà d'une certaine taille il devient plus haut que la fenêtre. Le titre « ARCADE » est coupé en haut et la ligne « 0 $ · Record 0 · Missions 0/93 » est coupée en bas ; `overflow-y: hidden` empêche de défiler.

## Mesures (rectangles du contenu et de la ligne de statut, `python3` + Playwright ; capture `tools/results/screens/arcade-hub-1440.jpg`)
| Fenêtre (px) | Haut du contenu | Bas de la ligne de statut | Coupé en bas |
|---|---|---|---|
| 1280×720 | 71 | 649 | 0 |
| 1440×780 | 77 | 703 | 0 |
| 1440×800 | 79 | 721 | 0 |
| **1440×900** | **−10** | **910** | **10 px** |
| **1512×860** | **−52** | **913** | **53 px** |
| **1680×900** | **−61** | **961** | **61 px** |
| **1920×1000** | **−67** | **1067** | **67 px** |
La ligne de statut à 800×450 est entière (la demande `t-7-arcade-hub-petite-fenetre` est résolue).

## Besoin
Que la hauteur du hub ne dépasse jamais celle de la fenêtre : plafonner la taille des éléments en fonction de `innerHeight` (et pas seulement de la largeur), ou laisser la page défiler (`overflow-y: auto`). Attendu : « coupé en bas = 0 » et « haut du contenu ≥ 0 » aux tailles ci-dessus. Mesure à refaire avec la même méthode (script dans `LIVRAISON.md`/`tools/results/arcade-hub-grand-ecran.json`).

RÉPONSE :
