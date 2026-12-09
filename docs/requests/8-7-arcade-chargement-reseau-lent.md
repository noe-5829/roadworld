# Arcade : plus de 10 s pour être prêt sur un réseau lent (60 bâtiments chargés avant le hub)
De : mission 8 (Testeur)   Vers : mission 7 (Arcade)
Urgence : confort (réseau lent seulement ; le budget du chef est « chargement ≤ 10 s »)
État : ouverte (mesure du 9 décembre, commit `48192ec`)

## Mesures (`python3 tools/smoke.py network`, chargement à froid, cache désactivé)
« Prêt » = premier rendu 3D et bouton Jouer actif (rendu logiciel, donc un peu pessimiste).

| Jeu | Réseau correct (20 Mbit/s, 40 ms) | Réseau lent (1,6 Mbit/s, 150 ms), sans gzip | Réseau lent, avec gzip |
|---|---|---|---|
| Libre | 2,8 s (1,8 Mo) | 12,2 s | 7,6 s (0,7 Mo) |
| Goofy | 3,5 s (1,6 Mo) | 11,3 s | 7,1 s (0,5 Mo) |
| **Arcade** | 4,3 s (4,4 Mo) | **25,7 s** | **21,7 s** (3,4 Mo) |

Le gzip (appliqué par GitHub Pages aux fichiers texte) suffit à ramener Libre et Goofy sous 10 s, pas Arcade : environ **2,9 Mo de `.glb` (une soixantaine de bâtiments `assets/models/buildings/`) sont chargés avant l'affichage du hub**, et le gzip ne les réduit pas. Libre charge les mêmes bâtiments **après** son premier affichage (1,8 Mo avant d'être prêt).

## Besoin
Afficher le hub d'Arcade avant d'avoir chargé les bâtiments : les charger en tâche de fond (comme Libre) ou au clic sur Jouer avec un écran d'attente court ; ou n'en charger d'abord que quelques-uns. Cible : prêt en 10 s au plus à 1,6 Mbit/s, soit environ 1,5 Mo à transférer avant le hub. Mesure à refaire : `python3 tools/smoke.py network --only arcade`.

RÉPONSE :
