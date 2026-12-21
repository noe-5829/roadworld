# Agent 2 — Goofy (`games/goofy/`)
Goofy = Libre + fun. Jeu à finir en premier. Thème violet.

## À faire (par priorité)
1. **Plus de « brain rot »** et de trucs aléatoires qui apparaissent : supprime-les tous. Seuls restent de vrais animaux, les monstres par biome (avec chance), les boss déclenchés par le joueur.
2. **Billets sur la route** : trop nombreux, illisibles, cachent le jeu → supprime ou rends discrets (peu, petits, sur les côtés).
3. **Bugs** : zéro bug. Passe à travers des endroits de la carte, vol incohérent (parfois collé au sol, parfois on s'envole, parfois ça ne marche pas) → reprends la physique de Libre (plus réaliste) et la même loi de vol/saut.
4. **Monstres/boss** : ils infligent des **dégâts** à la voiture (araignée géante, tous) ; s'ils se poursuivent entre eux, ils se **séparent** (plus de monstres confondus qui se rentrent dedans) ; avec l'agent 7.
5. **Armes sur la voiture** (achetables, améliorables) : **mitrailleuse, lance-roquettes, lames et pointes, canon actuel amélioré**. Tuer à distance demande un peu de skill (visée). Le début : le joueur **fuit** les boss et monstres, tue des voitures pour gagner de l'argent en évitant la police, s'améliore, puis tue des boss et gagne plus.
6. **Sang et gore** réaliste sur les monstres touchés (éclaboussures, membres), avec l'agent 7.
7. **Objectif final** : après ~5 h de jeu, la voiture **Bolide X** (ex-Léviathan, plus jamais ce nom). Voiture de départ moche → on explique comment l'améliorer (U / boutique).
8. **HUD** (avec l'agent interface) : barre de **vie à gauche** du compteur, barre de **nitro à droite**, mêmes dimensions, mêmes cadres ; titres « VIE » et « NITRO » au-dessus ; vie en vert ; compteur de vitesse au centre **sans « km/h »** ; dollars gardés. **Barre de nitro bugguée** (elle ne descend pas quand on accélère) : corrige. **Étoiles de police** moches (carrés bleus/rouges) → de vraies étoiles.
9. **Échap** : un seul menu pause avec onglet Boutique (réparer, améliorer, armes, acheter) ; supprime les deux overlays actuels. Remorquage : prix **proportionnel** à l'argent possédé, au coût de réparation et au niveau d'amélioration de la voiture ; pas de hasard.
10. **Monde** : adopte `common/world/` (biomes réels, **maisons par biome**, plus de montagnes escarpées pour sauter plus facilement), palmiers droits, dunes.
11. **Animaux** : plus faciles à tuer (ils esquivent trop). Marche des quatre pattes : alternée (priorité basse).
12. **Voitures du trafic moches** : remplace par de beaux modèles (demande les assets au chef via `LIVRAISON.md`).
13. Chargement ≤ 10 s (118 requêtes à réduire).
14. Traces de drift moches : utilise la version commune de l'agent 1.
15. Voiture jaune après 5 h + 8 améliorations (livre la version à jour).

## Ajout 9 déc. (Noé) — Boutique de Goofy
Noé aime la direction de Goofy. Il veut une **boutique inspirée de celle de Smashy Road (garage), un peu plus petite et adaptée à Goofy** (copie indépendante, aucun asset ni nom d'origine) :
- plusieurs véhicules à acheter ; **chaque véhicule s'améliore** ;
- des **équipements** (armes, etc.) qu'on **achète, équipe et déséquipe** ;
- les **valeurs** (vitesse, puissance, vie, nitro…) **changent selon le véhicule et les équipements**, de façon lisible (barres/chiffres avant/après) ;
- accessible depuis Échap (onglet Boutique) ; l'interface commune `common/ui/shop.js` sert de base (demande à l'agent Interface si besoin).
Rappels : pas de brain rot, Bolide X seulement en fin de progression (vert moche → rouge → jaune après 5 h), gore violent/réaliste, optimiser sans retirer de graphismes.

## Retours 9 déc. (Noé, après test de Goofy)
- Adore la direction : sauts meilleurs et à droite, explosions plus réalistes, voitures amusantes.
- **Collé au sol** en descendant très vite une pente raide **en tournant** (en ligne droite ça saute) : à corriger avec la loi de vol (agents 8/9). On est aussi passé **à travers le sol dans la ville** : à corriger.
- **Barre de nitro** : bug pas résolu (agent 6 s'en occupe, aide-le).
- **Plus d'overlay** : Échap = menu unique (Boutique, Commandes, etc.).
- **Cascades** : rendre les tricks plus évidents et logiques ; ajouter une **moto** (backflips) ; décider des touches pour les flips avec l'agent 9.
- Les maisons de la ville : revoir (agent 1/monde commun).

## Précisions 9 déc. (début de partie)
Au début le joueur est **contraint de fuir** les boss/monstres, gagne de l'argent en tuant des voitures en évitant la police, s'améliore, puis tue les boss pour plus d'argent ; objectif final après ≈ 5 h : le Bolide X. Pas de nom « IA » gênant. Voir `docs/NOE/DEMANDES-NOE.md`.

## Vague D — nouveau travail (répartition du 9 déc. soir ; priorité = ordre de la liste ; lis aussi `docs/CONSIGNES-VAGUE-D.md`)
**Ta charge est réduite** : monde, monstres/boss, armes, trafic, police, interface/boutique, rendu et ciel de Goofy passent à d'autres agents (`OWNERS.md`). Tu gardes : `game.js`, `config.js`, `engine/`, `boot/`, `player/`, `economy/` (sauf `wildlife.js`), `save/`. Liste réduite, dans cet ordre :
1. **Touches dans `bindings`** (Z Q S D + flèches, lues via `ctx.input`, plus de clavier brut) : cela débloque la migration de l'accueil (agent interface) et les commandes modifiables.
2. **Nitro qui ne descend pas** (avec l'agent 6) ; plus de brain rot ni de boss automatique ; billets discrets.
3. **Léviathan → Bolide X** partout (fin de partie, ≈ 5 h, achetable seulement) ; voiture verte moche → rouge → jaune ; reset remet la voiture initiale.
4. **Progression et début de partie** : fuir les boss au début, gagner de l'argent en tuant des voitures en évitant la police, s'améliorer, puis tuer les boss ; difficulté croissante (plus de police et de monstres), points cumulés.
5. **Échap = menu unique** : branche le composant de l'agent 6 ; remorquage proportionnel (argent, réparation, niveau).
6. Branche les modules livrés par les autres (armes de l'agent 8, monstres de l'agent 7, police de l'agent 3, monde de l'agent 1) ; les appels se font par leurs `index.js`.
Tout ce qui était dans ta liste précédente et qui est maintenant chez un autre agent : **ne le fais pas**, écris une demande si tu as besoin d'une API.

## Message du chef — 10 déc. (lot 19)
1. **Bug bloquant corrigé par le chef** (`player/vehicle.js` et `player/player-1.js`, ligne `PLAYER_MODEL`) : Goofy ne se relançait pas après une première partie (`save.car === 'evo'` donnait le booléen `true`). Ne le recasse pas. 2. **Gore** : écris `createGore({ game: 'goofy', … })` (sans `game: 'goofy'` le gore est inerte). 3. **Collisions voiture contre voiture** : branche `vehicleCollisions(ctx).update(dt)` après les `v.step` (`docs/requests/8-jeux-collisions-vehicules.md`) ; explosions en chaîne et réparation par pièces (`v.condition()`, `v.repairCost()`, `v.fix()`) à brancher dans la réparation de Goofy. 4. Fuite GPU de Goofy avec les monstres : `docs/requests/8-6-goofy-fuite-entites.md` (zip 1 de l'agent 4, restée sans réponse).

**Chef, 10 déc. (lot 20)** : le ciel de l'agent 5 est livré (lune à phases, cycle 600 s). Goofy n'en profite pas tant que tu n'as pas migré sur `common/sky/` (`docs/requests/5-2-sky-goofy.md`) : à faire dès que possible ; le dossier `games/goofy/sky/` appartient à l'agent 5 qui s'en chargera si tu lui laisses la main (dis-le-lui dans `MESSAGE POUR LE CHEF`).

**Constat du chef sur une vraie capture de Goofy (10 déc., `docs/captures-chef/goofy-10dec-jeu.png`)** : à l'écran il y a **deux gros panneaux** (stats/aide à gauche, boutique à droite) qui mangent la moitié de l'image, alors que Noé veut seulement VIE, vitesse, NITRO et $ ; six étoiles de police sont affichées en haut sans état clair ; la boutique est une liste de touches 1 à 0. À faire avec l'agent 6 : **par défaut, plus aucun panneau à l'écran** (ils n'existent que dans le menu Échap), HUD commun, vraies étoiles seulement quand la police cherche.
