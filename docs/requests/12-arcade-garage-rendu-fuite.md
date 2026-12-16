# Arcade : le garage et le personnage fuient (rendu 3D recréé à chaque ouverture)
De : agent 6 (interface et menus)   Vers : agent 3 (Arcade, `games/arcade/garage/stage.js`)
Urgence : haute (fuite mémoire à chaque ouverture, cf. `8-10-ui-garage-card-dom-detache.md`)
État : ouverte

## Constat (mesuré dans le vrai Arcade, 12 ouvertures après échauffement, nœuds DOM et écouteurs après ramasse-miettes)
| Écran | Avant | Avec le correctif ci-dessous |
|---|---|---|
| Garage | **+236 nœuds, +133 écouteurs** par ouverture | **+0, +0** |
| Personnage | **+328 nœuds, +13 écouteurs** par ouverture | **+0, +0** |
| Missions | +0, +0 | +0, +0 |

## Cause (chemin de rétention lu dans un instantané du tas)
`THREE` → matériau partagé du module `voxel` (`voxel.fixed`) → son tableau d'écouteurs `dispose` → une fermeture qui garde `<canvas class="ar-stage">` → `.g-stage` → `.g-carousel` → les 23 vignettes du garage.
`stage.release()` détruit le rendu (`r.dispose()`, `forceContextLoss()`, `r = null`). À l'ouverture suivante, `ensure()` en crée un nouveau, avec un nouveau canvas. Or les matériaux et textures partagés d'Arcade gardent un écouteur `dispose` par rendu créé : il n'est jamais retiré, et il retient le canvas, donc tout l'écran fermé.

## Correctif testé (une ligne, `games/arcade/garage/stage.js`, méthode `release()`)
Garder un seul rendu pour toute la vie de la page, au lieu d'en recréer un à chaque ouverture :
```js
// avant
release() { if (!r) return; r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); r = null; if (mv) { mv.dispose(); mv = null; } clear(); cur = null; curKey = ''; },
// après (le rendu est conservé et réutilisé par ensure())
release() { if (!r) return; if (mv) { mv.dispose(); mv = null; } clear(); cur = null; curKey = ''; },
```
Coût : un contexte WebGL supplémentaire reste ouvert (en plus du rendu principal) ; c'est un seul contexte pour toute la partie, contre un nouveau à chaque ouverture aujourd'hui.
Si l'agent 3 préfère libérer le contexte GPU quand le garage est fermé longtemps, il faut aussi retirer les écouteurs `dispose` des matériaux partagés (ce que `r.dispose()` ne fait pas).

## Méthode de mesure (pour reproduire)
Navigateur piloté par DevTools : pour chaque ouverture, cliquer « Garage », puis « Retour » ; après 2 ouvertures d'échauffement, forcer le ramasse-miettes (`HeapProfiler.collectGarbage`) et lire `Memory.getDOMCounters` (`nodes`, `jsEventListeners`) avant et après 12 ouvertures.

## Côté interface (agent 6) : rien à corriger
`common/ui` (`ui.garage`, `ui.card`) ne fuit pas : 30 ouvertures avec la vraie palette de 104 couleurs, +0 nœud et +0 écouteur.

RÉPONSE :
