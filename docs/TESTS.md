# Résultats des tests automatiques (mission 8, testeur)

Généré par `python3 tools/smoke.py report` le 2026-12-29. Navigateur : 159.0.8154.107 sur Linux-6.18.44-fc-v5796-x86_64-with-glibc2.39, rendu **logiciel** (SwiftShader), fenêtre 800x450.

> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ 350 appels, ≤ 1 200 000 triangles par image.

## 1. Pages : erreurs, images/s, rendu

| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |
|---|---|---|---|---|---|---|
| menu (`index.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| libre (`games/libre/`) | 0 / 0 | 5.6 / 6.9 | 68 (68) | 48 368 (48 368) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| goofy (`games/goofy/`) | 0 / 0 | 0.2 / 3.2 | 82 (82) | 148 573 (148 573) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| arcade (`games/arcade/`) | 0 / 0 | 16.3 / 11.7 | 73 (73) | 23 673 (23 673) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| demo (`common/vehicles/demo/`) | 0 / 0 | 8.5 / 11.7 | 117 (117) | 15 905 (15 905) | ok | rechargement après partie : ok; pas d'écran-titre |
| creatures (`common/creatures/demo/`) | 0 / 0 | 10.2 / 9.4 | 45 (45) | 50 448 (50 448) | ok | pas d'écran-titre |
| ciel (`common/sky/demo/`) | 0 / 0 | 13.2 / 14.8 | 87 (88) | 4 293 (4 377) | ok | pas d'écran-titre |
| cascades (`common/stunts/demo/`) | 0 / 0 | 11.4 / 11.4 | 26 (26) | 4 433 (4 433) | ok | pas d'écran-titre |
| vitrine (`menu/vitrine.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| galerie (`assets/models/galerie.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| cheats (`games/goofy/cheats.html`) | 0 / 0 | 0.2 / 0 | 0 (0) | 0 (0) | ok | — |

### Temps de chargement (budget : 10 s)

Mesuré depuis le début de la navigation, serveur local (réseau négligeable). « Prêt à jouer » = le dernier des deux instants : premier rendu 3D et bouton « Jouer » actif (menu : fin du chargement de la page). **Rendu logiciel** : la compilation des shaders se fait sur le processeur, donc ces temps sont plutôt pessimistes par rapport à un GPU ; un dépassement ici est à confirmer sur le M1.

| Page | Page chargée (s) | Premier rendu 3D (s) | Bouton « Jouer » actif (s) | **Prêt à jouer (s)** | Blocage max au lancement de la partie (s) | ≤ 10 s |
|---|---|---|---|---|---|---|
| menu | 0.3 | — | 0.1 | **0.3** | — | oui |
| libre | 0.4 | 1.6 | 2.3 | **2.3** | 7.0 | oui |
| goofy | 0.9 | 2.1 | 2.5 | **2.5** | 0.8 | oui |
| arcade | 0.8 | 1.0 | 1.1 | **1.1** | 2.5 | oui |
| demo | 0.3 | 0.9 | — | **0.9** | — | oui |
| creatures | 0.7 | 0.6 | — | **0.6** | — | oui |
| ciel | 0.3 | 0.4 | — | **0.4** | — | oui |
| cascades | 0.2 | 0.6 | — | **0.6** | — | oui |
| vitrine | 0.1 | — | — | **0.1** | — | oui |
| galerie | 0.1 | — | — | **0.1** | — | oui |
| cheats | 0.9 | 2.3 | 2.7 | **2.7** | — | oui |

### Détail des erreurs

Aucune erreur sur aucune page.

### Mémoire GPU et rendu (fin de la séquence de touches)

| Page | Géométries | Textures | Programmes | Taille du canvas |
|---|---|---|---|---|
| libre | 77 | 7 | 27 | 480x270 |
| goofy | 139 | 15 | 68 | 640x360 |
| arcade | 67 | 3 | 12 | 480x270 |
| demo | 79 | 3 | 13 | 480x270 |
| creatures | 26 | 20 | 3 | 800x450 |
| ciel | 110 | 1 | 5 | 480x270 |
| cascades | 27 | 4 | 16 | 560x315 |
| cheats | 132 | 5 | 67 | 800x450 |

### Fichiers chargés mais absents de `precache.json`
(les jeux resteraient incomplets hors connexion)

Aucun.

## 2. Hors connexion

- `precache.json` : version `5151d1412637`, 581 fichiers ; **introuvables sur le serveur** : aucun
- Bouton visible avec `?sw` : True ; avant : « Jouer hors connexion » ; après : « Prêt hors connexion » ; durée du téléchargement : 2.6 s
- Service worker aux commandes après rechargement : True ; entrées en cache : 583 ; fichiers de la liste absents du cache : 0
- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).

| Page | Bonne page affichée | Titre obtenu | Rendu 3D | 20 s de jeu hors ligne (appels p95, i/s) | Erreurs | Notes |
|---|---|---|---|---|---|---|
| menu | oui | Road World | — | — | 0 | — |
| libre | oui | Road World · Libre | oui, 3.8 i/s | 62 appels, 1.4 i/s | 0 | — |
| goofy | oui | Road World · Chaos Road | oui, 0.2 i/s | 72 appels, 1.5 i/s | 0 | — |
| arcade | oui | Road World · Arcade | oui, 14.8 i/s | 81 appels, 6.9 i/s | 0 | — |
| demo | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| creatures | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| ciel | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| cascades | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| vitrine | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| galerie | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| cheats | oui | Road World · Chaos Road | oui, 0.2 i/s | — | 0 | — |

Erreurs hors connexion :

Aucune.

## 3. Séances de 30 minutes (fuites mémoire, rendu, effacement)

Une séance par jeu : 30 min de jeu piloté au clavier, un relevé toutes les 30 s (tas JavaScript **après ramasse-miettes**, nœuds DOM détachés compris, écouteurs, mémoire résidente du navigateur dont le processus GPU, ressources des `WebGLRenderer`, objets de la scène, appels de rendu, triangles). Verdict : on compare la médiane de la fin à celle des minutes 5 à 9 (mise en route passée) ; « fuite probable » = croissance supérieure à 25 % et à un seuil absolu, pente positive et droite bien ajustée (R² ≥ 0,5).

> En rendu logiciel le jeu avance à quelques images par seconde : 30 minutes représentent donc bien moins d'images (voir « Images dessinées ») que sur un M1 à 60 i/s. Une fuite **par image** serait sous-estimée ; une fuite **par événement** (ouverture d'un écran, apparition d'un monstre, nouveau morceau de monde) est bien mesurée.

| Jeu | Durée réelle | Relevés / cycles | Images dessinées | Plantage | Erreurs | Chargement (prêt) | Appels p95 (médiane / max) | Triangles p95 (médiane / max) | Pire image |
|---|---|---|---|---|---|---|---|---|---|
| Libre | 30 min 51 s | 61 / 37 | 13 758 | non | 0 | 2.4 s | 67 / 91 | 65 569 / 122 557 | 7.3 s |
| Goofy | 30 min 53 s | 61 / 59 | 2 247 | non | 0 | 6.8 s | 415 / 528 | 746 296 / 1 034 412 | 4.3 s |
| Arcade | 30 min 44 s | 61 / 47 | 17 788 | non | 0 | 1.1 s | 71 / 135 | 34 887 / 104 091 | 6.7 s |

### Libre

| Mesure | Référence (min 5-9) | Fin | Pente (/min) | R² | Verdict |
|---|---|---|---|---|---|
| Tas JavaScript | 9.5 Mo | 10.5 Mo | +0.01 | 0.00 | stable |
| Mémoire du navigateur (tous processus) | 657 Mo | 703 Mo | +1.34 | 0.14 | stable |
| dont processus GPU (SwiftShader) | 162 Mo | 188 Mo | +1.00 | 0.45 | stable |
| Nœuds DOM (détachés compris) | 145  | 149  | -0.26 | 0.01 | stable |
| Écouteurs d'événements | 39  | 58  | +0.68 | 0.20 | stable |
| Géométries GPU | 88  | 194  | +3.50 | 0.38 | plafonne (les géométries rattrapent les 187 objets de la scène : three n'envoie une géométrie au GPU qu'à son premier affichage) |
| Textures GPU | 3  | 3  | -0.01 | 0.05 | stable |
| Programmes de shader | 13  | 13  | -0.06 | 0.05 | stable |
| WebGLRenderer créés (même libérés) | 1  | 1  | +0.00 | 0.00 | stable |
| Objets de la scène 3D | 207  | 187  | -0.68 | 0.16 | stable |

Progression (sauvegarde) : début {"money": 20000, "car": "vieille"} → fin de séance, avant l'effacement {"money": 14889, "car": "berline"} ; sauvegarde de départ : avec argent (LIBRE_SEED).
Objets nommés repérés dans la scène (maximum vu) : creature ×4.
Écrans exercés : boutique (B) ×19 (boutons vus : 120 $, 150 $, 200 $, 100 $, Fermer ; cliqués : 8); journal (J) ×12 (boutons vus : Fermer ; cliqués : 0); garage (G) ×12 (boutons vus : Vieille citadine, Berline, 🔒 Sportive, 🔒 4×4, 🔒 Pick-up, 🔒 Fourgonnette ; cliqués : 6).

« Effacer la partie » : OK. Bouton trouvé : True ; confirmation affichée : True ; confirmée : True ; le jeu recharge la page lui-même : True. Écarts de la sauvegarde avec une partie neuve après relance : aucun.
Contenu juste après confirmation + 10 s : `{"v":1,"data":{"launches":1,"vehicle":"vieille","color":"creme"}}`

Avertissements de la console : `THREE.GLTFLoader: Custom UV sets in "KHR_texture_transform" extension not yet supported.` ×120

Captures : `tools/results/soak/libre-05min.jpg`, `tools/results/soak/libre-10min.jpg`, `tools/results/soak/libre-15min.jpg`, `tools/results/soak/libre-20min.jpg`, `tools/results/soak/libre-25min.jpg`, `tools/results/soak/libre-fin.jpg`, `tools/results/soak/libre-30min.jpg`

### Goofy

| Mesure | Référence (min 5-9) | Fin | Pente (/min) | R² | Verdict |
|---|---|---|---|---|---|
| Tas JavaScript | 16 Mo | 20.2 Mo | +0.15 | 0.34 | stable |
| Mémoire du navigateur (tous processus) | 757 Mo | 847 Mo | +3.61 | 0.55 | stable |
| dont processus GPU (SwiftShader) | 314 Mo | 381 Mo | +2.68 | 0.56 | stable |
| Nœuds DOM (détachés compris) | 892  | 931  | +0.72 | 0.01 | stable |
| Écouteurs d'événements | 74  | 72  | -0.13 | 0.04 | stable |
| Géométries GPU | 690  | 1 557  | +36.02 | 0.64 | **FUITE PROBABLE** (confirmée par le diagnostic « orphelins » : 68 géométries non partagées sorties de la scène sur 301 suivies) |
| Textures GPU | 53  | 161  | +4.10 | 0.66 | **FUITE PROBABLE** |
| Programmes de shader | 31  | 31  | -0.01 | 0.06 | stable |
| WebGLRenderer créés (même libérés) | 1  | 1  | +0.00 | 0.00 | stable |
| Objets de la scène 3D | 1 759  | 1 756  | +1.69 | 0.00 | stable |

Progression (sauvegarde) : début {"money": 2000000, "points": 20000, "step": 2, "car": "sport"} → fin de séance, avant l'effacement {"money": 1293188, "points": 569088, "step": 8, "car": "compact"} ; sauvegarde de départ : riche (GOOFY_SEED).
Objets nommés repérés dans la scène (maximum vu) : aucun (objets non nommés : le train et les rampes ne sont pas identifiables par le nom).
Écrans exercés : concession (K) ×20 (boutons vus : CitadineCommuneÀ toi, BerlineCommuneÀ toi, TaxiCommune850 $, SportiveRareChoisie, SUVRare8 500 $, Pick-upCommune900 $ ; cliqués : 25).

« Effacer la partie » : OK. Bouton trouvé : True ; confirmation affichée : True ; confirmée : True ; le jeu recharge la page lui-même : True. Écarts de la sauvegarde avec une partie neuve après relance : aucun.
Contenu juste après confirmation + 10 s : `{"v":1,"data":{}}`

Captures : `tools/results/soak/goofy-05min.jpg`, `tools/results/soak/goofy-10min.jpg`, `tools/results/soak/goofy-16min.jpg`, `tools/results/soak/goofy-21min.jpg`, `tools/results/soak/goofy-26min.jpg`, `tools/results/soak/goofy-fin.jpg`

### Arcade

| Mesure | Référence (min 5-9) | Fin | Pente (/min) | R² | Verdict |
|---|---|---|---|---|---|
| Tas JavaScript | 11.8 Mo | 14 Mo | +0.02 | 0.01 | stable |
| Mémoire du navigateur (tous processus) | 668 Mo | 699 Mo | +0.17 | 0.00 | stable |
| dont processus GPU (SwiftShader) | 235 Mo | 262 Mo | +0.31 | 0.03 | stable |
| Nœuds DOM (détachés compris) | 5 266  | 5 263  | -22.94 | 0.05 | stable |
| Écouteurs d'événements | 1 349  | 1 358  | -5.45 | 0.05 | stable |
| Géométries GPU | 97  | 108  | -0.17 | 0.01 | stable |
| Textures GPU | 3  | 3  | +0.00 | 0.00 | stable |
| Programmes de shader | 13  | 14  | +0.04 | 0.13 | stable |
| WebGLRenderer créés (même libérés) | 38  | 39  | -0.12 | 0.03 | à surveiller |
| WebGLRenderer vivants (contexte non perdu) | 1  | 1  | +0.00 | 0.00 | stable |
| Objets de la scène 3D | 245  | 284  | -0.47 | 0.01 | stable |

Progression (sauvegarde) : début null → fin de séance, avant l'effacement null ; sauvegarde de départ : neuve.
Objets nommés repérés dans la scène (maximum vu) : aucun (objets non nommés : le train et les rampes ne sont pas identifiables par le nom).
Écrans exercés : hub : garage ×9; hub : personnage ×9; hub : missions ×9; hub : easter ×0.

Arcade : croissance du hub par écran (6 ouvertures/fermetures de chaque, mesure avant → après ; « créés » compte aussi les renderers déjà libérés, « vivants » ceux dont le contexte n'est pas perdu) :

| Écran | Nœuds DOM (détachés compris) | Nœuds attachés | Géométries | Textures | WebGLRenderer créés | WebGLRenderer vivants | Écouteurs |
|---|---|---|---|---|---|---|---|
| garage (×6) | 73 → 1475 | 40 → 40 | 109 → 165 | 44 → 44 | 2 → 14 | 1 → 1 | 37 → 817 |
| personnage (×6) | 1475 → 3443 | 40 → 40 | 165 → 215 | 44 → 44 | 14 → 26 | 1 → 1 | 817 → 895 |
| missions (×6) | 3443 → 3443 | 40 → 40 | 215 → 213 | 44 → 44 | 26 → 26 | 1 → 1 | 895 → 895 |

« Effacer la partie » : OK. Bouton trouvé : True ; confirmation affichée : True ; confirmée : True ; le jeu recharge la page lui-même : True. Écarts de la sauvegarde avec une partie neuve après relance : aucun.
Contenu juste après confirmation + 10 s : `{"v":1,"data":{"p":{"cash":0,"best":0,"selVeh":"compact","spectator":false,"selChar":"max","owned":{"compact":{"lvl":0,"paint":null}},"chars":{"max":1},"eggs":{`

Captures : `tools/results/soak/arcade-05min.jpg`, `tools/results/soak/arcade-10min.jpg`, `tools/results/soak/arcade-15min.jpg`, `tools/results/soak/arcade-20min.jpg`, `tools/results/soak/arcade-25min.jpg`, `tools/results/soak/arcade-fin.jpg`, `tools/results/soak/arcade-30min.jpg`

### Diagnostic « orphelins » (`smoke.py orphans`)

Pour distinguer une fuite d'un simple remplissage du GPU : on suit chaque géométrie et chaque texture envoyée au GPU et on compte celles qui ne sont plus référencées par **aucune scène rendue** et n'ont jamais été libérées (`dispose`). Les géométries marquées `shared` sont conservées volontairement par le streamer.

**libre** (6 min) : géométries GPU 55 → 88 ; orphelines 2 → **20** (dont plus de 2 min : 19) ; textures GPU — → — ; orphelines — → **—**.

Formes orphelines les plus nombreuses : 324 sommets / 0 indices [position,color,normal] (shared) ×8 (âge max 120 s); 24 sommets / 36 indices [position,normal,uv] ×2 (âge max 375 s); 1956 sommets / 0 indices [position,normal,color] ×1 (âge max 375 s); 14616 sommets / 0 indices [position,normal,color] ×1 (âge max 375 s); 1872 sommets / 0 indices [position,normal,color] ×1 (âge max 348 s).

**goofy** (6 min) : géométries GPU 151 → 301 ; orphelines 26 → **88** (dont plus de 2 min : 80) ; textures GPU 7 → 23 ; orphelines 3 → **8**.

Formes orphelines les plus nombreuses : 36 sommets / 0 indices [position,normal] ×39 (âge max 371 s); 72 sommets / 0 indices [position,normal] ×8 (âge max 371 s); 144 sommets / 0 indices [position,normal,color] ×7 (âge max 371 s); 648 sommets / 0 indices [position,normal,color] ×4 (âge max 371 s); 306 sommets / 0 indices [position,normal] ×4 (âge max 371 s).

Textures orphelines les plus nombreuses : canvas 512x96 ×8 (âge max 312 s).


## 3b. Chargement à froid : gzip et réseau lent

Chaque page est chargée à froid (cache désactivé) depuis un serveur local, avec le réseau bridé par Chromium. « Prêt » = premier rendu 3D et bouton « Jouer » actif ; il inclut le calcul du rendu logiciel (pessimiste). « Sans gzip » = serveur du dépôt tel quel ; « avec gzip » = fichiers texte compressés (ce que fait GitHub Pages ; les `.glb` et images restent bruts). Budget : prêt en 10 s au plus.

| Page | Réseau | Sans gzip : octets / prêt | Avec gzip : octets / prêt | Gain gzip | ≤ 10 s (avec gzip) |
|---|---|---|---|---|---|
| libre | correct (20 Mbit/s, 40 ms) | 2.0 Mo / 3.7 s | 0.8 Mo / 3.4 s | −61 % | oui |
| goofy | correct (20 Mbit/s, 40 ms) | 1.8 Mo / 3.7 s | 0.6 Mo / 3.4 s | −65 % | oui |
| arcade | correct (20 Mbit/s, 40 ms) | 1.5 Mo / 2.8 s | 0.5 Mo / 1.9 s | −65 % | oui |
| libre | lent (1,6 Mbit/s, 150 ms) | 2.0 Mo / 13.6 s | 0.8 Mo / 8.3 s | −61 % | oui |
| goofy | lent (1,6 Mbit/s, 150 ms) | 1.8 Mo / 12.1 s | 0.6 Mo / 7.2 s | −65 % | oui |
| arcade | lent (1,6 Mbit/s, 150 ms) | 1.5 Mo / 10.4 s | 0.5 Mo / 6.2 s | −65 % | oui |


## 3c. Saccades pendant la conduite (images lentes)

Chaque image est enregistrée (`requestAnimationFrame`) pendant un **témoin à l'arrêt** (aucune touche) puis trois vitesses : **lent** (accélérations brèves), **normal** (Z tenu) et **turbo** (Maj, également le nitro de Goofy depuis le lot 26), 45 s chacune, **sans aucun relevé pendant la mesure** (les relevés des séances de 30 min bloquent la page, on ne s'en sert pas ici). Une **saccade** = une image plus longue que 3 fois la durée **typique d'une image lente** du jeu (médiane des images de 50 ms et plus) et d'au moins 500 ms : elle distingue un à-coup (chargement d'un morceau de monde, compilation d'un shader) du rythme normal du rendu logiciel.

> **Le critère absolu de la fiche (images > 50 ms) n'est pas évaluable ici** : en rendu logiciel presque toutes les images rendues dépassent 50 ms (colonne « part > 50 ms »). Seuls les à-coups relatifs sont significatifs ; la mesure absolue doit se faire sur le M1 (F3, ou `?fps=1`).

| Jeu | Vitesse | Images | Image lente typique (ms) | Pire (ms) | Seuil de saccade (ms) | Saccades | Par minute | Part > 50 ms |
|---|---|---|---|---|---|---|---|---|
| libre | arrêt | 120 | 316.8 | 8816.3 | 950 | 6 | 7.7 | 14 % |
| libre | lent | 169 | 316.8 | 8399.6 | 950 | 7 | 8.2 | 11 % |
| libre | normal | 171 | 316.8 | 7583 | 950 | 6 | 7.7 | 9 % |
| libre | turbo | 208 | 316.8 | 6349.7 | 950 | 8 | 9.9 | 13 % |
| goofy | arrêt | 63 | 549.9 | 2900 | 1650 | 4 | 5.3 | 92 % |
| goofy | lent | 88 | 549.9 | 1350 | 1650 | 0 | 0.0 | 97 % |
| goofy | normal | 94 | 549.9 | 1633.2 | 1650 | 0 | 0.0 | 89 % |
| goofy | turbo | 87 | 549.9 | 1333.2 | 1650 | 0 | 0.0 | 92 % |
| arcade | arrêt | 168 | 300.1 | 7299.7 | 900 | 8 | 10.4 | 15 % |
| arcade | lent | 221 | 300.1 | 8499.8 | 900 | 10 | 10.4 | 12 % |
| arcade | normal | 205 | 300.1 | 6683.1 | 900 | 7 | 8.9 | 12 % |
| arcade | turbo | 212 | 300.1 | 6716.4 | 900 | 8 | 9.7 | 13 % |


## 3d. Trous dans le sol

Pendant la conduite (trois vitesses, 35 s chacune), chaque seconde on prend 11 points : devant la voiture (0, 7, 15, 30 et 60 m) et sur les bas-côtés (±8 à ±10 m), et on compare la **hauteur logique** du terrain (`heightAt` du jeu : ce que touchent les roues) au **maillage réellement présent** dans la scène (rayon vertical). **Trou** = aucun maillage sous le point ; **sol incohérent** = le maillage le plus proche est à plus de 1 m + 2 cm par mètre de la hauteur logique (la voiture s'enfoncerait ou volerait). Les points sous l'eau sont ignorés. Le test lit la scène de l'extérieur : une anomalie ici est un **indice à confirmer** sur la capture, pas une preuve.

| Jeu | Points testés (dont en ville) | Trous | Sol incohérent | Écart maillage − logique : médiane / p95 / max (m) | Parcours (distance, zones de 20 m, étendue x × z) | Calibrage | Erreurs |
|---|---|---|---|---|---|---|---|
| goofy | 880 (—) | 0 | 0 | 0 / 0 / 0 | 574 m, 29 zones, 72 × 565 m | init {'h': 'surfaceAt', 'o': False, 'origin_fn': True, 'sea': None} ; décalage d'origine de signe 1 retenu (écarts : {}) | 3 |
| libre | 1039 (—) | 0 | 0 | 0.06 / 0.23 / 0.66 | 3223 m, 84 zones, 1198 × 2966 m | init {'h': 'heightAt', 'o': False, 'origin_fn': False, 'sea': 0} | 0 |


## 3e. Goofy : le nitro descend-il ?

Profil neuf, partie lancée ; on lit la barre « NITRO » du HUD (variable CSS `--v`, de 0 à 1) pendant 3 phases de 75 s : **Z + Maj** (nitro tenu), **rien**, **Z seul**. Le déplacement de la caméra confirme que la voiture roule.

| Phase | Début | Fin | Min | Max | Déplacement (m) |
|---|---|---|---|---|---|
| nitro tenu (Z + Maj) | 1 | 0.199 | 0 | 1 | 247.7 |
| rien (relâché) | 0.211 | 1 | 0.211 | 1 | 0.2 |
| Z seul | 1 | 1 | 1 | 1 | 0.2 |

Verdict : **descend**. Départ : {'hidden': False, 'v': 1, 'x': 0, 'z': 8.19618131328229}.


## 3f. Sauts et vols (essais sur collines)

Pendant la conduite à fond (Z + turbo, virages alternés, 5.0 min par jeu), on enregistre à chaque image la hauteur de la voiture (objet `vehicle:*` le plus proche de la caméra) au-dessus du **sol réel du jeu** (`heightAt` ou `surfaceAt`). **Décollage** = voiture à plus de 0,35 m au-dessus de sa hauteur de repos pendant 2 images au moins. **Essai de saut** = une **crête** franchie à 100 km/h ou plus (le sol passe d'une montée de plus de 8 % à une descente de plus de 8 % sur 10 m) ; il **réussit** si la voiture décolle dans les 2 s, il **échoue** sinon. Vitesse lue sur le HUD. En rendu logiciel le jeu avance au ralenti : la distance parcourue est faible, d'où le nombre d'essais limité.

| Jeu | Distance (m) | Décollages | Par km | Essais de crête (≥ 100 km/h) | Échecs | Hauteur max d'un vol (m) |
|---|---|---|---|---|---|---|
| libre | 3888 | 1 | 0.3 | 0 | 0 | 3.15 |
| goofy | 414 | 1 | 2.4 | 1 | 1 | 2.29 |

**goofy** : essais de crête (les 12 premiers) :

| Distance (m) | Position (x, z) | Vitesse (km/h) | Pente montée / descente | A décollé |
|---|---|---|---|---|
| 108 | (-10, -101) | 100 | 0.23 / -0.12 | **non** |


## 3h. Z-fighting : surfaces quasi confondues

Pendant la conduite (arrêt, lent, normal, turbo, 45 s chacun), on lance chaque seconde 21 rayons verticaux devant la voiture (8 à 400 m, au centre et sur les bas-côtés) et on relève les **paires de surfaces à moins de 30 cm** l'une de l'autre. Une paire est **à risque** si aucune des deux matières n'a de `polygonOffset` (ni de `renderOrder` distinct pour une matière transparente) et si l'écart est inférieur au double de la **résolution du tampon de profondeur à cette distance** (24 bits : distance² / (plan proche × 2²⁴)). Une paire ne compte que si un second rayon, décalé de quelques centimètres, la retrouve (sinon c'est une arête commune à deux triangles). C'est un risque **calculé dans la scène**, à confirmer par une capture ; il se compare d'une livraison à l'autre (« avant / après »). Commit mesuré : `a5cd410`.

| Jeu | Points | Paires < 30 cm | **À risque** | Plan proche / lointain, tampon log | Avant (même mesure, aucune mesure précédente) |
|---|---|---|---|---|---|
| goofy | 3 339 | 603 | **11** | 0.1 / 1300, non | — |
| libre | 3 654 | 947 | **2** | 0.4 / 1800, non | — |

**goofy** : les paires à risque les plus fréquentes :

| Surface A | Surface B | Occurrences (à risque) | Écart min (m) | Distance min (m) | Résolution (m) | Exemple (x, z) |
|---|---|---|---|---|---|---|
| Mesh #ffffff (42 sommets) | Mesh #ffffff (42 sommets) | 468 (7) | 0.0009 | 8 | 0 | (-13, -326) |
| Mesh #ffffff vc (2401 sommets) | Mesh #2f7fae (4 sommets) | 6 (2) | 0.0336 | 13 | 0.0003 | (13, -107) |
| Mesh #2f7fae (4 sommets) | Mesh #ffffff vc (2401 sommets) | 5 (1) | 0.0528 | 13 | 0.0003 | (14, -110) |
| Mesh #ffffff vc (12156 sommets) | Mesh #ffffff vc (12156 sommets) | 1 (1) | 0.1574 | 401 | 0.0956 | (26, 95) |

**libre** : les paires à risque les plus fréquentes :

| Surface A | Surface B | Occurrences (à risque) | Écart min (m) | Distance min (m) | Résolution (m) | Exemple (x, z) |
|---|---|---|---|---|---|---|
| cell 0,-15 #ffffff vc (3210 sommets) | cell 0,-15 #ffffff vc (3210 sommets) | 8 (1) | 0.0024 | 36 | 0.0093 | (6, -1809) |
| cell -1,-11 #ffffff vc (30561 sommets) | cell 0,-11 #ffffff vc (81396 sommets) | 1 (1) | 0 | 9 | 0 | (-2, -1400) |


## 3g. Packs d'assets : lesquels servent vraiment ?

Deux sources : (1) les **références écrites dans le code** (chemin de modèle ou de dossier dans `games/<jeu>/` ou `common/`) ; (2) les fichiers `.glb` **réellement chargés** pendant mes tests de pages (36 s de jeu par page : un modèle chargé plus tard n'y figure pas). `assets/bibliotheque/utilises.txt` liste 0 chemin(s) déclaré(s).

| Pack | Modèles | Références dans le code (Libre / Goofy / Arcade / socle) | Chargés pendant les tests (Libre / Goofy / Arcade / garage) | Verdict |
|---|---|---|---|---|
| `bibliotheque/animaux-animes` | 12 | 0 / 0 / 0 / 12 | 0 / 2 / 0 / 0 | utilisé |
| `bibliotheque/animaux-ferme-statiques` | 7 | 0 / 0 / 0 / 5 | 4 / 0 / 0 / 0 | utilisé |
| `bibliotheque/arbres-stylises` | 45 | 0 / 0 / 0 / 12 | 12 / 0 / 0 / 0 | utilisé |
| `bibliotheque/dinosaures-statiques` | 6 | 0 / 0 / 0 / 1 | 0 / 1 / 0 / 0 | utilisé |
| `bibliotheque/ferme-batiments` | 13 | 1 / 0 / 0 / 9 | 9 / 0 / 0 / 0 | utilisé |
| `bibliotheque/nature-simple` | 13 | 0 / 0 / 0 / 6 | 6 / 0 / 0 / 0 | utilisé |
| `bibliotheque/nature-ultimate` | 150 | 0 / 0 / 0 / 36 | 34 / 0 / 0 / 0 | utilisé |
| `bibliotheque/train` | 14 | 13 / 0 / 0 / 0 | 12 / 0 / 0 / 0 | utilisé |
| `bibliotheque/transports` | 12 | 0 / 1 / 0 / 4 | 2 / 3 / 0 / 3 | utilisé |
| `bibliotheque/village-medieval` | 44 | 0 / 0 / 0 / 17 | 17 / 0 / 0 / 0 | utilisé |
| `models/buildings` | 28 | 0 / 0 / 0 / 28 | 28 / 0 / 0 / 0 | utilisé |
| `models/nature` | 40 | 0 / 0 / 0 / 40 | 40 / 0 / 0 / 0 | utilisé |
| `models/roads` | 12 | 0 / 0 / 0 / 12 | 12 / 0 / 0 / 0 | utilisé |
| `models/vehicles-quaternius` | 7 | 0 / 0 / 0 / 7 | 2 / 4 / 0 / 7 | utilisé |
| `models/weapons` | 1 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |


## 4. Modèles 3D (`assets/models/`)

366 fichiers GLB lus avec `GLTFLoader` (dessin d'essai compris) : **366 chargés**, 0 en échec, 0 avec un défaut de fichier ou de texture, 0 avertissements.

| Dossier | Modèles | Échecs | Triangles (médiane / max) | Max (modèle) |
|---|---|---|---|---|
| buildings | 40 | 0 | 800 / 2 062 | building-type-t.glb |
| nature | 173 | 0 | 78 / 524 | fence_gate.glb |
| roads | 95 | 0 | 112 / 1 636 | road-roundabout.glb |
| vehicles | 50 | 0 | 1 952 / 3 124 | garbage-truck.glb |
| vehicles-quaternius | 7 | 0 | 3 148 / 3 294 | SUV.glb |
| weapons | 1 | 0 | 968 / 968 | fusil-assaut.glb |

Les 8 plus lourds (triangles) :

- `assets/models/vehicles-quaternius/SUV.glb` : 3 294 triangles, 6 matériaux
- `assets/models/vehicles-quaternius/Taxi.glb` : 3 278 triangles, 6 matériaux
- `assets/models/vehicles-quaternius/Cop.glb` : 3 232 triangles, 8 matériaux
- `assets/models/vehicles-quaternius/SportsCar2.glb` : 3 148 triangles, 6 matériaux
- `assets/models/vehicles-quaternius/NormalCar2.glb` : 3 124 triangles, 7 matériaux
- `assets/models/vehicles/garbage-truck.glb` : 3 124 triangles, 1 matériaux
- `assets/models/vehicles-quaternius/SportsCar.glb` : 3 078 triangles, 7 matériaux
- `assets/models/vehicles-quaternius/NormalCar1.glb` : 2 954 triangles, 6 matériaux

Véhicules au-dessus du budget (20 000 triangles) : aucun

Défauts :

Aucun.

Textures référencées : `Textures/colormap.png 512x512` (×185)

Erreurs de la console pendant le chargement : aucune
Avertissements de GLTFLoader : `THREE.GLTFLoader: Custom UV sets in "KHR_texture_transform" extension not yet supported.` ×185

## 5. Analyse et défauts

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


## Rejouer

```
pip install playwright && playwright install chromium
python3 tools/smoke.py all
```
