# Livraison — Agent 1 (Monde commun + Libre), étape 3 : base Goofy, chargement par morceaux, train

## Fait
- **Carte de Goofy dans `common/world/`** : relief, 10 biomes (taïga, neige, forêt, bouleaux, plaine, désert, savane, jungle, mesas, marais), couleurs du sol, arbres, rochers, fleurs et herbes de Goofy, avec les mêmes règles de placement. Mes routes, villages et bâtiments (modèles Kenney) sont posés par-dessus. Libre et Goofy peuvent donc avoir exactement la même carte (graine 0 = la carte de Goofy ; seul le tracé du quadrillage de routes ne dépend pas de la graine). Je n'ai pas touché `games/goofy/`.
- **Chargement** : un cercle détaillé autour du départ + une vue lointaine grossière (sans objets) jusqu'au brouillard, le tout par morceaux de 128 m, avec un budget de 8 s. Mesuré sans carte graphique : 0,2 à 0,6 s de calcul pour les trois niveaux (la machine d'un joueur sera plus rapide qu'un navigateur logiciel pour l'affichage).
- **Niveaux** `max` (relief 32×32), `standard` (16×16), `light` (12×12) : choisis automatiquement selon la machine, ou forcés avec `?q=max|standard|light` ; vus à l'écran tous les trois.
- **Montagnes lisses** (roche et neige qui se mélangent doucement, plus de triangles de couleur), **transitions de biomes plus douces**, **routes qui ne volent plus** (profil en travers plat sur l'axe de la route, segments de 4 m, pas de route là où la montagne la mange).
- **Argent** : 1 $ tous les 30 m roulés + 0,6 $ par mètre de saut (au-delà de 0,7 s en l'air). Sauvegardé. À remplacer par `common/stunts` quand il existera (`docs/requests/5-9-argent-et-sauts.md`).
- **Voiture plus vive** (réglage propre à Libre) ; demande à l'Agent 8 pour un vrai préréglage : `docs/requests/5-chef-vitesse-voiture.md`.
- **Départ** : choisi sur une route droite et longue, jamais dans l'eau.
- **Train** (`games/libre/trains/`) : rails à 18 m de la grande route la plus proche, un train de 4 éléments qui passe, va et vient. On ne peut pas monter dedans. Aperçu à l'écran validé (wagon vu sur la voie).

## À savoir / pas fait
- Les villes de Libre restent plus simples que celles de Goofy (le port des villes de Goofy n'est pas fait).
- Clôtures de Goofy : pas portées. Arbres : plus de collision pour les arbres très petits seulement.
- Sauts et tricks : en attente de `common/stunts`. Animaux par biome : Agent 7.
- Le train n'a pas de collision (la voiture le traverse) et ne passe pas là où la voie n'a pas de terrain praticable.
- Les couleurs de Goofy sont converties en linéaire (gamma 2,2) ; si le sol paraît un peu sombre sur ta machine, c'est le seul réglage à toucher (`terrain.js`, `vegetation/goofy.js`).
