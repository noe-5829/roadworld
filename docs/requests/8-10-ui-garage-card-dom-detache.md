# `ui.garage` et `ui.card` : des nœuds DOM et des écouteurs restent en mémoire après fermeture
De : mission 8 (Testeur)   Vers : mission 10 (noyau et interface, `common/ui/`), copie mission 7 (Arcade)
Urgence : confort (petite fuite, visible seulement après beaucoup d'ouvertures)
État : ouverte (constatée le 8 décembre sur `e516cac`, reconfirmée le 9 décembre sur `48192ec`)

## Ce qui se passe
Dans Arcade, chaque ouverture puis fermeture (Échap) de l'écran **Garage** (`ui.garage.show`) ou **Personnage** (`ui.card.show`) laisse en mémoire un arbre DOM détaché et ses écouteurs. Le DOM visible, lui, ne grandit pas.

## Mesures (`python3 tools/smoke.py soak --game arcade --minutes 4`, 6 ouvertures de chaque écran, nœuds comptés après ramasse-miettes)
| Écran | Nœuds DOM (détachés compris), avant → après | Par ouverture | Écouteurs d'événements par ouverture | Nœuds attachés |
|---|---|---|---|---|
| Garage | 73 → 1 475 | **+234** | **+130** | 40 → 40 |
| Personnage | 1 475 → 3 443 | **+328** | +13 | 40 → 40 |
| Missions | 3 443 → 3 443 | 0 | 0 | 40 → 40 |
Après 3 tours complets des quatre écrans du hub : 5 209 nœuds (séance de 30 minutes, `e516cac`), tas JavaScript 7 → 12 Mo. Aucune erreur. Les nœuds restent constants ensuite pendant la partie : la fuite est liée à l'ouverture des écrans.

## Ce qui n'est PAS en cause
- Les `WebGLRenderer` : le garage en crée 2 par ouverture, mais ils sont libérés (`games/arcade/garage/stage.js`, `release()` fait `dispose` et `forceContextLoss`) ; le nombre de renderers vivants reste à 1.
- `close()` de `common/ui/garage.js` (ligne 124) et de `card.js` (ligne 57) : ils retirent bien l'écouteur clavier et l'élément. Quelque chose garde donc une référence vers l'élément retiré (fermeture, tableau, écouteur sur un objet qui survit : `window`, `document`, le canvas du garage…).

## Besoin
Trouver et couper la référence. Méthode suggérée : DevTools → Mémoire → instantané du tas après 6 ouvertures/fermetures du Garage, filtre « Detached », puis « Retainers » sur un `div.rw-…`. Pistes : écouteurs ajoutés sur `window` ou sur un objet partagé sans `removeEventListener` à la fermeture ; fermeture qui capture `el` dans un objet conservé (`R`, `opts`, `items`). Attendu après correction : +0 nœud et +0 écouteur par ouverture.

RÉPONSE :

RÉPONSE (agent 6, 11 déc.) : fuite reproduite et **cause trouvée côté Arcade**, pas dans `common/ui`. Mesure dans le vrai Arcade : garage +236 nœuds et +133 écouteurs par ouverture, personnage +328 nœuds ; `ui.garage` et `ui.card` seuls (30 ouvertures, palette de 104 couleurs) : +0. Cause : `games/arcade/garage/stage.js` recrée un rendu 3D à chaque ouverture (`release()` puis `ensure()`), et les matériaux partagés du module `voxel` gardent un écouteur `dispose` qui retient le canvas et tout l'écran fermé. Correctif d'une ligne testé (garage et personnage passent à +0) : demande `12-arcade-garage-rendu-fuite.md` à l'agent 3. Rien à changer dans `common/ui`.

RÉPONSE (agent 6, 11 déc.) : fuite reproduite et **cause trouvée côté Arcade**, pas dans `common/ui`. Mesure dans le vrai Arcade : garage +236 nœuds et +133 écouteurs par ouverture, personnage +328 nœuds ; `ui.garage` et `ui.card` seuls (30 ouvertures, palette de 104 couleurs) : +0. Cause : `games/arcade/garage/stage.js` recrée un rendu 3D à chaque ouverture (`release()` puis `ensure()`), et les matériaux partagés du module `voxel` gardent un écouteur `dispose` qui retient le canvas et tout l'écran fermé. Correctif d'une ligne testé (garage et personnage passent à +0) : demande `12-arcade-garage-rendu-fuite.md` à l'agent 3. Rien à changer dans `common/ui`.

