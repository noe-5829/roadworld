# Livraison agent 3 (Arcade) — police (tâche 2)

## MESSAGE POUR LE CHEF
**Fait** : escalade petite patrouille blanche et bleue → SWAT (3 étoiles) → BRI (intercepteurs + blindés, 4) → armée (5-6) → **extraterrestres** (soucoupes en blocs après une minute à 6 étoiles ; les explosions les abattent). Plus facile à semer : seules 2-3 voitures foncent, les autres suivent à distance ; personne n'écrase le joueur coincé contre un mur ; loin de la police (> 60 m) la recherche retombe vite ; seuils plus hauts, plancher d'office 1 étoile à 60 s et 2 à 200 s au maximum. Fichiers : `police/index.js`, `police/aliens.js` (nouveau), `police/proj.js`, `wanted/index.js`, `hub.js`, `index.html`. Zip cumulatif avec la tâche 1.
**Vérifié** en jeu : effectifs à 1, 3, 4, 6 étoiles ; recherche 60 → 0 loin de la police ; 2 soucoupes, abattues après 3 explosions ; 0 erreur.
**À savoir** : `police/arrest.js` (agent 12) non touché ; à l'arrêt et encerclé, on est toujours arrêté. Pas de capture regardée (outil d'images en panne). Question ouverte pour Noé : « camion haut qui n'explose pas » (tâche 3) — je traite le camion-citerne.

---
# Livraison agent 3 (Arcade) — camions-rampes (tâche 1)

## MESSAGE POUR LE CHEF
**Fait** : des camions-bennes en blocs roulent sur les routes, benne relevée vers l'avant : on monte par l'arrière et on saute par-dessus la cabine (saut compté et payé par `common/stunts`). Ils remplacent les tremplins fixes des routes et des blocs (les rampes des cachettes d'easter eggs restent, sinon les cubes dorés sont inaccessibles). Anti-traversée : flancs et cabine pleins pour les véhicules et les personnages à pied, et le camion repousse ce qu'il percute. Fichiers : `traffic/ramp-trucks.js` (nouveau), `world/iface.js`, `world/index.js`, `world/gen.js`, `world/city.js`, `world/rural.js`, `world/port.js`, `people/ped.js`, `game.js`, `index.html` (préchargement).
**Vérifié** en jeu (Chromium logiciel) : montée par l'arrière (hauteur 2,5 m, 1 saut), choc de côté et de face sans traversée, 0 erreur ; `check-imports` et `smoke pages --only arcade` OK.
**Pas fait / à savoir** : capture d'écran non regardée (l'outil d'images ne répondait plus) — à contrôler à l'œil. Tâches suivantes : police, camion-citerne, biomes / roues, option de tri par rareté.

---
# Livraison — Agent 3 (Arcade + police de Goofy), v7 — 11 déc.

## MESSAGE POUR LE CHEF
**Fait**
- **Police de Goofy** (`games/goofy/police/police.js`, seul fichier touché dans Goofy) : **5 étoiles** (`STAR_MAX = 5`, seuils 18 / 50 / 100 / 170 / 260), renforts à chaque niveau, nouveau véhicule lourd **« Blindé »** au 5e niveau (4 hommes d'équipage, fusils, 520 PV, plaques de blindage et pare-buffle ; jusqu'à 9 voitures à la fois), éperonnages de police plus violents (seuil 4, ×0,62, plafonné à 36). Les agents sortent, tirent et remontent, les policiers se tuent, comme avant. Vérifié : page Goofy sans erreur (smoke), 5 étoiles forcées → un Blindé et un intercepteur en poursuite, Blindé et agents vus en capture.
- **Arcade, chocs voiture contre voiture** : mon code (`cars/collide.js`) est supprimé, le jeu utilise `vehicleCollisions` de `common/vehicles` (plus de dégâts doublés) ; il reste seulement `cars/hit-peds.js` (voitures contre piétons).
- **Arcade, chargement réseau lent** (`docs/requests/8-7-arcade-chargement-reseau-lent.md`) : tous les modules sont préchargés en parallèle (`games/arcade/make-preload.py` régénère la liste dans `index.html`). Mesure officielle `smoke.py network --only arcade` : **réseau lent 9,4 s sans gzip, 5,4 s avec gzip** (cible ≤ 10 s), réseau correct 2,5 s ; 1,4 Mo (dont 589 Ko de three.min.js, hors de mon dossier), 139 requêtes, 0 erreur. Aucun contenu retiré.
- **Arcade, lot du 9 déc.** (déjà dans la v6 : audit du sol, tremplins à sens unique, début protégé, boosts largués avec raretés, score, arrestation, maisons cubiques) conservé.
- Contrôles passés : `check-imports` OK, `check-licenses` OK (694 fichiers), `smoke pages --only arcade` et `--only goofy` : 0 erreur ; capture d'écran d'Arcade et de Goofy regardées.

**Pas fait**
- Les **vraies étoiles** de l'agent 6 (5 branches, jaune pleine / contour) ne sont pas encore dans `common/ui` : Arcade et Goofy envoient `hud.set('wanted', n)` ; Goofy affiche aujourd'hui 6 emplacements pour 5 étoiles (réglage du HUD commun, pas de mon dossier).
- Arcade reste en 9,4 s en réseau lent sans gzip : la marge est faible, le gros poste est `three.min.js` (589 Ko) et le total commun ; un serveur avec gzip donne 5,4 s.
- Terrain d'Arcade plat, pas de test sur vraie carte graphique ni au tactile.

**Bloquant** : rien. (À noter : `precache.json` / `sw.js` doivent contenir les nouveaux fichiers d'Arcade et ne plus citer `games/arcade/cars/collide.js`.)

---
# Livraison — Arcade (« Agent 3 » des issues / mission 7), v6 (consignes du 9 déc. + vague D)

## Cette livraison (v6)
1. **Le sol d'abord** : un audit automatique de 6 400 cellules a trouvé des immeubles et du décor posés sur les autoroutes (blocs calculés pour des rues de 12 m, autoroutes de 18 m) → corrigé ; plus aucun objet sur une route à l'audit (0 / 6 400).
2. **Tremplins à sens unique** (camions tremplins : flancs pleins avec roues, mur au bout haut) pour le joueur et les PNJ ; testé dans les deux sens.
3. **Début de partie protégé** jusqu'à l'arrivée de la police ; on peut foncer dans les gens ; recherche d'office après 50 s seulement.
4. **Réparation gratuite supprimée** ; **bus** testé.
5. **Boosts largués par hélicoptère**, raretés commune / rare / épique / légendaire, légende des deux emplacements sous la mini-carte.
6. **Score** : temps + explosions. 7. **Police qui arrête** (encerclement → policier monte dans le véhicule → « Arrêté ! »). 8. **Maisons cubiques**, carte ouvrable avec points, HUD : nitro transmis, bouton « sortie » retiré.
**À brancher quand l'agent 6 les livre** : `createStars` (je garde `hud.set('wanted')` en attendant) ; HUD identique aux autres jeux.

---
# Livraison précédente (v5)

## MESSAGE POUR LE CHEF
- **Arcade n'utilise plus aucun fichier de `assets/models/`** : Noé n'aime pas Kenney et Arcade doit rester voxel et indépendant (`docs/TRAVAIL/agent-3-arcade.md`). Tout le monde (routes, immeubles, maisons, arbres, véhicules du module `vehicles` en style voxel) est construit en code en blocs de couleur. **Rien à trier pour Arcade dans `assets-a-trier/`, aucune licence à ajouter.**
- **Chargement** : aucun modèle ni texture à télécharger, donc pas de « zone de départ d'abord » à gérer : l'accueil est interactif en **≈ 3 s** et la partie démarre **≈ 3 s** après « Jouer » (mesuré ici en rendu logiciel, sans carte graphique, ça ne dépend pas du réseau). Le monde se génère en continu autour du joueur.
- À brancher de ton côté : `precache.json` / `sw.js` doivent contenir `games/arcade/` (fichiers JS et CSS seulement) ; dérogation « origine flottante » toujours à confirmer (monde en coordonnées absolues, easter eggs à ≤ 4,6 km) ; libellé de la touche « réparer » (`repair`) : le noyau n'accepte pas de libellé propre au jeu.
- Boutons de l'accueil : écran commun `createTitleScreen`, accent jaune du thème `arcade` ; ni violet (Goofy) ni vert (Libre).
- Zip : uniquement `games/arcade/` (dont ce fichier).

## Ce qui est fait (`docs/TRAVAIL/agent-3-arcade.md`)
1. **Zéro bug / missions testées une par une** : les 31 types de missions ont été essayés (événements simulés + chronos) : **2 bugs trouvés et corrigés** — la mission « Chasseur d'hélicos » ne comptait rien (identifiant de modèle changé : `heli_police`) ; le défi **Livraison plantait** quand aucune voiture civile n'était proche. Testés de bout en bout : défi balise (gain, mission), défi livraison (vol de la voiture marquée, livraison, gain), défi **Sauvetage** (prise en charge, hôpital, gain), défi **Cible** (destruction, mission), saut de rampe payé par `common/stunts`. Hasard de 110 touches avec ouverture/fermeture de la carte et clics : aucune erreur console.
2. **Accueil 800 × 450** : tient en entier (Jouer, Garage, Personnage, Missions, Secrets, Réglages, Menu, Spectateur), vérifié par capture à 800×450, 1280×720 et 1440×900.
3. **Fidélité à Smashy Road: Wanted 2** (sans rien reprendre) : la police est **là d'office** (plancher de recherche : 1 étoile après 5 s, jusqu'à 3 étoiles avec le temps) et plus nombreuse (4 patrouilles dès la 1re étoile, intercepteurs, fourgons d'intervention + agents, barrages avec herses, hélicoptères, blindés, camions et chars de l'armée au maximum) ; elle apparaît plus près et plus vite ; vitesse des voitures ramenée à ≈ 110-120 km/h (adaptée à la vue du dessus) ; argent moins facile (primes selon la victime, tremplins et tricks via `stunts`, missions à 40 %) ; notifications de missions en file (plus d'avalanche) ; couleurs plus vives ; monde de blocs de couleur aux aplats nets.
4. **Couleurs des boutons** : voir plus haut.
5. **Chargement ≤ 10 s** : voir plus haut.

## Déjà livré avant (rappel)
Carte cliquable (« ? » d'easter eggs), biomes en douceur, garage (argent, vignettes), spectateur, sauvegarde à chaque gain, Z Q S D + flèches (à pied comme en voiture), tir expliqué (Char, Lance-Flammes), cascades `common/stunts`, rampes sur les routes, défis Sauvetage et Cible.

## Pas fait / limites
- Pas testé sur une vraie carte graphique ni au tactile / à la manette.
- Terrain plat (pas de collines) ; ponts seulement au-dessus de la mer ; agents de police qui ne remontent pas dans les véhicules ; pas de stick tactile.
