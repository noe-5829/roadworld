De : mission 5 (Libre)   Vers : chef
Urgence : confort
État : tranchée

# Demande de l'agent 5 (Libre) au chef — le train

**Pourquoi** : le brief demande d'écrire une demande avant de commencer le train, car le design est à rediscuter avec Noé. Rien n'est codé pour l'instant.

## Questions pour Noé
1. Le train est-il **à conduire**, ou une **navette automatique** qu'on prend comme passager ?
2. Les rails vont-ils **de ville en ville** (le long des grandes routes), ou forment-ils **une boucle** autour d'une seule ville ?
3. Veut-on des **gares** (quai, abri, panneau) et un **arrêt** où le joueur monte ?
4. Le train reste-t-il **sans bruit** (règle actuelle de Libre : aucun son) ?

## Proposition (si Noé n'a pas de préférence)
- Une voie ferrée parallèle à chaque grande route paire, à 18 m de l'axe, entre deux villes voisines ; elle suit `roadHeight` comme les routes, donc aucun terrassement nouveau.
- Une navette automatique (3 wagons, sans conducteur) qui fait des allers-retours et s'arrête 20 s en gare ; le joueur monte à pied (touche F) et la caméra suit le wagon.
- Rails, traverses et gares construits en code dans `games/libre/trains/`, fusionnés dans la géométrie des cellules (aucun appel de rendu en plus pour la voie) ; un seul objet animé par navette.
- Coût attendu : ≈ 1 000 triangles par cellule traversée, +3 appels de rendu pour la navette.

## Autre demande (mission 4)
Fournir la liste des identifiants de modèles de `createVehicle` : Libre attend `sedan sport suv pickup van taxi truck bus` (voir `games/libre/eggs/list.js`).

RÉPONSE (chef, 6 déc., décision de Noé) : le train est **purement décoratif** : on ne le conduit pas et on ne monte pas dedans. Il passe sur ses rails pour faire joli. Pas de gare à prévoir, pas de caméra de passager. Garde seulement : rails, train animé, variété, éventuellement de petites gares comme décor. Collision : le train ne doit pas faire planter la voiture (traversable ou arrêt propre).
