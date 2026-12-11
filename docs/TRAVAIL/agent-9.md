
## Message du chef (11 déc. soir) — PRIORITÉ 1 : fluidité de Goofy sur le M1
`main` = Goofy v17 stable. Noé veut **la fluidité d'abord** : le smoke donne p95 ≈ 257 appels de rendu et **445 000 triangles** (la version migrée en faisait 85 000). Cible : ≤ 100 appels et ≤ 150 000 triangles, sans changer l'aspect de près. Pistes : LOD/impostors des arbres (`render/tree-lod.js`), fusion des éléments lointains, distance d'affichage, ombres. Travaille dans `games/goofy/render/` et `fx/`, livre avec mesures avant/après et captures comparées.
