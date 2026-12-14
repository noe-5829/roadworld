# MESSAGE POUR LE CHEF

**Fait (routes, priorité 1)**
- Routes continues : plus de trous. Avant, ~62 % des autoroutes n'existaient pas (cachées sur montagnes/lacs) = cause principale des apparitions/disparitions. Maintenant la route monte sur les massifs (`mountainRise`) et traverse les lacs sur une chaussée basse.
- `roadAllowed()` vaut toujours 1 ; ancien sens (terre plate et sèche) renommé `flatLand()` pour villages, villes, rampes, trains, œufs, maisons de bord de route.
- Anticipation du streaming selon la vitesse (`common/world/index.js`) : le monde charge plus loin devant la voiture. Mesure pop-in à 120 m/s : cellules chargées à 1-3 cellules devant (avant : 2 sur 3 seulement).

**Fait (assets, priorité 2, étape 1 : arbres)**
- Les arbres du monde commun (Libre, et Goofy sur monde commun) ne sont plus codés en dur : chêne, bouleau, pin, pin enneigé (pin blanchi en code), jungle, acacia, palmier, cactus, saule, buisson, rocher viennent de `assets/bibliotheque/` (arbres-stylises, nature-simple, nature-ultimate), 3 à 4 variantes par espèce. Feuillages re-saturés (verts pâles des packs → verts profonds du monde).
- Chargés après le départ (groupe « nature »), les cellules déjà construites se refont toutes seules. Si un fichier manque : ancien modèle en code.
- Coût : triangles p95 du smoke Libre 100 k → 145 k (logiciel, pas M1). Captures : Avant-apres-arbres.png (forêt, jungle, taïga ; colonne gauche = avant).
- Code : `common/world/models/{catalog,nature,index}.js`, `manifest.js`, `vegetation/goofy.js`, `index.js`.

**Pas fait**
- Villages (maisons, fermes) de la bibliothèque, panneaux, véhicules de décor : étape suivante.
- Largeur, raccords de carrefours, courbes, marquages, décalage route lointaine/proche : pas encore retouchés.
- Textures sol Goofy : pas commencé.
- Pop-in à 200 m/s non mesuré.

**Bloquant** : rien. Aucune mesure sur vrai M1 (rendu logiciel seulement).

Checks : check-imports OK, check-licenses OK, smoke libre 0 erreur, smoke goofy 0 erreur.
