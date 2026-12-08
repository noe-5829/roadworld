# Livraison — Arcade (mission 7 / « Agent 3 » des issues), issue #30

Base : `main` à jour de https://github.com/noe-5829/roadworld. Écrit uniquement dans `games/arcade/`. Aucun son, aucun CDN, hors connexion, aucune triche intégrée, rien repris de Smashy Road (code, modèles, noms et personnages originaux ou du dépôt).

## Les 3 tâches de l'issue
1. **Copie fidèle de Smashy Road: Wanted 2** (poursuivre) : étoiles de recherche 0-6 (HUD à 6 lampes), police qui monte (patrouilles, intercepteurs, fourgons + agents à pied, barrages et herses, hélicoptères qui mitraillent, blindés, camions de l'armée, chars qui tirent), destruction (décor brisable, explosions en chaîne, dégâts nets et flammes du module véhicules), 22 véhicules au garage (3 secrets), 12 personnages, 93 missions. **Nouveau** : défi **Cible** (détruire une voiture rouge marquée qui fuit, mission « Chasseur de primes ») ; **rampes posées sur les routes** (avant, elles étaient dans des cours de maisons où l'on ne pouvait pas aller).
2. **`common/stunts`** : branché (préréglage `arcade`). Un tracker + l'aide en l'air + l'affichage par véhicule piloté, recréés quand on monte dans un autre véhicule ; l'argent des sauts, tricks et de la route passe par `tracker.on('money')`. Vérifié : un saut de rampe est compté et payé (+34 $ pour ≈ 10 m). Mon ancien calcul de gain de saut est supprimé.
3. **Accent jaune** : accueil bâti sur `createTitleScreen` (thème `arcade`). Le hub tient maintenant dans **800 × 450** (demande `docs/requests/8-7-arcade-hub-petite-fenetre.md`) : menu en grille de 2 colonnes, véhicules et phrase masqués si la fenêtre est basse ; vérifié par captures à 800×450, 1280×720 et 1440×900.

## Déjà livré avant (rappel)
Carte cliquable avec « ? » d'easter eggs, biomes en douceur, garage (argent affiché, vignettes cadrées), spectateur, argent moins facile, sauvegarde à chaque gain, touches Z Q S D + flèches (à pied comme en voiture), tir expliqué (Char = obus, Camion Lance-Flammes = feu), défi Sauvetage.

## Vérifié
La page se charge sans erreur ; partie lancée, conduite, tracker de cascades actif, saut de rampe payé, défi Cible de bout en bout (création, destruction, mission), hub à trois tailles de fenêtre. `node tools/check-imports.mjs` : aucune erreur dans `games/arcade/`.

## Pas fait / limites
- Pas testé sur une vraie carte graphique, ni au tactile / à la manette.
- Le kit de maisons ne contient pas de gratte-ciel ; sol, rampes, port et plateformes d'easter eggs restent en aplats de couleur.
- La touche « réparer » s'affiche sous son nom brut dans l'écran Commandes (le noyau n'accepte pas de libellé propre au jeu) ; origine flottante non appliquée (dérogation à confirmer par le chef) ; le second rendu des vignettes du garage n'existe que pendant garage / fiches / titre (une API commune d'aperçu permettrait de le supprimer).
- Pour aller plus loin vers l'original : agents qui remontent dans les véhicules, ponts au-dessus des routes, stick tactile.
