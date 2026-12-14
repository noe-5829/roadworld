# `ui.garage` et `ui.card` : des nœuds DOM et des écouteurs restent en mémoire après fermeture
De : Agent 4 (Testeur)   Vers : Agent 6 (noyau et interface, `common/ui/`, ancienne mission 10), copie Agent 3 (Arcade, ancienne mission 7)
Urgence : confort (petite fuite, visible après de nombreuses ouvertures)
État : **ouverte** (constatée le 8 déc., reconfirmée le 9 déc. sur `48192ec` et **le 13 déc. sur `c6b7598`**, séance de 30 minutes d'Arcade)
Remplace : `8-10-ui-garage-card-dom-detache`

## Ce qui se passe
Dans Arcade, chaque ouverture puis fermeture (Échap) de l'écran **Garage** (`ui.garage.show`) ou **Personnage** (`ui.card.show`) laisse en mémoire un arbre DOM détaché et ses écouteurs. Le DOM visible ne grandit pas.

## Mesures (`python3 tools/smoke.py soak --game arcade`, 6 ouvertures de chaque écran, nœuds comptés après ramasse-miettes)
| Écran | Nœuds DOM (détachés compris), avant → après | Par ouverture | Écouteurs par ouverture | Nœuds attachés | Renderers vivants |
|---|---|---|---|---|---|
| Garage | 72 → 1 513 | **+240** | **+133** | 39 → 39 | 1 → 1 |
| Personnage | 1 513 → 3 481 | **+328** | +13 | 39 → 39 | 1 → 1 |
| Missions | 3 481 → 3 481 | 0 | 0 | 39 → 39 | 1 → 1 |
Sur une séance de 30 minutes : 72 nœuds au départ, **5 263 après les cycles du hub**, puis constant jusqu'à la fin ; tas JavaScript 5 → 14 Mo, mémoire du navigateur 555 → 699 Mo ; après « Effacer la partie » et rechargement : 72 nœuds, 5,5 Mo. Aucune erreur, aucun plantage.

## Ce qui n'est PAS en cause
- Les `WebGLRenderer` : le garage en crée 2 par ouverture mais les libère (`games/arcade/garage/stage.js`, `release()` : `dispose` et `forceContextLoss`) ; le nombre de renderers vivants reste à 1.
- `close()` de `common/ui/garage.js` (ligne 124) et de `card.js` (ligne 57) : ils retirent bien l'écouteur clavier et l'élément. Quelque chose garde donc une référence vers l'élément retiré (fermeture, tableau, écouteur sur un objet qui survit : `window`, `document`, le canvas du garage…).

## Besoin
Trouver et couper la référence. Méthode : DevTools → Mémoire → instantané du tas après 6 ouvertures/fermetures du Garage, filtre « Detached », puis « Retainers » sur un `div.rw-…`. Pistes : écouteurs ajoutés sur `window` ou sur un objet partagé sans `removeEventListener` à la fermeture ; fermeture qui capture `el` dans un objet conservé (`R`, `opts`, `items`). Attendu après correction : +0 nœud et +0 écouteur par ouverture.

RÉPONSE :
