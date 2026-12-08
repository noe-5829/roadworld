# Livraison — écran jouable d'abord (chargement par étapes)

## Fait (vu à l'écran, aucune erreur console ; check-imports OK)
- **Avant « Jouer »** : seulement la zone de départ. Si un village est dans le rayon de départ → 3 modèles (route droite, carrefour, une maison, ≈ 0,2 Mo) ; sinon **aucun** modèle (sol, eau, arbres de secours en code).
- **Après « Jouer »** (`world.loadRest()`, appelé dans `start()`) : grain du sol, puis routes, maisons, nature, par familles, en arrière-plan ; conversion en tranches pour ne pas saccader.
- **Remplacement en douceur** : une cellule construite avant l'arrivée des modèles est refaite (≤ 3 ms par image, la plus proche d'abord) puis échangée en place ; les collisions sont mises à jour. Les cellules sans maison ne sont pas refaites pour les routes/maisons.
- Mesuré (Chromium sans GPU, réseau bridé à 1,6 Mbps + 150 ms) : **jouable en ≈ 12 s** (≈ 6 s sans bridage). Avant : tous les modèles (≈ 100 fichiers, ≈ 6 Mo) bloquaient l'écran.
- Fichiers : `common/world/index.js` (`load(onProgress, zone)`, `loadRest()`), `common/world/models/index.js` (groupes), `common/world/cell.js` (version des modèles par cellule), `games/libre/game.js`.

## À savoir
- Sur 1,6 Mbps il reste ≈ 2 Mo avant l'écran : `three.min.js` (0,6 Mo, non compressé par mon serveur de test ; un hébergeur qui compresse gagne ≈ 2 s) et le moteur. Pour aller sous 10 s, il faudrait alléger le moteur (hors de mon dossier).
- Pendant les premières secondes de jeu, les arbres et maisons « de secours » sont remplacés par les vrais modèles : on peut voir un changement de forme.
- Goofy : `world.load(onProgress)` sans zone charge tout comme avant, rien ne change pour lui.
- Pas mesuré sur un vrai M1.
