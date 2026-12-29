### Fin de la liste du 28 déc. (lot 108)
**Sessions de 4 minutes** (trop courtes pour conclure au-delà) :

| Jeu | Distance | Mémoire JS | Textures | Géométries | Erreurs |
|---|---|---|---|---|---|
| Chaos Road | 15,6 km | 16 → 22 Mo | 6 → 13 | 111 → 322 | aucune |
| Libre | 5,8 km | 15 → 16 Mo | 7 → 8 | 125 → 137 | aucune |
| Arcade | 2 min en jeu | 9 → 12 Mo, puis 5 Mo après avoir quitté | 3 | 156 → 227, puis 56 | aucune |

- La fuite de textures des animaux (Chaos Road) ne se voit plus.
- Géométries de Chaos Road : la hausse vient surtout des caches du trafic (436 géométries en cache sur 495 en carte graphique), qui se remplissent avec les modèles et les couleurs rencontrés. **Pas de fuite établie.** À revoir sur une longue partie : le cache doit plafonner.
- Compléments de la tâche 1 : Échap ferme le garage de Libre sans ouvrir la pause ; un seul Échap quitte la pause depuis Boutique, Commandes ou Réglages (Libre, Chaos Road ; Commandes et Réglages pour Arcade). Fins de partie et réparation regardées en 1920×1080 : rien à signaler.

### Référence de performance (lot 108, 29 déc.)
`lot --update-ref` sur `139ef35` : 11 pages sans erreur. Valeurs à l’arrêt, comparées à l’ancienne référence (lot 88) :

| Page | Triangles (lot 88 → 108) | Appels de rendu |
|---|---|---|
| Libre | 89 k → 48 k | 51 → 64 (+25 %) |
| Chaos Road | 419 k → 141 k | en baisse ou stables |
| Arcade | 39 k → 23 k | 60 → 68 (+13 %) |

La hausse des appels de Libre et d’Arcade couvre vingt lots de nouveautés ; elle n’a pas été attribuée à un lot. Elle est désormais dans la référence.

### Vérification des lots 103 à 108 (28 déc.)
- **Défaut** : Chaos Road, Échap sur « Voiture détruite » ouvre la pause par-dessus (`t-2-pause-sur-ecran-de-mort`, patch vérifié).
- Arcade, fin de partie (« Épave ») : pas de pause par-dessus.
- Échap ferme : carte, journal, boutique, aide de Libre ; voitures de Chaos Road ; carte d’Arcade (vu au lot 106). **Non concluants** : garage de Libre et onglets de la pause (mon essai ne les a pas atteints).
- Libre, voiture en panne (lot 106) : la panne reste après rechargement, F appelle la dépanneuse, qui répare même sans assez d’argent. Pluie : rien d’anormal à l’image.
- Rampes (lot 106, puis passage lent au lot 108) : passées sans envol. Le mode `rampes` utilise maintenant un navigateur neuf par essai : les dégâts passaient d’un essai à l’autre par la sauvegarde.
- **Pas fait** : référence de performance (`lot --update-ref`) et sessions de 4 minutes (tâches 2 et 3).

### État au lot 102 (27 déc.) : lire ceci d’abord
Vérifié sur `main` 87a087b (lot 102) avec ce `smoke.py` : `check-imports` et `check-licenses` OK ; Libre, Chaos Road et Arcade sans erreur ; hors connexion OK.

- **Réparés** : `check-imports` ; police de Chaos Road (5 étoiles sur 5).
- **Ouverts** : envol sur les rampes de Libre (23,7 et 25,4 m à 34 km/h) ; textures d’os des animaux (d’après le code).
- Les sections qui suivent datent de lots antérieurs, de la plus récente à la plus ancienne.

### Écrans des trois jeux en 1210×756 et 1920×1000 (lots 102 et 103, 27 déc.)
Parcourus au lot 102, défauts revérifiés au lot 103 : menu et réglages ; Libre (accueil, jeu, carte, journal, aide, garage, boutique, pause) ; Chaos Road (accueil, jeu, voitures, pause) ; Arcade (accueil, garage, personnage, missions, secrets, jeu, carte, pause).

Défauts (petits) :
- Arcade, Personnage à 1920 : « ASTRONAUTE » déborde ; « ROBOT R-8 » mal coupé (`t-12`).
- Arcade : M ouvre la carte sans la refermer (`t-12`).
- Libre, carte : le compteur de vitesse pointe sous le panneau (très mineur, agent 13). Au lot 102 le bandeau d’aide dépassait aussi ; plus vu au lot 103.

**Sessions de 4 min (lot 102)** : Chaos Road 14,6 km, mémoire 16 → 22 Mo, textures 8 → 56 (cohérent avec la fuite `t-7`), aucune erreur ; Libre 2,8 km, mémoire 14 → 15 Mo, textures 8 → 11, aucune erreur.

**Arcade** (lot 103, `soak --game arcade --minutes 4` : environ 2 min 30 sur l’accueil puis 1 min 20 en jeu) : mémoire 9,5 → 10 Mo en jeu, 5,8 Mo après avoir quitté (point de départ : 5,7), textures stables à 3, géométries 170 → 181, aucune erreur. Pas de fuite visible sur une durée aussi courte.

**Pas fait** : les 10 minutes de jeu par jeu de la consigne ; missions du lot 97 et hélicoptères de police d’Arcade en situation.

### Arcade : gains du robot (lot 96, 27 déc.)
Nouveau : `python3 tools/smoke.py joueur-arcade`. Voiture de départ, parties de 200 s.

| Style | $/min | dont prime unique | Véhicules détruits |
|---|---|---|---|
| chasseur (fonce sur le plus proche) | 435 | 1 200 $ d’un œuf | 0 |
| promeneur | 52 | aucune | 0 |

Sans l’œuf, le chasseur est à environ 75 $/min. **Ces chiffres ne mesurent pas ce que gagne un joueur** : le robot ne suit pas les missions, ne va pas chercher les bonus et vise mal. Ils ne permettent pas de juger les prix (700 à 46 000 $).

Constat mesuré : à 108 km/h, un choc de la voiture de départ retire 2 à 45 points de vie à un véhicule qui en a environ 400 (9 essais). Détruire une voiture demande donc une dizaine de chocs ou bien plus. La voiture de départ n’est pas armée (seuls le char et le camion lance-flammes le sont). À confirmer : est-ce voulu ?

### Chocs contre les obstacles (Libre, lot 96, 26 déc.)
Nouveau : `python3 tools/smoke.py chocs`. 189 chocs (arbres, rochers, bâtiments ; 40, 90 et 160 km/h ; départ, ville, collines), physique avancée sans dessin.

**Aucun défaut de collision confirmé** : aucune traversée d’obstacle, aucune voiture restée coincée. Deux cas suspects à 160 km/h, écartés : en ville, non reproduit (la voiture ne quitte pas vraiment le sol) ; dans les collines, l’envol vient du relief.

Pour information : dans les collines, **sans obstacle**, 6 trajets sur 80 à 160 km/h montent de plus de 10 m (jusqu’à 53 m) ; aucun à 40 ou 90 km/h. Peut-être voulu (les sauts rapportent).

Limites : Libre seulement, voiture de départ, ni chocs entre véhicules ni barrières de route identifiées à part.

### Rampes et plaques de vitesse (Libre, lot 96, 26 déc.)
Nouveau : `python3 tools/smoke.py rampes` (alerte et code de sortie 1 en cas d’envol à petite vitesse).

**Bug sérieux : entre 24 et 52 km/h, la voiture peut s’envoler de 8 à 56 m** en heurtant la paroi de la descente. Détail et correctif vérifié : `docs/requests/t-chef-envol-sur-rampe.md`.

**Correctif révisé (26 déc.)** : ne plus limiter la pente à 0,6 (trop large), mais ignorer les « pentes » de plus de 1,5, qui sont des parois. Envols ramenés à 1,2 m au plus ; pages des trois jeux et figures essayées avec, sur une copie.

À vitesse normale (104 à 189 km/h), les rampes essayées se franchissent. Un joueur qui passe sur la plaque est accéléré avant la rampe ; le bug touche surtout celui qui freine après la plaque ou roule lentement. Les rampes n’existent que dans Libre.

### Longues parties : mode endurance (lot 96, 26 déc.)
Nouveau : `python3 tools/smoke.py endurance --minutes 60` (`--only goofy,libre`). Le robot suit la route, repart après une épave ; relevés de mémoire et d’objets 3D dans `tools/results/endurance-<jeu>.json`, écrits au fil de l’eau.

Essais de 4 min seulement (limite de l’environnement de l’agent 4) : **trop courts pour conclure sur la mémoire**.

| Jeu | Distance | Mémoire JS | Textures | Blocages / erreurs |
|---|---|---|---|---|
| Chaos Road | 18,2 km | 15 à 18 Mo | 9 → 64 | aucun |
| Libre | 5,2 km | 13 à 14 Mo | 7 à 10 | aucun |

**Un défaut trouvé** : les textures d’os des animaux ne sont pas libérées (`docs/requests/t-7-fuite-textures-animaux.md`), correctif vérifié. Gravité faible.

### Figures et sauts (lot 96, 26 déc.)
Nouveau : `python3 tools/smoke.py figures` (`--only goofy,libre`). Le script soulève la voiture, tient les vraies touches (ZQSD dans Chaos Road, flèches dans Libre), puis lit les annonces et l’argent versé.

**Tout passe dans les deux jeux** : saut simple payé ; salto arrière, salto avant, tonneau et vrille reconnus et payés ; un salto arrêté à moitié affiche « Raté » (le saut reste payé).

Limites : la voiture est soulevée par le script (26 m dans Libre, 14 m dans Chaos Road), les rampes du jeu ne sont pas essayées ; les montants dépendent de la série en cours et ne se comparent pas entre eux. Deux roues et les flèches dans Chaos Road (non reliées à la conduite, ZQSD seulement) ne sont pas essayés.

**Lot 96 : ÉCHEC (2)**, les deux connus : `check-imports` (t-13) et police de Chaos Road à 4 étoiles sur 5. 11 pages sans erreur, hors connexion OK, 7 scénarios sur 8.

### Une commande, un verdict (lot 95, 25 déc.)
`python3 tools/smoke.py tout` enchaîne `lot`, `scenarios` et `offline`, puis affiche un seul **OK** ou **ÉCHEC** (code de sortie 1). `--verdict` redonne le verdict sans rien rejouer. Les résultats d’un autre commit sont refusés.

**Lot 95 : ÉCHEC (2)**
- `check-imports` : import interne dans `games/libre/traffic` (demande t-13).
- Police de Chaos Road : 4 étoiles sur 5.

Le reste passe : 11 pages sans erreur, pas de hausse de plus de 10 % face au lot 88, 7 scénarios sur 8, hors connexion. Dans l’environnement de l’agent 4 (limite de 300 s), les trois contrôles ont été lancés un par un puis réunis avec `--verdict` : l’enchaînement complet en une fois **n’a pas été exécuté**. La comparaison visuelle (`vues`) et le robot (`joueur`) n’en font pas partie.

### Équilibre de Chaos Road : mesure en jeu (lot 93, 25 déc.)
**Corrige la version précédente de cette section, qui était fausse** (environ 200 $/min sur la route).

`python3 tools/smoke.py joueur` (`--only tranquille,fonceur`, `--phase` = secondes de jeu) : un robot conduit, repart après une épave et compte l’argent par source. Résultats dans `tools/results/joueur.json`.

| Style | Durée de jeu | Distance | $/min bruts | $/min après remorquages | Épaves |
|---|---|---|---|---|---|
| tranquille | 221 s | 17.1 km | 2380 | 1652 | 5 |
| fonceur | 220 s | 19.6 km | 2089 | 1643 | 3 |
| tranquille | 220 s | 16.6 km | 2061 | 1473 | 4 |

Répartition : police 42 %, voitures percutées 35 %, route 16 %, sauts et figures 8 %. L’hypothèse de 2 000 $/min du barème tient à peu près. Extrapolation : environ 5 min pour la première amélioration (8 000 $), 12 à 14 min pour la Citadine (20 500 $) ; aucune partie n’a duré assez pour les acheter. Limites : trois parties courtes, un robot qui n’achète rien.

Contrôle du lot 93 : ÉCHEC (1), `check-imports` ; 11 pages sans erreur. Scénarios et hors connexion pas rejoués sur ce lot.

### Scénarios de jeu (lot 90, 24 déc.)
Nouveau : `python3 tools/smoke.py scenarios` (`--only` pour en choisir). Code de sortie 1 au moindre échec. Résultats dans `tools/results/scenarios.json`.

| Essai | Résultat |
|---|---|
| Libre : vieille sauvegarde | OK |
| Libre : achat (pneus, 120 $), puis rechargement | OK |
| Chaos Road : vieille sauvegarde | OK |
| Chaos Road : achat d’une Citadine (20 500 $), puis rechargement | OK |
| Chaos Road : police au maximum | **ÉCHEC : 4 étoiles sur 5** (défaut B, agent 14) |
| Arcade : vieille sauvegarde | OK |
| Arcade : amélioration (400 $), puis rechargement | OK |
| Arcade : police au maximum | OK (6 sur 6) |

Ces essais posent une sauvegarde minimale et forcent le niveau de recherche par script : ils ne jouent pas une partie entière. Les figures (flèches) ne sont pas couvertes.

### Lot 90 (24 déc.) : lots 89 et 90
**Contrôle : ÉCHEC (1)** : `check-imports` (`docs/requests/t-13-trafic-import-interne.md`). Les 11 pages sont sans erreur, sans hausse de plus de 10 %. Hors connexion : menu, les trois jeux et les triches OK. La référence reste le lot 88, dernier lot sans échec.

- Étoiles clignotantes (Chaos Road) : OK. Fixes juste après un crime, clignotantes après 20 s sans crime, éteintes quand la recherche finit. Arcade non essayé.
- Feux rouges (Libre) : OK. 300 s de jeu simulées dans la ville en (4200, -7000) : 25 voitures, 9 devant un rouge, 9 arrêtées entre 1,8 et 6,5 m du feu, aucun passage au rouge détecté. Trafic avancé par le script, sans dessin ; orange et croisements non étudiés.
- Toujours ouvert : la police de Chaos Road s’arrête à 4 étoiles sur 5 (défaut B, agent 14).

### Lot 88 : contrôle et comparaison visuelle
**Contrôle : OK** (11 pages sans erreur, pas de hausse de plus de 10 % face au lot 87). Hors connexion : menu, les trois jeux et les triches OK. La référence est maintenant le lot 88.

**Nouveau : `python3 tools/smoke.py vues --contre <commit>`** prend les mêmes points de vue ici et sur l’ancien commit, puis écrit `tools/results/vues/comparaison.html` (côte à côte). `--only` pour le faire en plusieurs fois.

| Vue de Libre | Écart avec le lot 80 | Bruit (deux passages du lot 88) |
|---|---|---|
| jour | 10,8 % des pixels | 0,1 % |
| soir | 14,3 % | 0,4 % |
| nuit | 34,5 % | 3,0 % |

À l’image : reliefs visibles à l’horizon, arbres lointains différents, sol de nuit un peu plus clair. C’est à l’œil de dire si un changement est voulu.

Arcade : 26 % d’écart entre deux passages du même lot, son chiffre n’est pas fiable (regarder les images). Chaos Road et la vue en vol fonctionnent, mais leur bruit n’a pas été mesuré.

### Lot 87 : contrôle complet en une commande
**Résultat : OK.** 11 pages rejouées sans erreur, imports et licences OK, aucune hausse de plus de 10 % face au lot 86. Hors connexion : menu, les trois jeux et les triches OK. La démo des créatures est **réparée** (défaut A clos).

Utilisation, à chaque lot :
- `python3 tools/smoke.py lot` : rejoue tout, affiche OK ou ÉCHEC (code de sortie 1).
- `--only libre,goofy` : en plusieurs fois ; les résultats du même commit s’additionnent. `--verdict` : redonne le verdict sans rien rejouer.
- `--update-ref` : après un lot jugé bon, il devient la référence (`tools/results/reference-lot.json`, actuellement le lot 87).

Limites :
- Triangles et appels sont mesurés à l’arrêt (dispersion observée sur un même lot : 4 % au plus).
- Non comparées, faute d’au moins 10 images ou de rendu 3D : menu, triches, vitrine, galerie.
- Une page absente de la référence, ou à 0, n’est pas comparée.
- Ne couvre ni le hors connexion ni le jeu lui-même.
- Ce passage utilisait `--keys 3` : les images/s et le rendu « touches » de la section 1 sont moins représentatifs.

Remarque : la toute première image de Chaos Road compte 2,46 M de triangles et 948 appels (identique sur deux passages au lot 86). Sans doute un préchauffage, non vérifié.

### Lot 86 (23 déc.) : vérifications avec captures
- Triangles p95 : Libre 129 k (attendu 125 à 130 k), Chaos Road 262 k (attendu 270 à 280 k). Aucune hausse. Aucune erreur sur ces deux pages.
- OK : vieille sauvegarde Libre (argent, berline, moteur niveau 1 repris, 0 erreur), boutique, garage, pause, vol en hélico avec boost (191 puis 366 au compteur), nuit (étoiles, phares), raretés dans la liste des voitures de Chaos Road.
- Orientation : les 23 modèles de la bibliothèque (ferme, sauvages, dinosaures) regardent tous du bon côté, posture au repos dans la démo (`?biome=library`).
- Lointain plus pâle : confirmé en comparant les lots 80 et 86 sur la même vue (relief du fond : luminosité 131 puis 155 sur 255).
- Lune : visible avec son halo (`?hour=2.8&weather=clear&at=-2,-880,1.50`). De 19 h à minuit elle est à 49° ou plus, donc hors du cadre de conduite.
- Ombres de Libre : pas de différence visible entre les lots 80 et 86 sur deux vues de jour ; ces vues montrent peu d'ombres d'arbres.
- Non validé : les flèches (figures en l'air).
- Remarque (propriétaire à désigner par le chef) : de nuit, les façades des maisons restent très claires alors que le décor est sombre. Déjà le cas au lot 80. Peut-être voulu. Vue : `?hour=23&weather=clear&at=-2,-1300,0`.
- Remarque pour l'agent 2 : la liste des voitures de Chaos Road (touche K) n'est pas triée par rareté (un pick-up commun vient après un SUV rare). À corriger seulement si le tri est voulu là aussi.
- La démo des créatures plante toujours à l'ouverture (défaut A).
- Seules les pages Libre, Chaos Road et créatures ont été rejouées sur ce lot.

### Dernier passage : 21 déc., lots 73 et 74
Les sections chiffrées plus haut qui portent une date ou un commit antérieur (séances longues, nitro, chargement réseau, modèles) n'ont **pas** été rejouées à ce passage.

- Lot 74 : 11 pages rejouées, hors connexion, `check-imports` et `check-licenses` OK. Une seule erreur de page : la démo des créatures (ci-dessous).
- Hors connexion : menu, Libre, Chaos Road, Arcade, triches OK. Les démos échouent car `chef/build_root.py` les sort du précache (voulu).
- Nitro (lot 74) : la jauge descend de 100 % à 20 % quand on le tient, remonte au relâchement, ne bouge pas avec Z seul.
- Sol : Libre 1 039 points (lot 73), Chaos Road 880 points (lot 74), aucune anomalie.
- Z-fighting (lot 73, risque calculé, pas confirmé à l'image) : Libre 2 paires à risque, Chaos Road 11, surtout un objet de 42 sommets à 0,9 mm d'écart (pas encore identifié) et le bord de l'eau.

### Triangles (p95, une mesure par lot)
| Jeu | Lot 72 | Lot 73 | Lot 74 |
|---|---|---|---|
| Libre | 245 k | 247 k | 256 k |
| Chaos Road | 327 k | 318 k | 328 k |

Aucune hausse de plus de 10 % entre les lots 72 et 74. Budget : 1,2 M.

### Défauts, avec le pas à pas
**A. Démo des créatures plantée (agent 7, lots 73 et 74).** Ouvrir `common/creatures/demo/`. Erreur : `createCreature(lib_trex) : modèle pas encore chargé`. Demande : `docs/requests/t-7-creatures-demo-lib-trex.md`.

**B. Police limitée à 4 étoiles (agent 14, mesuré au lot 72).**
1. Ouvrir Chaos Road et cliquer sur Jouer.
2. Dans la console : `const {GS}=await import('/games/goofy/engine/shared.js'); GS.heat=1000;`
3. Attendu : 5 étoiles. Obtenu : 4 sur 5 (`STAR_AT` n'a que 4 seuils dans `police/police.js`).

**C. `wildmon` superposés (agents 1 et 9, mesuré au lot 72).**
1. Ouvrir Chaos Road et cliquer sur Jouer, attendre 8 s.
2. Console : `const {GS}=await import('/games/goofy/engine/shared.js'); for(let i=0;i<4;i++){GS.spawnBiomeMonster(); await new Promise(r=>setTimeout(r,300));}`
3. Observer 90 s sans rouler : des monstres restent l'un dans l'autre (jusqu'à 54 images sur 163 en rendu logiciel, distance à 32 % de la somme des rayons), puis se séparent.
Piste : `separateEnts` (`bosses/bosses.js`) ignore les paires qui contiennent une créature du module.

**D. Poids de Libre (agents 1 et 9).** `python3 tools/smoke.py pages --only libre`. p95 : 114 k triangles et 55 appels au lot 41 ; 203 k et 54 au lot 42 ; 245 k et 90 au lot 72 ; 256 k et 83 au lot 74. Le premier saut vient du lot 42 (cause précise non isolée).

### Pas encore fait
Sauts (`flights`, deux essais coupés par la limite de 300 s : la section 3f date d’un passage antérieur) et séances sur les lots 73 et 74. Dans l'environnement de l'agent 4, une commande est coupée à 300 s : des séances de 30 minutes d'affilée n'y sont pas possibles.

---

### Historique : analyse présente sur `main` avant cette livraison

### Versions testées
- **Lot 41** (`499d28d`, 14 déc.) : test de **rechargement après une partie** (Libre, Goofy, Arcade) et **hors connexion** (précache `7ede046b7da0`, 695 fichiers) ; `check-imports` et `check-licenses` (OK, 694 fichiers).
- **Lot 32** (`c6b7598`, 13 déc.) : les 11 pages, 366 modèles, sol (trous), nitro, chargement réseau, fuite de Goofy, séance de 30 minutes d'Arcade, hub d'Arcade. Les lots 33 à 41 (biomes et animaux de Libre, HUD commun, ciel commun, terrain de Goofy en deux niveaux de détail, « décollage aux crêtes » de Goofy) n'ont donc pas été testés par ces mesures.
- Séances de 30 minutes de Libre et de Goofy : `e516cac` (8 déc.).

### Ce qui va bien
- Aucune erreur (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) sur les 11 pages (lot 32) ni sur les trois jeux au lot 41. Aucun plantage.
- **Rechargement après une partie : OK** pour Libre, Goofy, Arcade (lots 24, 32 et 41) : le bug bloquant de Goofy est corrigé et ne revient pas.
- **Hors connexion : OK** (menu, Libre, Goofy, Arcade, triches) au lot 41, avec 20 s de jeu réel réseau coupé.
- **Chargement ≤ 10 s : OK avec gzip** (GitHub Pages) sur le lot 32 : Arcade 6,2 s à 1,6 Mbit/s (21,7 s avant), Goofy 7,2 s, Libre 8,3 s. Sans gzip : 10,4 s, 12,1 s et 13,6 s.
- **Rendu en partie normale** sous les budgets (350 appels, 1,2 M de triangles) : Libre 59 appels / 113 k triangles, Goofy 217 / 340 k, Arcade 74 / 51 k (lot 41).
- **Sol** : aucun trou ni sol incohérent (lot 32 : Libre 1 608 points sur 1 540 m, écart maximal 0,47 m ; Goofy 1 518 points sur 1 077 m).
- **Nitro de Goofy** (sur Maj) : il descend et remonte, le bug signalé ne se reproduit pas.
- **Arcade, séance de 30 minutes (lot 32)** : 0 erreur, tas JavaScript stable (≈ 14 Mo), « Effacer la partie » OK. Hub à 800×450 : il tient maintenant en entier.

### Défauts (demandes `docs/requests/t-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| Goofy : géométries et étiquettes des monstres/boss/météores jamais libérées (v17 : 26 → 88 géométries et 3 → 8 canvas 512×96 orphelins en 6 min) | `t-6-goofy-fuite-entites` | Agent 2 | **ouverte** |
| Arcade (`ui.garage`, `ui.card`) : +240 nœuds DOM et +133 écouteurs par ouverture du garage, +328 nœuds par « personnage » (5 263 nœuds après les cycles du hub) | `t-10-ui-garage-card-dom-detache` | Agent 6 (copie 3) | **ouverte**, mineure |
| Goofy ne se relançait pas après une première partie | `t-6-goofy-impossible-de-relancer` | Agent 2 | résolue |
| Goofy : Q et D ne tournaient pas | `t-6-goofy-touches-qd` | Agent 2 | résolue |
| Goofy : 401 à 437 appels de rendu | `t-6-goofy-poids-rendu` | Agent 2 | résolue (jeu normal) |
| Arcade : chargement 21,7 s à 1,6 Mbit/s | `t-7-arcade-chargement-reseau-lent` | Agent 3 | résolue |
| Arcade : bas du hub coupé à 800×450 | `t-7-arcade-hub-petite-fenetre` | Agent 3 | résolue pour 800×450 |
| **Arcade : le hub déborde en haut et en bas sur grand écran** (1440×900 : 10 px ; 1512×860 : 53 px ; 1920×1000 : 67 px) | `t-7-arcade-hub-grand-ecran` | Agent 3 | **ouverte**, confort |
| Précache sans les dossiers `tools/` et `missions/` | `t-chef-precache-dossiers-exclus` | chef | résolue |

Les anciens fichiers `8-6-…`, `8-7-…`, `8-10-…` et `8-chef-precache-…` (les miens) sont remplacés par ces `t-*` et peuvent être supprimés par le chef. Les autres `8-*` sont ceux de l'agent Véhicules.

### Mesures faibles ou non concluantes
- **Saccades** : les arrêts longs (jusqu'à 8,8 s) apparaissent aussi voiture arrêtée en rendu logiciel ; le critère de la fiche (images > 50 ms) n'est pas évaluable ici. Il faut une mesure sur le MacBook M1 (F3).
- **Goofy en ville (v17)** : la voiture, téléportée en ville, heurte un obstacle à 153 km/h après 25 m ; seuls ≈ 20 m de rue sont couverts. Le test précédent sur le monde commun (769 m en ville, lot 24) était bon mais ne concerne plus la version.
- **Sauts** : au lot 41 Goofy décolle à la crête testée (1 283 m, 3 décollages soit 2,3 par km, 1 crête franchie sans échec : le « décollage aux crêtes » du lot 37 fonctionne) ; mesure de Libre non refaite. Au lot 32 : Libre 3 888 m, 1 décollage (0,3 par km), aucune crête franchie à plus de 100 km/h au lot 32 ; Goofy v17 414 m, 1 crête sans décollage. Référence du lot 24 : Libre 8 173 m, 0,5 décollage par km, 2 crêtes sur 3 sans décollage ; Goofy 3 909 m, 1,3 décollage par km. À refaire après la gravité de Libre.
- **Packs d'assets** : rapport du lot 24 (un seul pack de la bibliothèque référencé, `train`) ; à rafraîchir après le lot 40 (animaux de la bibliothèque).

### Pas encore fait (fiche du testeur)
Z-fighting avant/après ; anomalies de Goofy (monstres qui fusionnent, billets, étoiles de police) ; nuits de Libre ; apparition tardive d'objets (pop-in) ; contrôle des vraies étoiles (lot 30) ; tests sur les lots 33 à 41.

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : images/s, temps de chargement et saccades d'un M1 non représentés ; seuls appels de rendu, triangles et comptes d'objets sont fiables.
- La séance de Goofy utilise une sauvegarde riche (2 M$) et rachète toute la boutique : cas extrême.
- Le test du sol ne couvre que le parcours de la voiture et compare le sol logique au maillage du terrain (il ne voit pas un trou dans un décor).
- Le clic sur le canvas n'est pas simulé (il plante Chromium sans écran) ; les touches ne vérifient pas la réaction du jeu.
