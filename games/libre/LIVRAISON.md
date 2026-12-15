# Livraison Libre — lot 58 (bloc C, mesure du poids)

## MESSAGE POUR LE CHEF
**Fait**
- Mesure des triangles par objet en jeu : les véhicules pèsent lourd (joueur 18 k, camionnette 9,8 k), une cellule de village ≈ 20 k. Baisser la végétation de 21 % ne gagne que 4 % : ce n'est pas le levier. Demande à l'agent 8 : `docs/requests/8-9-libre-poids-vehicules.md` (versions légères).
- Maisons plus légères (`common/world/cities/index.js`, `houses.js`) : les villages et maisons de bord de route utilisent surtout House_3/House_4 (3–4,7 k triangles) au lieu de House_2 (7 k) et des écuries/scierie.
- Lot 57 (carrefours arrondis, train) inclus dans main séparément.
**Pas fait**
- ≤ 150 k triangles non atteint (smoke : ~212 k, rendu logiciel, pas de M1). Blocs A (reste), B, D à venir.
**Bloquant** : les véhicules sont à l'agent 8.
