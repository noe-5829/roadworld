### Verdict de cette passe (dépôt `main`, commit `05e816e`, 7 décembre : lot 4 et consignes de la vague B)
- **Zéro erreur** (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) sur les **11 pages** testées : menu, Libre, Goofy, Arcade, garage des véhicules, démos créatures / ciel / cascades, vitrine, galerie des modèles et page des triches de Goofy. Pour chaque jeu : 6 s d'attente, lancement de la partie depuis l'écran-titre, 30 s de touches. Aucun plantage d'onglet, aucune requête hors du dépôt, aucune tentative de son.
- **Chargement : tous les jeux sont prêts en moins de 10 s** (Libre 3,4 s, Goofy 2,8 s, Arcade 1,9 s, garage 1,3 s), malgré le rendu logiciel. Blocage au clic sur « Jouer » : 1,4 s (Goofy), 1,7 s (Arcade).
- **Rendu : les trois jeux sont dans les budgets** de `docs/PERFORMANCE.md` (350 appels, 1,2 M de triangles) : Libre 70 appels / 105 k triangles, Goofy 241 / 478 k, Arcade 145 / 321 k. Goofy, qui dépassait le budget d'appels depuis le 5 décembre (401 à 437), est redescendu à 241 avec le lot 4.
- **Hors connexion** : menu, Libre, Goofy, Arcade et la page des triches (qui redirige vers Goofy) démarrent réseau coupé, sans erreur ; précache `6cbe6450a698`, 626 fichiers, aucun absent du cache, aucun fichier chargé par un jeu qui n'y soit pas. Les démos, la vitrine et la galerie sont exclues du précache par choix du chef (`chef/build_root.py`) : non évaluées.
- **365 modèles GLB** : tous se chargent, se dessinent et leurs textures sont lues. Aucun véhicule au-dessus de 20 000 triangles (max 3 294).

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| Arcade : le bas du hub dépasse de 45 px à 800×450 (10 px le 6 déc.) ; tient à 1280×720 (12 px de marge) et au-delà | `8-7-arcade-hub-petite-fenetre` | mission 7 | **ouverte**, mineur |
| Goofy : Q et D ne tournaient pas | `8-6-goofy-touches-qd` | mission 6 | **résolue** (code relu : Q/D tournent, modes sur E/R/X) |
| Goofy : 401 à 437 appels de rendu (budget 350) | `8-6-goofy-poids-rendu` | mission 6 | **résolue** (241 appels, 478 k triangles) |
| Précache sans `games/goofy/tools/` ni `games/arcade/missions/` | `8-chef-precache-dossiers-exclus` | chef | **résolue** (vérifiée hors connexion depuis le 6 déc.) |

Aucun défaut nouveau cette fois-ci. Les demandes résolues sont à clore par leurs destinataires.

### À surveiller (pas de défaut)
- **Créatures** : la démo par défaut (« Tous », catalogue entier) coûte 277 appels / 50 k triangles ; une vue par biome (animaux + une menace) coûte 59 à 73 appels et 10 à 15 k triangles. À surveiller lors du branchement dans Libre et Goofy (budget : 350 appels pour tout le jeu).
- **Modèles Quaternius** : 7 voitures à 6-8 matériaux chacune ; aucune page ne les charge encore (règle d'`OWNERS.md` : 2 matériaux maximum avant usage).
- **Goofy** : `bindings` ne déclare toujours que la pause (dette notée dans `games/goofy/AGENT.md`) : les touches de conduite ne figurent donc pas dans le menu « Commandes » commun.

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu et les triangles sont indépendants du GPU. Le niveau de qualité du jeu s'adapte à ce GPU lent (canvas réduit).
- Le clic sur le canvas n'est pas simulé : il verrouille le pointeur et fait planter Chromium sans écran (option `--click`). Je n'ai pas pu établir si c'est le jeu ou l'environnement.
- Les touches sont envoyées sans lire l'état du jeu : on sait que le jeu ne plante pas, pas qu'il réagit bien à chaque touche. Les captures (`tools/results/screens/`) ont été relues à l'œil pour Libre, Goofy et Arcade ; le virage de Goofy n'a pas été mesuré (vérifié par le code).
- « Prêt à jouer » = le dernier de deux instants (premier rendu 3D, bouton « Jouer » actif) ; le temps de génération du monde après « Jouer » n'est mesuré que par son blocage maximal.
- `menu/index-racine.html` est le gabarit du menu racine (chemins relatifs à la racine) : non testé en tant que page.
- Hors connexion testé en http sur `localhost`, pas en https sur GitHub Pages.
