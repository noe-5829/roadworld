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


---

# LIVRAISON agent 13 (Libre)

## MESSAGE POUR LE CHEF
Base : `main` d581af5. Tout est dans games/libre/, rien à supprimer. Aucune de mes modifications n'est déjà sur `main` (sauf la vitesse, déjà intégrée au lot 85).
check-imports échoue déjà sur `main` seule : `games/libre/traffic/index.js:5` importe `common/world/city-lights.js`. Il faut exporter `redAhead` depuis `common/world/index.js` (hors de mon périmètre).
Aucun essai au volant par un joueur, ni sur une vraie machine.

## Fichiers
- games/libre/game.js (modifié) : voiture cassée, dépanneuse, état sauvegardé, alertes d'usure, aide H, touches L, V, M, mode photo.
- games/libre/drive/car.js (modifié) : dégâts doublés, vitesse réduite sous 75 % de santé.
- games/libre/balades.js (nouveau) : livraisons, points de vue, mât vert de destination.
- games/libre/carte.js (nouveau) : carte des grandes routes, destination au clic.
- games/libre/AGENT.md (modifié) : règle de la voiture cassée.
- games/libre/LIVRAISON.md (modifié) : ces notes ajoutées après les anciennes.

## Comment le voir en jeu
- Casser la voiture (chocs répétés) : on sort à pied, F appelle la dépanneuse.
- H : liste des touches. L : livraison, s'arrêter au mât vert. V : point de vue, puis P sur place.
- M : carte, clic pour une destination. En mode photo, H masque le texte.

## Vérifié (clone neuf + mes fichiers, rendu logiciel)
- check-licenses OK ; smoke libre : 0 erreur ; check-imports : seule l'erreur déjà présente sur `main`.
- Livraison et point de vue payés (voiture téléportée) ; casse, éjection, dépanneuse ; pause avec la carte ouverte.
- Vérifié pendant le développement : clic sur la carte, photo sans texte, voiture cassée conservée au rechargement.

## Limites et choix
- Trajet complet au volant non réussi par le pilote de test : à essayer.
- La dépanneuse vient de partout ; sans assez d'argent, elle prend le reste.
- Carte sans routes secondaires ni villes ; une destination de la carte disparaît sans message à l'arrivée.
- L'écran « Commandes » du menu pause n'a pas été vérifié pour les nouvelles touches.
- Pas commencé : stations-service, bosses plus visibles (agent 8).

---

# Agent 13 : carte (tâche 1, après le lot 104)

## MESSAGE POUR LE CHEF
Fait : destination sur toutes les routes, message à l'arrivée, trajet vert tracé sur la carte le long des routes (`carte.js`, `balades.js`).
Vérifié en rendu logiciel : clic sur une petite route, trajet affiché, arrivée (voiture téléportée), check-imports, check-licenses, smoke libre.
Limites : le trajet suit le quadrillage sans chercher le plus court ; pas de guidage à chaque carrefour dans le monde (mât et distance seulement) ; pas d'essai au volant.

**Tâche 2 (boutique et garage)** : la touche B ouvre la boutique commune (celle du menu Échap) ; le garage (G) reprend ses lignes et boutons. Vérifié : ouverture des deux, un achat (5000 $ → 4880 $). Changement de véhicule et de couleur non essayé.

**Tâche 3 (stations-service)** : `stations.js`, un atelier (OpenBarn) tous les 1400 m au bord des grandes routes, K répare (payant).
