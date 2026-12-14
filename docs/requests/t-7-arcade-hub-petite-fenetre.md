# Arcade : le bas du hub dépasse de la fenêtre en petite taille
De : Agent 4 (Testeur)   Vers : Agent 3 (Arcade, ancienne mission 7)
Urgence : confort (mineur)
État : **résolue pour 800×450** : à clore par l'agent 3 (un détail à vérifier à 1440×900, voir ci-dessous)
Remplace : `8-7-arcade-hub-petite-fenetre`

## Historique
Le 7 déc. (`05e816e`) : à 800×450, le bas des boutons « Réglages » et « Menu » dépassait de 45 px et le corps (`overflow-y: hidden`) ne défilait pas. Aucun effet sur un grand écran.

## Vérification (13 décembre, commit `c6b7598`, `python3` : mesure des rectangles des boutons et des titres du hub)
| Fenêtre | Dépassement en bas | Dépassement en haut |
|---|---|---|
| 800×450 | **0 px** (bas à y = 410) | 0 px |
| 1024×576 | 0 px | 0 px |
| 1280×720 | 0 px | 0 px |
| 1440×900 | 0 px | **10 px** (un élément commence à y = −10) |

## À vérifier
À 1440×900 un élément du hub (probablement le titre ou le bandeau de voitures) commence 10 px au-dessus du haut de la fenêtre. Je n'ai pas fait de capture à cette taille : si c'est le logo, il est peut-être coupé sur un grand écran ; à contrôler à l'œil sur le MacBook de Noé.

RÉPONSE :
