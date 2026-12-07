# Livraison — mission 7, Arcade (v3)

Base : `main` à jour de https://github.com/noe-5829/roadworld, ma v2 par-dessus. Écrit uniquement dans `games/arcade/`.
Aucun son, aucun CDN, hors connexion, aucune triche intégrée, rien de repris du jeu d'origine (code, modèles, noms et personnages sont originaux ou du dépôt).

## Les 9 points de Noé
1. **À pied, le personnage va où il regarde** : à pied comme au volant, Q/D font tourner, Z avance dans le sens du regard, S recule plus lentement (`onfoot/player.js`).
2. **Carte** : touche M ou action « Carte ». Grande (≈ 60 % de l'écran), **toujours la même** (nord en haut, ± 4,6 km, mêmes couleurs), **cliquable** : un clic pose une destination (colonne bleue dans le monde, étiquette « DESTINATION n m » collée au bord de l'écran, drapeau sur la mini-carte, effacée à l'arrivée). Un **« ? »** marque chaque easter egg à trouver (✓ une fois trouvé). Boutons Missions / Effacer / Fermer. (`screens/map.js`, `screens/dest.js`)
3. **Biomes en douceur** : couleur du sol mélangée avec les cellules voisines (carrés de 8 m), plage de sable près de la mer, et lisière de décor du biome voisin (pins vers la neige, cactus vers le désert…).
4. **Garage** : argent affiché en permanence (garage et fiches personnages), vignettes cadrées 2:1 (véhicules non possédés assombris, possédés en couleur), carrousel qui ne se chevauche plus, canvas neuf à chaque ouverture (c'était la cause de l'écran blanc après le titre).
5. **Mode spectateur** : bouton « Spectateur : oui/non » sur l'écran-titre — ta voiture normale, **sans aucun dégât** (test à 5 étoiles : PV intacts).
6. **Argent** : les tremplins rapportent un peu (de 10 à 160 $ selon distance et hauteur) ; les primes dépendent de la victime et sont réduites avec un véhicule lourd (bus, camion, char) et quand on enchaîne ; missions à moitié prix. Le bus n'est plus une machine à gagner.
7. **« Tirer »** : F ou Entrée ; **seuls le Char (obus) et le Camion Lance-Flammes (jet de feu maintenu) sont armés**. Sur un autre véhicule ou à pied, un message l'explique (et le bouton rouge n'affiche « tirer » que sur un véhicule armé) ; rappel dans l'aide du début de partie. **Camion rouge** (= Camion Lance-Flammes) : il crache maintenant du feu qui blesse véhicules, piétons et fait exploser bidons et pompes. **Camion à benne orange** (= Camion) : les camions et bus avaient seulement 2 cercles de collision (ils se traversaient au milieu) : jusqu'à 5 cercles le long de la carrosserie. Les 27 véhicules du module ont été simulés 6 s chacun (aucun NaN, aucune anomalie).
8. **Sauvegarde immédiate** : à chaque gain d'argent et à chaque avancée de mission (le noyau groupe les écritures sur 2 s) ; testé en pleine partie puis rechargement de la page : l'argent est conservé.
9. **Graphismes** : feux tricolores et panneaux aux carrefours, fleurs, herbes, souches et champignons dans les prés et jardins, lumière de milieu d'après-midi, léger vignettage, dégradés de sol. Solidité des véhicules ×2,4 (joueur), ×1,6 (trafic), ×1,7 (police) : « une voiture est plus solide que ça ».

## Demandes de relecture `docs/requests/9-7-*`
- Action `hand` → `handbrake` (+ `jump` sur Espace à pied, `map`, `camera`) : fait. Bouton Menu → `ctx.quitToMenu()` : fait. Sous-titre du logo lisible : fait. Doublons de modèles avec les communs : supprimés (v2).
- **Second rendu GPU** : conservé mais **créé seulement pendant** garage / fiches / titre puis libéré (`ensure/release`), vignettes figées en canvas 2D, plus de `requestAnimationFrame`. Une vraie suppression demande une API commune d'aperçu (« rendre un modèle dans un canvas avec le moteur du noyau ») : demande à l'agent 6.
- **Origine flottante** : non appliquée. Le monde est en coordonnées absolues (précision ≈ 1 mm jusqu'à 10 km, les easter eggs sont à ≤ 4,6 km). **Dérogation à confirmer par le chef**, sinon il faut borner le monde.
- **Libellés de touches propres au jeu** : le noyau n'en accepte pas ; la touche « réparer » (`repair`, R / 2) s'affiche donc sous son nom brut dans l'écran Commandes. Demande à l'agent 1 : pouvoir passer un libellé.

## Vérifié (Chromium sans carte graphique, rendu logiciel, captures d'écran)
Titre (spectateur), garage avec 5 véhicules possédés et 123 456 $, partie, carte (ouverte, clic = destination, fermée), étiquette de destination, marche à pied avec Q/D + Z, message « tirer », Camion Lance-Flammes (feu), 6 transitions de biomes et une côte, simulation de tous les véhicules, sauvegarde en cours de partie + rechargement, spectateur sous poursuite à 5 étoiles, robot au clavier : **aucune erreur console**. 74-145 appels de rendu (plafond 350). `node tools/check-imports.mjs` : aucune erreur dans `games/arcade/` (les 2 erreurs restantes sont dans `games/goofy/`).

## Pas fait / limites
- Pas testé sur une vraie carte graphique, ni au tactile/à la manette (pas de stick virtuel).
- La mini-carte du HUD n'est pas cliquable (c'est la grande carte qui l'est) : la taille de la mini-carte est fixée par `ui.hud`.
- Kit de maisons de banlieue uniquement : pas de gratte-ciel ; le sol, les rampes, la station-service, le port et les plateformes d'easter eggs restent en aplats de couleur.
- Restent à faire pour coller encore plus à l'original : missions à lieux en monde (« sauver quelqu'un »), agents qui remontent dans les véhicules, ponts au-dessus des routes, stick tactile.
