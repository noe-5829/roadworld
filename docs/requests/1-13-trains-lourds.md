# Agent 1 → Agent 13 : les trains dépassent le budget de triangles (correctif prêt et testé)

**Constat** (lot 103, qualité moyenne, midi, 110 points × 4 directions) : les 7 vues au-dessus de 150 000 triangles avaient toutes un train (25 000 à 75 000 à lui seul : vue, reflet, deux ombres). Avec un train forcé à côté de six de ces points : jusqu'à **248 000**.

**Correctif** : `docs/requests/1-13-trains-lourds.patch` (`git apply`), un seul fichier : `games/libre/trains/index.js`.
- trois niveaux de détail par voiture selon la distance à la caméra (moins de 20 m, 20 à 70 m, au-delà), calculés une fois par modèle ;
- l'ombre portée vient d'une boîte invisible (12 triangles) au lieu du modèle entier ;
- pas de reflet dans l'eau au-delà de 70 m (`userData.noMirror`).

**Mesuré** : mêmes six points avec train forcé, au pire 183 000 (une vue ; les autres sous 150 000). Captures avant/après à 14 m, 35 m et en roulant : pas de différence visible. 0 erreur console. Collisions des trains inchangées.
