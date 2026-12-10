# Résultats des tests automatiques (mission 8, testeur)

Généré par `python3 tools/smoke.py report` le 2026-12-10. Navigateur : 158.0.8127.88 sur Linux-6.18.44-fc-v1478-x86_64-with-glibc2.39, rendu **logiciel** (SwiftShader), fenêtre 800x450.

> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ 350 appels, ≤ 1 200 000 triangles par image.

## 1. Pages : erreurs, images/s, rendu

| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |
|---|---|---|---|---|---|---|
| menu (`index.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| libre (`games/libre/`) | 0 / 0 | 4.8 / 3.2 | 99 (114) | 131 759 (164 350) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| goofy (`games/goofy/`) | 0 / 1 | 0.1 / 1.3 | 232 (232) | 413 250 (413 250) | limite | **ÉCHEC AU RECHARGEMENT après une partie** : [roadworld] Error: Véhicule inconnu : « true ». Disponibles : compact, sedan, taxi, sport, suv, pickup, van, a; partie lancée par « Jouer » |
| arcade (`games/arcade/`) | 0 / 0 | 7.2 / 2.8 | 149 (150) | 360 497 (360 527) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| demo (`common/vehicles/demo/`) | 0 / 0 | 7.1 / 7.3 | 105 (109) | 69 369 (69 897) | ok | rechargement après partie : ok; pas d'écran-titre |
| creatures (`common/creatures/demo/`) | 0 / 0 | 11.3 / 10.3 | 277 (277) | 50 424 (50 424) | limite | pas d'écran-titre |
| ciel (`common/sky/demo/`) | 0 / 0 | 11.8 / 17.9 | 94 (99) | 4 713 (4 891) | ok | pas d'écran-titre |
| cascades (`common/stunts/demo/`) | 0 / 0 | 9.8 / 14.8 | 26 (28) | 19 821 (19 825) | ok | pas d'écran-titre |
| vitrine (`menu/vitrine.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| galerie (`assets/models/galerie.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| cheats (`games/goofy/cheats.html`) | 0 / 0 | 0.2 / 0 | 0 (0) | 0 (0) | ok | — |

### Temps de chargement (budget : 10 s)

Mesuré depuis le début de la navigation, serveur local (réseau négligeable). « Prêt à jouer » = le dernier des deux instants : premier rendu 3D et bouton « Jouer » actif (menu : fin du chargement de la page). **Rendu logiciel** : la compilation des shaders se fait sur le processeur, donc ces temps sont plutôt pessimistes par rapport à un GPU ; un dépassement ici est à confirmer sur le M1.

| Page | Page chargée (s) | Premier rendu 3D (s) | Bouton « Jouer » actif (s) | **Prêt à jouer (s)** | Blocage max au lancement de la partie (s) | ≤ 10 s |
|---|---|---|---|---|---|---|
| menu | 0.3 | — | 0.1 | **0.3** | — | oui |
| libre | 0.4 | 1.8 | 2.6 | **2.6** | 8.7 | oui |
| goofy | 0.4 | 2.7 | 3.1 | **3.1** | 2.2 | oui |
| arcade | 0.6 | 1.8 | 2.1 | **2.1** | 2.3 | oui |
| demo | 0.3 | 1.2 | — | **1.2** | — | oui |
| creatures | 0.7 | 0.6 | — | **0.6** | — | oui |
| ciel | 0.4 | 0.6 | — | **0.6** | — | oui |
| cascades | 0.4 | 0.8 | — | **0.8** | — | oui |
| vitrine | 0.1 | — | — | **0.1** | — | oui |
| galerie | 0.1 | — | — | **0.1** | — | oui |
| cheats | 0.3 | 2.0 | 2.4 | **2.4** | — | oui |

### Détail des erreurs

**goofy**
- `console.error` ×1 (rechargement) : [roadworld] Error: Véhicule inconnu : « true ». Disponibles : compact, sedan, taxi, sport, suv, pickup, van, ambulance, truck, bus, police_patrol, police_interceptor, police_swat, heli_police, char, camion_militaire, buggy, moto, tracteur, bulldozer, camion_po


### Mémoire GPU et rendu (fin de la séquence de touches)

| Page | Géométries | Textures | Programmes | Taille du canvas |
|---|---|---|---|---|
| libre | 96 | 8 | 20 | 480x270 |
| goofy | 167 | 5 | 28 | 560x315 |
| arcade | 127 | 44 | 12 | 480x270 |
| demo | 77 | 3 | 12 | 480x270 |
| creatures | 142 | 1 | 3 | 800x450 |
| ciel | 272 | 1 | 5 | 480x270 |
| cascades | 26 | 4 | 15 | 480x270 |
| cheats | 160 | 4 | 28 | 800x450 |

### Fichiers chargés mais absents de `precache.json`
(les jeux resteraient incomplets hors connexion)

Aucun.

## 2. Hors connexion

- `precache.json` : version `c1a7391b75ec`, 650 fichiers ; **introuvables sur le serveur** : aucun
- Bouton visible avec `?sw` : True ; avant : « Télécharger pour jouer hors connexion » ; après : « Prêt hors connexion » ; durée du téléchargement : 4.0 s
- Service worker aux commandes après rechargement : True ; entrées en cache : 652 ; fichiers de la liste absents du cache : 0
- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).

| Page | Bonne page affichée | Titre obtenu | Rendu 3D | 20 s de jeu hors ligne (appels p95, i/s) | Erreurs | Notes |
|---|---|---|---|---|---|---|
| menu | oui | Road World | — | — | 0 | — |
| libre | oui | Road World · Libre | oui, 4.9 i/s | 67 appels, 2.3 i/s | 0 | — |
| goofy | oui | Road World · Goofy | oui, 0.2 i/s | 220 appels, 1 i/s | 0 | — |
| arcade | oui | Road World · Arcade | oui, 7.4 i/s | 143 appels, 2.7 i/s | 0 | — |
| demo | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| creatures | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| ciel | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| cascades | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| vitrine | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| galerie | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| cheats | oui | Road World · Goofy | — | — | 1 | GOOFY On fait n’importe quoi. Tout casser, tout grimper, tout acheter. Chargemen |

Erreurs hors connexion :

- **cheats** `console.error` ×1 : [roadworld] Error: Véhicule inconnu : « true ». Disponibles : compact, sedan, taxi, sport, suv, pickup, van, ambulance, truck, bus, police_patrol, police_interceptor, police_swat, heli_police, char, c

## 3. Séances de 30 minutes (fuites mémoire, rendu, effacement)

Une séance par jeu : 30 min de jeu piloté au clavier, un relevé toutes les 30 s (tas JavaScript **après ramasse-miettes**, nœuds DOM détachés compris, écouteurs, mémoire résidente du navigateur dont le processus GPU, ressources des `WebGLRenderer`, objets de la scène, appels de rendu, triangles). Verdict : on compare la médiane de la fin à celle des minutes 5 à 9 (mise en route passée) ; « fuite probable » = croissance supérieure à 25 % et à un seuil absolu, pente positive et droite bien ajustée (R² ≥ 0,5).

> En rendu logiciel le jeu avance à quelques images par seconde : 30 minutes représentent donc bien moins d'images (voir « Images dessinées ») que sur un M1 à 60 i/s. Une fuite **par image** serait sous-estimée ; une fuite **par événement** (ouverture d'un écran, apparition d'un monstre, nouveau morceau de monde) est bien mesurée.

| Jeu | Durée réelle | Relevés / cycles | Images dessinées | Plantage | Erreurs | Chargement (prêt) | Appels p95 (médiane / max) | Triangles p95 (médiane / max) | Pire image |
|---|---|---|---|---|---|---|---|---|---|
| Libre | 30 min 51 s | 61 / 37 | 13 758 | non | 0 | 2.4 s | 67 / 91 | 65 569 / 122 557 | 7.3 s |
| Goofy | 30 min 53 s | 61 / 59 | 2 247 | non | 0 | 6.8 s | 415 / 528 | 746 296 / 1 034 412 | 4.3 s |
| Arcade | 30 min 48 s | 61 / 47 | 11 314 | non | 0 | 1.5 s | 139 / 166 | 341 617 / 368 571 | 7.1 s |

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
| Géométries GPU | 690  | 1 557  | +36.02 | 0.64 | **FUITE PROBABLE** (confirmée par le diagnostic « orphelins » : 165 géométries non partagées sorties de la scène sur 492 suivies) |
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
| Tas JavaScript | 12.6 Mo | 12.1 Mo | -0.03 | 0.10 | stable |
| Mémoire du navigateur (tous processus) | 788 Mo | 791 Mo | -0.24 | 0.03 | stable |
| dont processus GPU (SwiftShader) | 305 Mo | 311 Mo | -0.07 | 0.01 | stable |
| Nœuds DOM (détachés compris) | 5 178  | 5 209  | -21.83 | 0.05 | stable |
| Écouteurs d'événements | 1 323  | 1 330  | -5.54 | 0.05 | stable |
| Géométries GPU | 290  | 304  | -0.50 | 0.02 | stable |
| Textures GPU | 44  | 44  | +0.00 | 0.00 | stable |
| Programmes de shader | 106  | 110  | -0.33 | 0.03 | stable |
| WebGLRenderer créés (même libérés) | 38  | 39  | -0.14 | 0.04 | à surveiller |
| Objets de la scène 3D | 271  | 267  | -0.73 | 0.13 | stable |

Progression (sauvegarde) : début null → fin de séance, avant l'effacement null ; sauvegarde de départ : neuve.
Objets nommés repérés dans la scène (maximum vu) : aucun (objets non nommés : le train et les rampes ne sont pas identifiables par le nom).
Écrans exercés : hub : garage ×9; hub : personnage ×9; hub : missions ×9; hub : easter ×9.

Arcade : croissance du hub par écran (6 ouvertures/fermetures de chaque, mesure avant → après ; « créés » compte aussi les renderers déjà libérés, « vivants » ceux dont le contexte n'est pas perdu) :

| Écran | Nœuds DOM (détachés compris) | Nœuds attachés | Géométries | Textures | WebGLRenderer créés | WebGLRenderer vivants | Écouteurs |
|---|---|---|---|---|---|---|---|
| garage (×6) | 73 → 1475 | 40 → 40 | 109 → 165 | 44 → 44 | 2 → 14 | 1 → 1 | 37 → 817 |
| personnage (×6) | 1475 → 3443 | 40 → 40 | 165 → 215 | 44 → 44 | 14 → 26 | 1 → 1 | 817 → 895 |
| missions (×6) | 3443 → 3443 | 40 → 40 | 215 → 213 | 44 → 44 | 26 → 26 | 1 → 1 | 895 → 895 |

« Effacer la partie » : OK. Bouton trouvé : True ; confirmation affichée : True ; confirmée : True ; le jeu recharge la page lui-même : True. Écarts de la sauvegarde avec une partie neuve après relance : aucun.
Contenu juste après confirmation + 10 s : `{"v":1,"data":{"p":{"cash":0,"best":0,"selVeh":"compact","spectator":false,"selChar":"max","owned":{"compact":{"lvl":0,"paint":null}},"chars":{"max":1},"eggs":{`

Avertissements de la console : `THREE.GLTFLoader: Custom UV sets in "KHR_texture_transform" extension not yet supported.` ×123

Captures : `tools/results/soak/arcade-05min.jpg`, `tools/results/soak/arcade-10min.jpg`, `tools/results/soak/arcade-15min.jpg`, `tools/results/soak/arcade-20min.jpg`, `tools/results/soak/arcade-26min.jpg`, `tools/results/soak/arcade-fin.jpg`, `tools/results/soak/arcade-31min.jpg`

### Diagnostic « orphelins » (`smoke.py orphans`)

Pour distinguer une fuite d'un simple remplissage du GPU : on suit chaque géométrie et chaque texture envoyée au GPU et on compte celles qui ne sont plus référencées par **aucune scène rendue** et n'ont jamais été libérées (`dispose`). Les géométries marquées `shared` sont conservées volontairement par le streamer.

**libre** (6 min) : géométries GPU 55 → 88 ; orphelines 2 → **20** (dont plus de 2 min : 19) ; textures GPU — → — ; orphelines — → **—**.

Formes orphelines les plus nombreuses : 324 sommets / 0 indices [position,color,normal] (shared) ×8 (âge max 120 s); 24 sommets / 36 indices [position,normal,uv] ×2 (âge max 375 s); 1956 sommets / 0 indices [position,normal,color] ×1 (âge max 375 s); 14616 sommets / 0 indices [position,normal,color] ×1 (âge max 375 s); 1872 sommets / 0 indices [position,normal,color] ×1 (âge max 348 s).

**goofy** (6 min) : géométries GPU 163 → 492 ; orphelines 31 → **307** (dont plus de 2 min : 137) ; textures GPU 5 → 29 ; orphelines 0 → **19**.

Formes orphelines les plus nombreuses : 36 sommets / 0 indices [position,normal] ×57 (âge max 371 s); 1152 sommets / 0 indices [position,normal,color] ×24 (âge max 105 s); 108 sommets / 0 indices [position,normal,color] ×22 (âge max 107 s); 72 sommets / 0 indices [position,normal] ×20 (âge max 371 s); 144 sommets / 0 indices [position,normal,color] ×19 (âge max 371 s).

Textures orphelines les plus nombreuses : canvas 512x96 ×18 (âge max 330 s); canvas 2048x1024 ×1 (âge max 371 s).


## 3b. Chargement à froid : gzip et réseau lent

Chaque page est chargée à froid (cache désactivé) depuis un serveur local, avec le réseau bridé par Chromium. « Prêt » = premier rendu 3D et bouton « Jouer » actif ; il inclut le calcul du rendu logiciel (pessimiste). « Sans gzip » = serveur du dépôt tel quel ; « avec gzip » = fichiers texte compressés (ce que fait GitHub Pages ; les `.glb` et images restent bruts). Budget : prêt en 10 s au plus.

| Page | Réseau | Sans gzip : octets / prêt | Avec gzip : octets / prêt | Gain gzip | ≤ 10 s (avec gzip) |
|---|---|---|---|---|---|
| menu | correct (20 Mbit/s, 40 ms) | 0.2 Mo / 0.6 s | 0.1 Mo / 0.4 s | −65 % | oui |
| libre | correct (20 Mbit/s, 40 ms) | 1.8 Mo / 2.8 s | 0.7 Mo / 2.3 s | −61 % | oui |
| goofy | correct (20 Mbit/s, 40 ms) | 1.6 Mo / 3.5 s | 0.5 Mo / 3.0 s | −66 % | oui |
| arcade | correct (20 Mbit/s, 40 ms) | 4.4 Mo / 4.3 s | 3.4 Mo / 3.8 s | −22 % | oui |
| menu | lent (1,6 Mbit/s, 150 ms) | 0.2 Mo / 1.6 s | 0.1 Mo / 1.3 s | −65 % | oui |
| libre | lent (1,6 Mbit/s, 150 ms) | 1.8 Mo / 12.2 s | 0.7 Mo / 7.6 s | −61 % | oui |
| goofy | lent (1,6 Mbit/s, 150 ms) | 1.6 Mo / 11.3 s | 0.5 Mo / 7.1 s | −66 % | oui |
| arcade | lent (1,6 Mbit/s, 150 ms) | 4.4 Mo / 25.7 s | 3.4 Mo / 21.7 s | −22 % | **NON** |


## 3c. Saccades pendant la conduite (images lentes)

Chaque image est enregistrée (`requestAnimationFrame`) pendant un **témoin à l'arrêt** (aucune touche) puis trois vitesses : **lent** (accélérations brèves), **normal** (Z tenu) et **turbo** (Maj, ou Tab dans Goofy), 45 s chacune, **sans aucun relevé pendant la mesure** (les relevés des séances de 30 min bloquent la page, on ne s'en sert pas ici). Une **saccade** = une image plus longue que 3 fois la durée **typique d'une image lente** du jeu (médiane des images de 50 ms et plus) et d'au moins 500 ms : elle distingue un à-coup (chargement d'un morceau de monde, compilation d'un shader) du rythme normal du rendu logiciel.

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

Pendant la conduite (trois vitesses, 90 s chacune), chaque seconde on prend 11 points : devant la voiture (0, 7, 15, 30 et 60 m) et sur les bas-côtés (±8 à ±10 m), et on compare la **hauteur logique** du terrain (`heightAt` du jeu : ce que touchent les roues) au **maillage réellement présent** dans la scène (rayon vertical). **Trou** = aucun maillage sous le point ; **sol incohérent** = le maillage le plus proche est à plus de 1 m + 2 cm par mètre de la hauteur logique (la voiture s'enfoncerait ou volerait). Les points sous l'eau sont ignorés. Le test lit la scène de l'extérieur : une anomalie ici est un **indice à confirmer** sur la capture, pas une preuve.

| Jeu | Points testés | Trous | Sol incohérent | Écart maillage − logique : médiane / p95 / max (m) | Parcours (distance, zones de 20 m, étendue x × z) | Calibrage | Erreurs |
|---|---|---|---|---|---|---|---|
| libre | 2157 | 0 | 0 | 0.07 / 0.25 / 0.66 | 3979 m, 152 zones, 1273 × 3708 m | init {'h': True, 'o': False, 'sea': 0} | 0 |
| goofy | 2255 | 0 | 0 | 0.01 / 0.02 / 0.05 | 1112 m, 57 zones, 46 × 1097 m | init {'h': True, 'o': True, 'sea': None} ; décalage d'origine de signe 1 retenu (écarts : {'-1': 1251}) | 0 |
| arcade | 473 | 0 | 0 | 0.06 / 0.06 / 0.06 | non mesuré | init {'h': False, 'o': False, 'sea': None} | 0 |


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

### Commits testés
- Pages, hors connexion, modèles, trous dans le sol, rechargement après partie : commit `9bcd49a` (10 décembre, précache `c1a7391b75ec`, 650 fichiers).
- Séances de 30 minutes (Libre, Goofy, Arcade) : commit `e516cac` (8 décembre). Vérifications ciblées de la fuite de Goofy, du hub d'Arcade, du réseau et des saccades : `48192ec`.

### Défaut BLOQUANT trouvé cette fois
**Goofy ne se relance plus après une première partie** : « IMPOSSIBLE DE LANCER LE JEU : Véhicule inconnu : « true » ». Cause : `games/goofy/player/vehicle.js` ligne 24, `PLAYER_MODEL = (save.car && (save.car === 'evo' || …)) || 'evo'` vaut le booléen `true` quand `save.car === 'evo'` (valeur écrite dès la première partie). Demande `8-6-goofy-impossible-de-relancer` (mission 6). Aucun de mes tests précédents ne le voyait : ils partaient d'un profil neuf. Le test de **rechargement après partie** (`smoke.py pages`) l'attrape désormais ; Libre, Arcade et le garage passent.

### Ce qui va bien
- Aucune erreur (`pageerror`, `console.error`, `requestfailed`, HTTP ≥ 400) ni plantage pendant les trois séances de 30 minutes.
- **Libre : pas de fuite démontrée.** Tas JavaScript stable (≈ 10 Mo), nœuds DOM stables, mémoire du navigateur +70 Mo. Les géométries GPU montent de 64 à ≈ 190 parce que three n'envoie une géométrie au GPU qu'à son premier affichage : le compteur rejoint le nombre d'objets de la scène (≈ 190). Le diagnostic « orphelins » ne trouve que quelques géométries (la plupart marquées `shared`, donc conservées volontairement), en nombre stable.
- **Effacer la partie** : fonctionne dans les trois jeux (la sauvegarde redevient identique à une partie neuve, y compris la voiture).
- **Boutique B de Libre** : les achats passent ; **créatures** présentes dans la scène de Libre. Le **train** n'est pas identifiable (ses objets ne sont pas nommés).
- **Gzip** : divise par 2,5 à 3 les octets transférés de Libre et Goofy (1,8 → 0,7 Mo, 1,6 → 0,5 Mo).

### Défauts (demandes `docs/requests/8-*`)
| Défaut | Demande | Destinataire | État |
|---|---|---|---|
| **Goofy ne se relance pas après une première partie** (booléen `true` pris pour un identifiant de voiture) | `8-6-goofy-impossible-de-relancer` | mission 6 | **ouverte, BLOQUANT** |
| Goofy : les entités (monstres, boss, météores) retirées de la scène ne libèrent ni géométries, ni matières, ni étiquettes : 307 géométries et 19 textures orphelines en 6 min ; 405 → 1 580 géométries en 30 min | `8-6-goofy-fuite-entites` | mission 6 | **ouverte**, importante, confirmée le 9 déc. |
| Arcade (via `ui.garage` / `ui.card` de `common/ui/`) : +234 nœuds DOM et +130 écouteurs par ouverture du garage, +328 nœuds par ouverture de « personnage » | `8-10-ui-garage-card-dom-detache` | mission 10 (copie 7) | **ouverte**, mineure |
| Arcade : 21,7 s pour être prêt à 1,6 Mbit/s (60 bâtiments chargés avant le hub), budget 10 s | `8-7-arcade-chargement-reseau-lent` | mission 7 | **ouverte**, confort |
| Goofy : Q et D ne tournaient pas | `8-6-goofy-touches-qd` | mission 6 | résolue |
| Goofy : 401 à 437 appels de rendu | `8-6-goofy-poids-rendu` | mission 6 | résolue pour le jeu normal (241 appels) |
| Précache sans les dossiers `tools/` et `missions/` | `8-chef-precache-dossiers-exclus` | chef | résolue |
| Arcade : bas du hub coupé à 800×450 | `8-7-arcade-hub-petite-fenetre` | mission 7 | ouverte, mineure ; **pas revérifiée** depuis le 7 déc. |

**Rectification** : j'avais écrit que le garage d'Arcade « créait 2 renderers par ouverture sans les libérer ». C'est faux : ils sont créés mais libérés (`stage.js`, `release()`), et le nombre de renderers **vivants** reste à 1. Seuls le DOM détaché et les écouteurs fuient.

### Trous dans le sol (chantier 1) : aucun trou trouvé
Maillage rendu comparé à la hauteur logique du terrain (`heightAt`), 11 points par seconde devant et sur les bas-côtés, trois vitesses (90 s chacune) : **Libre 2 157 points sur 3 979 m parcourus (152 zones de 20 m), Goofy 2 255 points sur 1 112 m (57 zones), Arcade 473 points** : 0 trou, 0 sol incohérent ; écart maximal 0,66 m (Libre) et 0,05 m (Goofy). Le test est sensible : avec le mauvais signe du décalage d'origine de Goofy il signale 1 251 anomalies, écart jusqu'à 17 m. **Limite** : seul le parcours de la voiture en rendu logiciel est couvert (1 à 4 km) ; l'absence de trou n'est pas prouvée ailleurs, et le test ne voit pas un trou dans un maillage de décor (arbres, bâtiments).

### Saccades (chantier 2) : non concluant
En rendu logiciel, les arrêts longs (jusqu'à 8,8 s) apparaissent **aussi voiture arrêtée** (Libre 6 en 45 s, Arcade 8, Goofy 4) : on ne peut pas les attribuer à la conduite ; ils viennent très probablement du rendu logiciel sur un seul processeur. Le critère de la fiche (images > 50 ms) n'est pas évaluable ici. À mesurer sur le MacBook M1 (F3).

### Pas encore fait (fiche du testeur)
Essais de saut, z-fighting avant/après, anomalies de Goofy (monstres qui fusionnent, billets, nitro, étoiles de police).

### Limites de ces mesures
- Rendu logiciel (SwiftShader, 1 CPU) : les images/s et les temps de chargement ne sont pas ceux d'un MacBook M1 ; seuls les appels de rendu, les triangles et les comptes d'objets sont indépendants du GPU.
- La séance de Goofy utilise une sauvegarde riche (2 M$) et rachète toute la boutique à chaque cycle : c'est un cas extrême, pas une partie typique.
- Les 30 minutes représentent peu d'images en rendu logiciel (quelques images/s) : une fuite **par image** serait sous-estimée, une fuite par événement (ouverture d'un écran, apparition d'un monstre) est bien mesurée.
- Le comptage des géométries d'Arcade de la séance de 30 minutes additionne des renderers déjà libérés (corrigé depuis dans le script, séance non refaite) : ne pas s'y fier pour Arcade.
- Le clic sur le canvas n'est pas simulé (il plante Chromium sans écran) ; les touches ne vérifient pas la réaction du jeu.


## Rejouer

```
pip install playwright && playwright install chromium
python3 tools/smoke.py all
```
