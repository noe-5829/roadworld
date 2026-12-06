### Verdict de cette passe (dépôt `main`, commit `2f12862`, 6 décembre)
- **Zéro erreur** (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) sur le menu, Libre, Goofy, Arcade et le garage : 6 s d'attente, lancement de la partie, 30 s de touches. Aucune requête hors du dépôt, aucune tentative de son.
- **Chargement : tous les jeux sont prêts en moins de 10 s** (Libre 2,7 s, Goofy 3,3 s, Arcade 2,0 s, garage 1,1 s), malgré le rendu logiciel qui compile les shaders sur le processeur.
- **Hors connexion** : menu, Libre, Goofy et Arcade démarrent réseau coupé, sans erreur ; le précache est complet (598 fichiers, aucun absent du cache, aucun fichier chargé par un jeu qui n'y soit pas). Le garage et `legacy/` sont exclus du précache par choix du chef (`SKIP_ANY` / `SKIP_ROOT` de `chef/build_root.py`) : non évalués.
- **365 modèles GLB** : tous se chargent, se dessinent et leurs textures sont lues. Aucun véhicule au-dessus de 20 000 triangles (max 3 294).
- Aucun jeu ne charge encore les 7 voitures Quaternius (6 à 8 matériaux chacune) ; la règle d'`OWNERS.md` (2 matériaux maximum avant usage) jouera au premier usage.

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| Goofy : Q et D ne tournent pas (ils changent de mode ; seules les flèches tournent) | `8-6-goofy-touches-qd` | mission 6 | ouverte (code inchangé depuis le 5 déc.) |
| Goofy : 409 appels de rendu (budget 350), 1,15 M de triangles (budget 1,2 M) | `8-6-goofy-poids-rendu` | mission 6 (copie mission 5) | ouverte (437 le 5 déc., 401 à 409 le 6 déc.) |
| Arcade : le bas du hub dépasse de 10 px à 800×450 | `8-7-arcade-hub-petite-fenetre` | mission 7 | ouverte, mineur |
| Précache sans `games/goofy/tools/` ni `games/arcade/missions/` | `8-chef-precache-dossiers-exclus` | chef | **résolue**, vérifiée par le test hors connexion (à passer à « faite ») |

### Évolutions depuis le 5 décembre
- Libre : 61 k → 123 k triangles (monde commun `common/world/`), 47 appels : très au-dessous du budget.
- Arcade v2 : 23 k → 293 k triangles, 131 appels (ville en modèles GLB) : dans le budget.
- Goofy ne charge toujours aucun modèle GLB (le module véhicules n'est pas branché).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu et les triangles sont indépendants du GPU. Le niveau de qualité du jeu s'adapte à ce GPU lent (canvas réduit à 480×270 dans Goofy, Arcade et le garage).
- Le clic sur le canvas n'est pas simulé : il verrouille le pointeur et fait planter Chromium sans écran (option `--click`). Je n'ai pas pu établir si c'est le jeu ou l'environnement.
- Les touches sont envoyées sans lire l'état du jeu : on sait que le jeu ne plante pas, pas qu'il réagit bien à chaque touche (Q/D de Goofy : établi par lecture du code).
- « Prêt à jouer » = le dernier de deux instants (premier rendu 3D, bouton « Jouer » actif) ; le temps de génération du monde après « Jouer » n'est mesuré que par son blocage maximal.
- Les mesures varient un peu d'une passe à l'autre (Goofy : 401 à 409 appels, parce que la séquence de touches mène la voiture à des endroits différents).
- Hors connexion testé en http sur `localhost`, pas en https sur GitHub Pages.
