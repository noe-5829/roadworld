# Livraison Libre — lot 57 (bloc A : routes + train)

## MESSAGE POUR LE CHEF
**Fait**
- Routes (`common/world/cell.js`, fonction `fillets`) : carrefours arrondis (raccords de 9 m entre autoroutes, 5,5 m autoroute/chemin), vus en capture en (1400,50). Valable pour Libre et Chaos Road (code commun).
- Train (`games/libre/trains/index.js`, lot 36 enfin repris) : il entre/sort sous terre aux deux bouts (plus de disparition brutale), rails et trains posés sur le relief dessiné, choix du tronçon avec hystérésis (plus de saut), plus de traversée de route.
- Contrôles : check-imports OK, check-licenses OK, smoke libre 0 erreur (tris p95 212 k), smoke arcade lancé.
**Pas fait**
- Blocs A (largeur, marquages aux carrefours, ponts/tunnels, écart route proche/lointaine), B (assets), C (≤150 k tris), D : à enchaîner dans les lots suivants.
- Aucune mesure sur vrai M1 (rendu logiciel).
**Bloquant** : rien.
