# Livraison — Arcade (« Agent 3 » des issues / mission 7), v5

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
