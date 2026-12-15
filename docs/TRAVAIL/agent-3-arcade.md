# Agent 3 — Arcade (`games/arcade/`)
**La copie la plus parfaite possible de Smashy Road Wanted 2, sans bug**, jaune, totalement indépendante (voir `docs/DIRECTION.md` : aucun asset ni nom de l'original — règle du projet, elle ne change pas).

## À faire
1. Zéro bug dans le monde et le jeu ; teste longuement chaque mission.
2. Fais tenir l'accueil à 800×450 (`docs/requests/8-7-arcade-hub-petite-fenetre.md`).
3. Étoiles de police, étoiles de recherche 0–6, hélicoptères, chars, missions, destruction : fidèles à l'esprit du jeu.
4. Boutons de l'accueil : couleurs différentes de celles de Goofy (jamais le même violet ; le jaune d'Arcade ne doit pas être celui du bouton « Jouer » de l'enfant/menu) ; voir l'agent interface.
5. Chargement ≤ 10 s : zone de départ d'abord, le reste après « Jouer ».
6. Messages de bugs et besoins d'assets : section `MESSAGE POUR LE CHEF`.

## Ajout 9 déc. (Noé, après test) — Arcade
Imite au maximum Smashy Road (copie indépendante : cherche/génère des assets équivalents, sans noms ni assets d'origine ; pas de pillage de sites).
1. **Le sol d'abord** (priorité absolue) : on passe encore à travers des choses ; fausses routes ; collisions à corriger.
2. **Tremplins** : ce sont des **camions/canons tremplins** (comme Smashy Road), pas de simples rampes ; on ne les prend **que dans le bon sens** (aujourd'hui : on passe à travers dans un sens et on saute dans l'autre — inversé/mauvais). Idem pour les véhicules PNJ.
3. **Début de partie** : voiture quasi incassable au début, pouvoir foncer dans les gens jusqu'à l'arrivée de la police. Étoiles = vraies étoiles (agent 6 fournit le composant).
4. **Voiture qui se répare toute seule** : à supprimer. Bus qui bugge : à corriger.
5. **Boosts** largués par hélicoptères, avec **raretés** (commun, rare, épique, légendaire), comme les véhicules. Expliquer à l'écran les deux icônes casque sous la carte.
6. **Score** : monte avec le temps et avec les explosions (comme le jeu de base).
7. **Police** : peut entrer dans ton véhicule et t'emmener (arrestation). Percussions/casse : très bien, garde.
8. **Maisons** : sans rapport avec le jeu, à changer. **Carte** : ouvrable, points posables. HUD : mêmes règles que les autres jeux (agent 6). Bouton « sortie » et bouton « Tir » : voir agent 6.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
1. **Arcade (ta liste ci-dessus)** : vérifie dans la v5 les points encore ouverts : tremplins dans le bon sens seulement, boosts largués par hélicoptères avec raretés, score (temps + explosions), police qui arrête, carte avec points, bus. Ce qui est fait : note-le dans `AGENT.md`, ne le refais pas.
2. **Police de Goofy** : tu possèdes `games/goofy/police/`. La police de Goofy ne poursuit que si on fait trop de dégâts (tuer des animaux, exploser des voitures) ; étoiles 0–5 avec le composant de l'agent 6 ; policiers qui sortent/montent dans leurs voitures ; voitures de police qui font mal ; **policiers à tuer** ; difficulté qui monte avec le niveau (plus de police). Code indépendant d'Arcade (aucun import entre jeux) mais ton expérience s'y applique.
3. Garde Arcade **sans aucun modèle de `assets/models/`** (décision déjà prise) ; accueil 800×450 : OK, à ne pas casser.

## Message du chef — 10 déc. (lot 19)
Retire `games/arcade/cars/collide.js` : la collision voiture-voiture est maintenant dans `common/vehicles` (`docs/requests/8-jeux-collisions-vehicules.md`), sinon les dégâts sont doublés. Chargement en réseau lent : 21,7 s à 1,6 Mbit/s (`docs/requests/8-7-arcade-chargement-reseau-lent.md`) → à réduire (≤ 10 s) sans retirer de contenu.

**Chef, 10 déc. (lot 20)** : Arcade v6 fusionné (sol audité à 0 objet sur route, tremplins à sens unique, boosts par hélicoptère, police qui arrête, score). Étoiles : `createStars` de l'agent 6 pas encore livré. Prochain : la police de Goofy (`games/goofy/police/`, tâche 2 de ta vague D).

## Retour de test de Noé sur Arcade (13 déc. soir) — PRIORITÉS
**Il aime** : la carte, les menus (étoiles incluses), les véhicules « extrêmement bien faits », les hélicoptères, la nuit qui tombe, casser les arbres, les sauts, la nitro, le jeu « ultra cool ». **Priorité absolue : une base stable, surtout les routes.** Dans l'ordre :
1. **Routes** : elles vibrent, on voit la texture du dessous clignoter (z-fighting : décale/ordonne les couches, polygonOffset), certaines **s'arrêtent d'un coup**, une route ne doit jamais s'arrêter pour laisser place à l'eau : de vraies routes, continues. Bâtiments plus soignés.
2. **Police** : à 22 000–40 000 points, 15 voitures le poussent, il reste coincé contre un mur, ça vibre et explose : la police doit gêner **moins** (plafonner le nombre qui poussent, pas de coincement, vibration contre les murs) et il faut pouvoir la **semer**. Les voitures poussées donnent une accélération absurde : à limiter.
3. **Roues** : les roues des voitures disparaissent parfois : toujours visibles.
4. **Un biome** n'a que des cubes noirs / pyramides noires (décor manquant) : à corriger.
5. **Tremplins** : remplacer par des **camions qui roulent avec une rampe à l'arrière**, à prendre « subtilement » (sinon, rampes franchissables des deux côtés). Bug : arriver très lentement sur un tremplin le téléporte.
6. **Interface** : la carte n'est toujours pas cliquable ; des éléments sortent de l'écran ; des **icônes** pour chaque objet / caisse commune et pour les objets (touche R).
7. Passer à travers certains objets (collisions manquantes).
Règle inchangée : copie fidèle de Smashy Road Wanted 2, mais **aucun asset ni nom ni code de l'original** ; les assets de `assets/bibliotheque/` peuvent servir si cela convient au style (Arcade reste voxel). Noé pense aussi récupérer un code tiers « copie de SWR2 » : ne l'attends pas, garde ta version.

## Retours de Noé, 14 déc. soir (Arcade)
Il redit que ces points ne sont toujours pas faits :
- **Tremplins → camions qui roulent dans la carte** et servent de rampes (pas de rampes fixes).
- **Camion citerne** : il doit **exploser** (le camion haut n'explose pas, très gênant).
- **Police** toujours trop pénible (voir sa critique détaillée plus haut). Escalade voulue : petite voiture blanche et bleue → SWAT → BRI → armée → **extraterrestres**, longtemps après.
- **Touche A** (avance sans arrêt) doit marcher aussi dans Arcade.
- **Mêmes biomes** que Chaos Road.
- **Icônes** pour voir les éléments (toujours absentes, « insupportable »), et les objets qui descendent avec R ne se voient toujours pas.
- **Nitro** : il préfère Tab (Maj fonctionne aussi, on garde les deux).
- Routes réparées : bien.
- Bug vu en capture : l'étiquette « CAISSE COMMUNE 38 M » (balise de largage) sortait de l'écran à gauche → corrigé par le chef (largeur mesurée).
Nom : « Arcade » reste (pas le nom de l'autre jeu).

## Retour du chef sur ta v7 (15 déc.)
Fusionné : tout `games/arcade` (chocs via `vehicleCollisions`, préchargement). **Pas fusionné : `games/goofy/police/police.js`** (5 étoiles + Blindé), car il importe `render/render.js` et `world/world.js` (monde commun) alors que `main` a Chaos Road v17 avec `render-1.js`, `world-1.js`, `world-2.js` (pas de `hwyK` ni `solidPushObj`). Ton fichier est conservé dans `docs/requests/police-goofy-agent3-v7-monde-commun.js.txt`. **À faire :** repars de `games/goofy/police/police.js` actuel de `main`, applique seulement le passage à 5 étoiles et le Blindé, garde les imports v17, vérifie avec le smoke.
Le chef a remis dans Arcade : étiquette de largage (`eggs/airdrop.js`), touche A et nitro Tab (`game.js`, `onfoot/player.js`), citerne qui explose en grand (`hub.js`). **Reclone `main` avant de livrer** pour ne pas les écraser.
Toujours attendus : camions-rampes, police (escalade jusqu'aux extraterrestres), icônes, biomes, carte cliquable, roues, cubes noirs.
