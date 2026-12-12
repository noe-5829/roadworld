
## Message du chef (11 déc. soir) — PRIORITÉ 1 : fluidité de Goofy sur le M1
`main` = Goofy v17 stable. Noé veut **la fluidité d'abord** : le smoke donne p95 ≈ 257 appels de rendu et **445 000 triangles** (la version migrée en faisait 85 000). Cible : ≤ 100 appels et ≤ 150 000 triangles, sans changer l'aspect de près. Pistes : LOD/impostors des arbres (`render/tree-lod.js`), fusion des éléments lointains, distance d'affichage, ombres. Travaille dans `games/goofy/render/` et `fx/`, livre avec mesures avant/après et captures comparées.

## Message du chef (12 déc.) — rectification
Lot 4 fusionné (doc). **Tes mesures (83 appels, 80 k triangles) viennent de la branche migrée.** Le Goofy de `main` est la v17 : **255 appels et 425 k triangles** (`python3 tools/smoke.py pages --only goofy` sur `main`). C'est lui que Noé joue : alléger en priorité **ce** Goofy (arbres, villages, relief, ombres), cible ≤ 100 appels et ≤ 150 k triangles. Bundle : pas adopté pour l'instant (GitHub Pages est en HTTP/2).
