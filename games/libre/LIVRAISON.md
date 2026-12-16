# Livraison Libre — lot 65 (= lot 63 cultures/interface, non fusionné, + lignes d'arrêt)

## MESSAGE POUR LE CHEF
**Fait**
- NOUVEAU : lignes d'arrêt blanches 12 m avant chaque carrefour entre deux autoroutes (`common/world/cell.js`), vues en capture à (1400,28). Carrefours arrondis déjà en main. Smoke libre 0 erreur (194 k tris), arcade 0 erreur.
- Le reste de ce zip est le lot 63 : il n'était pas encore dans main.
- Cultures et nénuphars (`common/world/crops.js`, nouveau) : blé (`Wheat`), maïs (`Corn_1`) en champs de prairie, nénuphars (`Lilypad`) dans les eaux peu profondes. InstancedMesh, rayon de dessin 24 m, plafonds 40/30/36 instances (≤ ~40 k triangles seulement quand on est dans un champ). Vu en capture (nénuphars sur un lac, maïs en bord de champ). Code commun : Chaos Road en profite aussi.
- Poids compensé : joueur Libre en détail `normal` (≈ 9 500 triangles au lieu de 18 000), fleurs ≤ 18 et buissons ≤ 18 par cellule (avant 29 et 26). Smoke : 198 k triangles (avant 202–214 k) : baisse faible, pas de ≤ 150 k.
- Interface de Libre : garage avec `icon('lock')` (plus d'émoji), aide plus courte, « En vol : X descendre · Espace monter · E atterrir » affiché pendant le vol, heure retirée du HUD (le compteur de vitesse du HUD commun est déjà centré en bas), menus (journal, garage, boutique) utilisables en caméra libre.
- Descente de voiture : impossible en vol, en l'air ou au-dessus de 1,5 m/s (message) ; on sort à 3 m côté gauche et une boîte autour de la voiture empêche de la traverser ; voiture freinée à pied.
- Bouleaux d'automne : ≈ 1 sur 4 (jaune, orange, rouille) au lieu de 1 sur 10.
- Panneaux (`signs.js`) et fumée de cheminée (villages) existaient déjà en code : rien à ajouter.
- Smoke : libre 0 erreur, arcade 0 erreur ; check-imports, check-licenses OK.
**Pas fait**
- Véhicules : pas de vrai LOD, seulement le joueur à 9 500 triangles ; le trafic était déjà en détail bas. ≤ 6 k non atteint.
- POV (vue intérieure) à la bonne taille : non vérifié. Écran d'accueil et pause « Quitter » : non retouchés. PNJ communs, largeur et marquages (suite), bloc D (hors code commun déjà partagé).
- Aucune mesure sur vrai M1 (rendu logiciel). Le test automatique attendait l'heure à l'écran : retirée, le script de capture local a été adapté.
**Bloquant** : rien.
