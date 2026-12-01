# L'ancien jeu : Route Infinie v17 (en ligne aujourd'hui)

Un seul fichier HTML (`index.html` à la racine, ~1,06 Mo) fabriqué par `src/build.py` à partir de `src/` : 30 scripts classiques concaténés dans **une seule portée** (donc beaucoup de variables globales partagées : `P`, `R`, `keys`, `money`…), CSS dans `src/css/style.css`, HTML de l'interface dans `src/index.html`. Three.js r128 (`src/lib/three.min.js`).
**C'était un prototype.** On ne le « répare » plus : on **extrait** ce qui vaut le coup dans les modules propres, et on **porte Goofy** (mission 6).

## Carte des fichiers (`src/js/`) → qui les reprend
| Fichier (lignes) | Contenu | Repris par |
|---|---|---|
| `00-core` (112) | constantes monde (CH=160, ROAD_SP=1500), biomes, bruit, `roadX/roadWd/laneX`, `surfaceAt` | 5 (monde), 6 |
| `10-rendering` (65) · `11-sky` (153) | rendu, brouillard, ciel, cycle jour/nuit (`DAY_PLAN`, 1000 s) | 3 (ciel), 1 (rendu) |
| `20-terrain-shader` (83) · `22-chunks` (307) | shader de terrain, chunks, végétation instanciée | 5, 3 (chargement), 6 |
| `21-models` (197) | modèles procéduraux (voiture, animaux) | 4, 6 |
| `23-structures` (470) · `24-sites` (435) | villages, églises, fermes, temples, stations, bord de route | 5 |
| `65-city` (558) + `BIOME-VILLE.txt` | villes, passants, voitures de ville (**plu à tes amis**) | 5, 7 (réf.), 6 |
| `30-state` (99) · `31-tools` (231) | état global, touches, outils géométrie (`mergeGeos`, `xform`, `plain`) | 1, 6 |
| `40-player-car` (301) · `42-damage` (116) · `70-simulation` (189) | voiture du joueur, déformation/dégâts, physique | 4 |
| `43-people` (130) | modèle de personnage (civil, agent, GIGN) | 4 |
| `50-traffic` (223) | 8 types de véhicules (berline, taxi, sport, pick-up, fourgon, ambulance, bus, camion) | 4 |
| `51-particles` (125) | particules (feu, lueur, fumée, sang, éclaboussures), explosions | 4 (fx) |
| `41-audio` (79) | sons procéduraux (Web Audio) | 1 |
| `52-animals` (187) | animaux, raretés (3 niveaux) | 5, 6 |
| `60-economy` (52) · `61-entities` (222) · `62-shop` (56) · `63-gabriel` (73) | argent, sauvegarde, boss, boutique, image de Gabriel Vatal | 6 |
| `64-survival` (133) · `67-foot` (187) | points de vie, mort, réparation, moteur/blindage, marche à pied | 6 (réf. 7) |
| `66-police` (376) · `68-cannon` (197) | recherche/étoiles, 3 types de police, agents ; canon et Léviathan | 6 (réf. 7) |
| `80-display` (173) · `81-menu` (104) · `90-boot` (106) · `css/style.css` · `index.html` | caméra, HUD, écran d'accueil, boucle, interface | 2, 6 |

## Mécaniques de la v17 à conserver pour Goofy
- **Argent** : tuer des animaux (plus rares = plus d'argent), faire exploser des voitures, écraser des passants (12 $, ×3 rare, ×10 légendaire, combo jusqu'à ×5), détruire des voitures de police (500 / 1 000 / 2 800 $).
- **Boutique** (touches 1–9) : Réparer · Gabriel Vatal 300 $ · Pluie de météores 400 $ · Boss 500 $ · Chaos total 600 $ · Blindage 3 000 $ (+50 PV) · Moteur renforcé 25 000 $ (+12 % vitesse, +25 % accélération) · Canon automatique 100 000 $ · Léviathan 1 000 000 $ (doré, 4 canons, missiles à tête chercheuse, portée 150 m, +20 % vitesse). *« Pluie de vaches » et « Brainrots ×5 » ont été retirés à la demande de Noé.*
- **Vie et mort** : voiture 100 PV (150 avec blindage), à pied 100 PV ; explosions de voitures n'abîment pas la voiture du joueur ; mort = « Remorquage »/« Frais d'hôpital » = 5 % de l'argent ; réparation payante (boutique 10 $/PV, station 5 $/PV).
- **À pied** : F descend/monte, C rappelle la voiture, Tab sprint.
- **Police** : chaleur → 1–4 étoiles (18/50/100/170), patrouille / intercepteur / fourgon GIGN, agents qui descendent tirer et remontent ; ne vient que si le joueur fait trop de dégâts.
- **Compteurs** : animaux (rouge), voitures (orange), passants ; **même taille** que l'argent ; panneau gauche (~¼ de l'écran) teinté selon le biome, masquable (A+Z+E ou H).
- Gabriel Vatal : image choisie par le joueur (touche G ou glisser-déposer).
- Jour/nuit : cycle de ~16 min, nuit qui tombe lentement ; pas d'arbres roses/violets ; biomes : plaine, forêt, bouleaux, taïga, désert, savane, jungle, neige…

## Pièges connus (à ne pas répéter)
- Three r128 : les couleurs hexadécimales brutes sont traitées comme **linéaires** → elles paraissent délavées. Choisir des teintes plus sombres/saturées pour les lampes, ou régler l'encodage de sortie une fois pour toutes (noyau).
- Particule « glow » à `k=1` = sphère additive qui **se dilate** (réservée aux explosions) ; pour des halos, utiliser des **sprites à dégradé radial**.
- Fumée des dégâts : elle **vient vers la caméra** et gâche la vue → **interdit** (Noé). Flammes sur le capot à la place.
- Pause de ~3 s au changement de vue (matériaux créés à la volée) → préchauffage.
- Origine flottante (`ox/oz`, recentrage tous les 1000 m) : toute position « monde » ≠ position « scène ».
- La ville ne doit pas piéger la voiture : la marche arrière (S) existe, pas en vol.

## Ce que Noé a dit de la v17
Premier retour : ses amis ont aimé, **surtout la ville** (lui moins). Il veut garder l'âme de Goofy.
