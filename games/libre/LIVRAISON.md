# MESSAGE POUR LE CHEF

**Fait (assets, étape 2 : villages)**
- Villages : maisons, auberge, forge, puits, étal, charrette, tonneaux, caisses et foin viennent de `assets/bibliotheque/village-medieval/` (plus de maisons Kenney dans les villages). Arbres de jardin = ceux de la bibliothèque. Couleurs sombres éclaircies une fois au chargement.
- Chargés après le départ (groupe « nature ») : un village déjà construit se refait tout seul. Si un fichier manque : ancien village Kenney.
- Coût : triangles p95 du smoke Libre 146 k → 194 k (rendu logiciel, pas M1). Les modèles du pack font 3 à 8 k triangles chacun ; le clocher (12 k) n'est pas utilisé.
- Capture : Avant-apres-village.png (gauche = avant).
- Code : `common/world/cities/index.js`, `models/{catalog,nature}.js`, `manifest.js`.

**Pas fait**
- Fermes (ferme-batiments : 1,5 à 8 k triangles par bâtiment, lourd), panneaux, véhicules de décor, maisons de bord de route (toujours en code).
- Routes : largeur, raccords de carrefours, courbes, marquages, écart route lointaine/proche. Textures de sol Goofy.
- Fumée de cheminée des maisons médiévales (cheminée de position inconnue, retirée).

**Bloquant** : rien. Aucune mesure sur vrai M1.

Checks : check-imports OK, check-licenses OK, smoke libre 0 erreur.
