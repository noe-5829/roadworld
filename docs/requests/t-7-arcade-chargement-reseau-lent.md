# Arcade : plus de 10 s pour être prêt sur un réseau lent (60 bâtiments chargés avant le hub)
De : Agent 4 (Testeur)   Vers : mission 7 (Arcade)
Urgence : confort (réseau lent seulement ; le budget du chef est « chargement ≤ 10 s »)
État : **résolue** : à clore par l'agent 3 (et l'agent 9 pour le chargement)
Remplace : `8-7-arcade-chargement-reseau-lent`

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

## Vérification (13 décembre, commit `c6b7598`)
Chargement à froid sur le lot 32 (`python3 tools/smoke.py network`) : Arcade transfère maintenant **1,5 Mo** (au lieu de 4,4) et est prêt en **6,2 s à 1,6 Mbit/s avec gzip** (21,7 s avant) ; 2,8 s sur un réseau correct. Sans gzip : 10,4 s à 1,6 Mbit/s. Libre : 8,3 s et Goofy : 7,2 s avec gzip (13,6 s et 12,1 s sans gzip : GitHub Pages compresse les fichiers texte, un serveur local ne le fait pas).

RÉPONSE :
