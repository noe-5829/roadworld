# Résultats des tests automatiques (mission 8, testeur)

Généré par `python3 tools/smoke.py report` le 2026-12-14. Navigateur : 158.0.8127.88 sur Linux-6.18.44-fc-v1607-x86_64-with-glibc2.39, rendu **logiciel** (SwiftShader), fenêtre 800x450.

> **Lire les fps avec prudence** : SwiftShader dessine avec le processeur, pas avec un GPU. Les « images/s » ci-dessous servent à comparer les jeux entre eux et à repérer les blocages, pas à prédire le MacBook M1. Les **appels de rendu** et les **triangles** (`renderer.info`) ne dépendent pas du GPU : c'est la mesure fiable. Budgets de `docs/PERFORMANCE.md` (palier high) : ≤ 350 appels, ≤ 1 200 000 triangles par image.

## 1. Pages : erreurs, images/s, rendu

| Page | Erreurs (titre / en jeu) | Images/s (titre / en jeu) | Appels p95 (max) | Triangles p95 (max) | Poids pour un M1 | Notes |
|---|---|---|---|---|---|---|
| menu (`index.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| libre (`games/libre/`) | 0 / 0 | 5.6 / 3.5 | 59 (73) | 113 433 (145 852) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| goofy (`games/goofy/`) | 0 / 0 | 0.2 / 1.6 | 217 (217) | 340 498 (340 498) | limite | rechargement après partie : ok; partie lancée par « Jouer » |
| arcade (`games/arcade/`) | 0 / 0 | 14.2 / 6.7 | 74 (76) | 50 539 (53 763) | ok | rechargement après partie : ok; partie lancée par « Jouer » |
| demo (`common/vehicles/demo/`) | 0 / 0 | 6.9 / 7.8 | 109 (113) | 71 649 (71 661) | ok | rechargement après partie : ok; pas d'écran-titre |
| creatures (`common/creatures/demo/`) | 0 / 0 | 9.3 / 6.9 | 45 (45) | 50 424 (50 424) | ok | pas d'écran-titre |
| ciel (`common/sky/demo/`) | 0 / 0 | 9.8 / 10.9 | 94 (97) | 4 639 (4 959) | ok | pas d'écran-titre |
| cascades (`common/stunts/demo/`) | 0 / 0 | 8 / 9.2 | 28 (28) | 19 825 (19 825) | ok | pas d'écran-titre |
| vitrine (`menu/vitrine.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| galerie (`assets/models/galerie.html`) | 0 / 0 | 0 / 0 | 0 (0) | 0 (0) | — | — |
| cheats (`games/goofy/cheats.html`) | 0 / 0 | 0.2 / 0 | 0 (0) | 0 (0) | ok | — |

### Temps de chargement (budget : 10 s)

Mesuré depuis le début de la navigation, serveur local (réseau négligeable). « Prêt à jouer » = le dernier des deux instants : premier rendu 3D et bouton « Jouer » actif (menu : fin du chargement de la page). **Rendu logiciel** : la compilation des shaders se fait sur le processeur, donc ces temps sont plutôt pessimistes par rapport à un GPU ; un dépassement ici est à confirmer sur le M1.

| Page | Page chargée (s) | Premier rendu 3D (s) | Bouton « Jouer » actif (s) | **Prêt à jouer (s)** | Blocage max au lancement de la partie (s) | ≤ 10 s |
|---|---|---|---|---|---|---|
| menu | 0.3 | — | 0.1 | **0.3** | — | oui |
| libre | 0.8 | 2.3 | 3.2 | **3.2** | 10.3 | oui |
| goofy | 0.7 | 2.4 | 2.8 | **2.8** | 1.8 | oui |
| arcade | 0.4 | 1.0 | 1.2 | **1.2** | 1.8 | oui |
| demo | 0.3 | 1.1 | — | **1.1** | — | oui |
| creatures | 0.6 | 0.5 | — | **0.5** | — | oui |
| ciel | 0.4 | 0.6 | — | **0.6** | — | oui |
| cascades | 0.3 | 0.8 | — | **0.8** | — | oui |
| vitrine | 0.2 | — | — | **0.2** | — | oui |
| galerie | 0.1 | — | — | **0.1** | — | oui |
| cheats | 0.7 | 2.2 | 2.4 | **2.4** | — | oui |

### Détail des erreurs

Aucune erreur sur aucune page.

### Mémoire GPU et rendu (fin de la séquence de touches)

| Page | Géométries | Textures | Programmes | Taille du canvas |
|---|---|---|---|---|
| libre | 77 | 9 | 21 | 480x270 |
| goofy | 155 | 9 | 30 | 560x315 |
| arcade | 69 | 3 | 11 | 480x270 |
| demo | 76 | 3 | 12 | 480x270 |
| creatures | 26 | 20 | 3 | 800x450 |
| ciel | 271 | 1 | 5 | 480x270 |
| cascades | 26 | 4 | 15 | 480x270 |
| cheats | 155 | 4 | 28 | 800x450 |

### Fichiers chargés mais absents de `precache.json`
(les jeux resteraient incomplets hors connexion)

Aucun.

## 2. Hors connexion

- `precache.json` : version `7ede046b7da0`, 695 fichiers ; **introuvables sur le serveur** : aucun
- Bouton visible avec `?sw` : True ; avant : « Télécharger pour jouer hors connexion » ; après : « Prêt hors connexion » ; durée du téléchargement : 3.7 s
- Service worker aux commandes après rechargement : True ; entrées en cache : 697 ; fichiers de la liste absents du cache : 0
- Test fait avec le réseau coupé (serveur arrêté **et** Chromium en mode hors ligne).

| Page | Bonne page affichée | Titre obtenu | Rendu 3D | 20 s de jeu hors ligne (appels p95, i/s) | Erreurs | Notes |
|---|---|---|---|---|---|---|
| menu | oui | Road World | — | — | 0 | — |
| libre | oui | Road World · Libre | oui, 4.7 i/s | 46 appels, 1.1 i/s | 0 | — |
| goofy | oui | Road World · Goofy | oui, 0.2 i/s | 181 appels, 0.8 i/s | 0 | — |
| arcade | oui | Road World · Arcade | oui, 12.2 i/s | 70 appels, 6 i/s | 0 | — |
| demo | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| creatures | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| ciel | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| cascades | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| vitrine | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| galerie | exclue du précache (voulu par `chef/build_root.py`) | — | — | — | — | non évaluée |
| cheats | oui | Road World · Goofy | oui, 0.2 i/s | — | 0 | — |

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

Pendant la conduite (trois vitesses, 60 s chacune), chaque seconde on prend 11 points : devant la voiture (0, 7, 15, 30 et 60 m) et sur les bas-côtés (±8 à ±10 m), et on compare la **hauteur logique** du terrain (`heightAt` du jeu : ce que touchent les roues) au **maillage réellement présent** dans la scène (rayon vertical). **Trou** = aucun maillage sous le point ; **sol incohérent** = le maillage le plus proche est à plus de 1 m + 2 cm par mètre de la hauteur logique (la voiture s'enfoncerait ou volerait). Les points sous l'eau sont ignorés. Le test lit la scène de l'extérieur : une anomalie ici est un **indice à confirmer** sur la capture, pas une preuve.

| Jeu | Points testés (dont en ville) | Trous | Sol incohérent | Écart maillage − logique : médiane / p95 / max (m) | Parcours (distance, zones de 20 m, étendue x × z) | Calibrage | Erreurs |
|---|---|---|---|---|---|---|---|
| libre | 1608 (—) | 0 | 0 | 0.06 / 0.22 / 0.47 | 1540 m, 79 zones, 397 × 1460 m | init {'h': 'heightAt', 'o': False, 'origin_fn': False, 'sea': 0} | 0 |
| goofy | 1518 (—) | 0 | 0 | 0.0 / 0.0 / 0 | 1077 m, 54 zones, 57 × 1062 m | init {'h': 'surfaceAt', 'o': False, 'origin_fn': True, 'sea': None} ; décalage d'origine de signe 1 retenu (écarts : {}) | 3 |
| goofy-ville | 1111 (—) | 0 | 0 | 0 / 0 / 0.0 | 20 m, 2 zones, 1 × 12 m | init {'h': 'surfaceAt', 'o': False, 'origin_fn': True, 'sea': None} ; décalage d'origine de signe 1 retenu (écarts : {}) | 3 |


## 3e. Goofy : le nitro descend-il ?

Profil neuf, partie lancée ; on lit la barre « NITRO » du HUD (variable CSS `--v`, de 0 à 1) pendant 3 phases de 8 s : **Z + Maj** (nitro tenu), **rien**, **Z seul**. Le déplacement de la caméra confirme que la voiture roule.

| Phase | Début | Fin | Min | Max | Déplacement (m) |
|---|---|---|---|---|---|
| nitro tenu (Z + Maj) | 0.996 | 0.887 | 0.887 | 0.996 | 6.3 |
| rien (relâché) | 0.887 | 0.995 | 0.887 | 0.995 | 22.8 |
| Z seul | 0.995 | 1 | 0.995 | 1 | 26.4 |

Verdict : **descend**. Départ : {'hidden': False, 'v': 1, 'x': 0, 'z': 8.196423308638293}.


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


## 3g. Packs d'assets : lesquels servent vraiment ?

Deux sources : (1) les **références écrites dans le code** (chemin de modèle ou de dossier dans `games/<jeu>/` ou `common/`) ; (2) les fichiers `.glb` **réellement chargés** pendant mes tests de pages (36 s de jeu par page : un modèle chargé plus tard n'y figure pas). `assets/bibliotheque/utilises.txt` liste 0 chemin(s) déclaré(s).

| Pack | Modèles | Références dans le code (Libre / Goofy / Arcade / socle) | Chargés pendant les tests (Libre / Goofy / Arcade / garage) | Verdict |
|---|---|---|---|---|
| `bibliotheque/animaux-animes` | 12 | 0 / 0 / 0 / 12 | 0 / 0 / 0 / 0 | utilisé |
| `bibliotheque/animaux-ferme-statiques` | 7 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/arbres-stylises` | 45 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/dinosaures-statiques` | 6 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/ferme-batiments` | 13 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/nature-simple` | 13 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/nature-ultimate` | 150 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/train` | 14 | 13 / 0 / 0 / 0 | 12 / 0 / 0 / 0 | utilisé |
| `bibliotheque/transports` | 12 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `bibliotheque/village-medieval` | 44 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | **inutilisé** |
| `models/buildings` | 40 | 0 / 0 / 0 / 28 | 28 / 0 / 0 / 0 | utilisé |
| `models/nature` | 173 | 0 / 0 / 0 / 40 | 40 / 0 / 0 / 0 | utilisé |
| `models/roads` | 95 | 0 / 0 / 0 / 12 | 12 / 0 / 0 / 0 | utilisé |
| `models/vehicles` | 50 | 0 / 0 / 0 / 1 | 0 / 0 / 0 / 0 | utilisé |
| `models/vehicles-quaternius` | 7 | 0 / 0 / 0 / 7 | 3 / 0 / 0 / 7 | utilisé |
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
