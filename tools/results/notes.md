### Ce qui va bien
- Les cinq pages (menu, Libre, Goofy, Arcade, Garage) se chargent et se jouent 36 s (6 s d'attente, lancement de la partie, 30 s de touches) **sans aucune erreur** : ni `pageerror`, ni `console.error`, ni `requestfailed`, ni réponse HTTP ≥ 400.
- Aucune requête hors du dépôt (pas de CDN), aucune tentative de son (`AudioContext`, `HTMLMediaElement.play`).
- Les 365 modèles GLB se chargent, se dessinent et leurs textures (`colormap.png` 512×512) sont lues. Aucun véhicule ne dépasse le budget de 20 000 triangles (max : 3 294).

### Défauts trouvés (demandes écrites dans `docs/requests/8-*.md`)
1. **Hors connexion, Goofy et Arcade ne démarrent pas** : `chef/build_root.py` exclut tout dossier nommé `tools` ou `missions`, à n'importe quelle profondeur ; `games/goofy/tools/` et `games/arcade/missions/` ne sont donc pas dans `precache.json`. → `8-chef-precache-dossiers-exclus.md` (bloquant).
2. **Goofy : Q et D ne tournent pas** (ils changent de mode ; seules les flèches tournent). Contredit la règle du 4 décembre. → `8-6-goofy-touches-qd.md`.
3. **Goofy est lourd** : 437 appels de rendu (p95) pour un budget de 350, 1,16 M de triangles pour 1,2 M, pic de ~2 000 appels au lancement. → `8-6-goofy-poids-rendu.md`.
4. **Arcade : hub coupé en petite fenêtre** (800×450). À confirmer sur une fenêtre réelle. → `8-7-arcade-hub-petite-fenetre.md` (confort).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s ne représentent pas un MacBook M1. Seuls les appels et les triangles sont fiables. Le palier de qualité du jeu s'adapte à ce GPU lent (canvas réduit à 480×270 dans Goofy, Arcade, Garage), ce qui fausse aussi les mesures de fluidité.
- Le **clic sur le canvas** n'est pas simulé : il verrouille le pointeur et fait planter l'onglet de Chromium sans écran (reproduit trois fois sur Libre). Je n'ai pas pu établir si c'est le jeu ou l'environnement ; Noé peut le vérifier en jouant à la souris dans un vrai navigateur.
- La conduite est simulée par touches brutes, sans lire l'état du jeu : on sait que le jeu ne plante pas, pas qu'il réagit bien à chaque touche (sauf pour Q/D de Goofy, établi par lecture du code).
- Non confirmé : un bouton sous « JOUER » dans l'écran-titre de Goofy a l'air brouillé sur la capture (`tools/results/screens/goofy.png`). Peut venir de la police en rendu logiciel.
- Avertissement du chargeur (vendor, mission 1), sans effet visible : `KHR_texture_transform` « Custom UV sets » non géré, 185 fois (tous les modèles Kenney texturés).
