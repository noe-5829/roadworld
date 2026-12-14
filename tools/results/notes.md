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
