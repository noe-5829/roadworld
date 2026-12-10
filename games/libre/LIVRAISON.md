# Livraison — Agent 1 : carrefours (étape 14)

## MESSAGE POUR LE CHEF
- Fait : les carrefours ne sont plus « inachevés ». Trois causes corrigées, vérifiées en vue du dessus (autoroute×autoroute, autoroute×chemin, qualité light et max) :
  1. `common/world/terrain.js` : le sol s'aplatissait selon la route LA PLUS PROCHE seulement, donc au croisement le sol d'un chemin recouvrait la chaussée de l'autoroute par endroits (routes « mordues », chemin coupé 10 m avant). Chaque route devient maintenant un plateau de niveau autour du croisement (18 m plats, raccord progressif jusqu'à 40 m).
  2. `common/world/cell.js` : les routes sont posées sur le relief DESSINÉ (même grille que le sol, +0,15 m), plus sur la formule : plus jamais enterrées (écart de 0,2 à 1 m selon la qualité). Chaque tronçon n'est dessiné que par la cellule qui contient son axe (plus de doublons aux bords de cellule).
  3. `common/world/cell.js` : bordures, lignes blanches et ligne jaune de l'autoroute s'arrêtent à l'entrée d'un croisement (elles traversaient l'autre route) ; un chemin qui rejoint une autoroute passe 6 cm dessous (plus de scintillement).
- `games/libre/drive/car.js` : les traces de pneus suivent le sol dessiné (`terrainAt`) pour rester posées sur la nouvelle route.
- Touche le monde commun (donc Goofy aussi) : seulement le relief et le dessin des routes. Rien d'autre dans `games/goofy/`. Ça vaut un coup d'œil de l'agent Goofy sur ses villes (les carrefours de ville aplatissent déjà le sol : aucun changement attendu).
- Rampes et plaques de vitesse : inchangées (elles restent à la formule ; le collider suit le sol dessiné comme avant).
- Pas mesuré sur un vrai M1 (coût : quelques additions par sommet de route, négligeable).
