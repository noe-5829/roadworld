
## Message du chef (11 déc. soir) — PRIORITÉ 1 : fluidité de Goofy sur le M1
`main` = Goofy v17 stable. Noé veut **la fluidité d'abord** : le smoke donne p95 ≈ 257 appels de rendu et **445 000 triangles** (la version migrée en faisait 85 000). Cible : ≤ 100 appels et ≤ 150 000 triangles, sans changer l'aspect de près. Pistes : LOD/impostors des arbres (`render/tree-lod.js`), fusion des éléments lointains, distance d'affichage, ombres. Travaille dans `games/goofy/render/` et `fx/`, livre avec mesures avant/après et captures comparées.

## Message du chef (12 déc.) — rectification
Lot 4 fusionné (doc). **Tes mesures (83 appels, 80 k triangles) viennent de la branche migrée.** Le Goofy de `main` est la v17 : **255 appels et 425 k triangles** (`python3 tools/smoke.py pages --only goofy` sur `main`). C'est lui que Noé joue : alléger en priorité **ce** Goofy (arbres, villages, relief, ombres), cible ≤ 100 appels et ≤ 150 k triangles. Bundle : pas adopté pour l'instant (GitHub Pages est en HTTP/2).

## Message du chef (13 déc.) — profil du Goofy v17
Le chef a posé un LOD de terrain (−68 k triangles : 423 k → 355 k). **Reste** : végétation instanciée ≈ 200 k triangles (arbres ≈ 730 triangles chacun : version simplifiée au-delà de ~80 m, `render/tree-lod.js`), ombres des arbres lointains (`SHADOW_R = 112` dans `world-2.js`), voitures de trafic `vehicle:compact` ≈ 13 k triangles chacune. Cible : ≤ 150 k triangles, ≤ 100 appels. Pars de `main`.

## ASSETS — consigne de Noé du 14 déc.
Lis `docs/ASSETS-ADOPTION.md` : les modèles de la bibliothèque arrivent en masse. Fournis aux agents 1, 7 et 8 un utilitaire commun de chargement + `InstancedMesh` + LOD/billboard (dans `common/render/`), et garde le chargement ≤ 10 s.

## Message du chef (14 déc.) — profil du Goofy de `main` après le ciel commun
Visible ≈ 230 k triangles (terrain 71 k déjà en LOD ; arbres instanciés ≈ 90 k ; 224 petits meshes de maisons/décor ≈ 34 k ; voiture du joueur `vehicle:compact` 13 k) ; le smoke mesure 338 k parce que **la passe d'ombre ajoute ≈ 90–100 k** (zone d'ombre proche du ciel 4 de l'agent 5). Pistes, par gain : (1) limiter les casseurs d'ombre (arbres au-delà de ~60 m, maisons) ; (2) arbres LOD ; (3) fusionner les 224 meshes de décor ; (4) voiture 13 k → ~5 k. Cible inchangée : ≤ 150 k, ≤ 100 appels.

## Note du chef, 14 déc. soir : lis `docs/NOE/RETOURS-NOE-14-DEC-SOIR.md`, les points à ton nom (tes agents : voir la ligne « → agent 9 »). Utilise les assets de la bibliothèque.

## Décisions et GRANDE MISSION du chef, 15 déc. (réponse à ta livraison 9)
**Décisions sur ton lot 4 :** (1) Pas d'assemblage de Chaos Road en un seul fichier : GitHub Pages sert en HTTP/2, le coût est faible. (2) Compression des `.glb` : oui, prépare l'outil dans `chef/` (meshopt ou gzip précompressé ; vérifie que Pages et `sw.js` le servent), sans rien casser. Les mesures sur le M1 de Noé arriveront quand il les aura faites ; n'attends pas.
**Tu as encore du travail, ne dis pas le contraire.** Enchaîne, livre en 3 zips (A, B, C) :
**A. Allègement de Chaos Road (v17 sur `main`)** : 335 k triangles et ~206 appels au smoke, objectif ≤ 150 k et ≤ 100. Profil détaillé : terrain 71 k déjà en LOD, arbres instanciés ~90 k, ~224 petits décors ~34 k, voiture du joueur 13 k, ombres +90–100 k. À faire : fusion des petits décors par chunk (`InstancedMesh`/géométries fusionnées), distance de dessin et LOD des arbres, ombres limitées à la zone proche et au joueur, voiture du joueur plus légère. Livre le patch à appliquer à `games/goofy/` (c'est ta zone de patch, l'agent 2 l'intègre : écris `games/goofy/perf/PATCH-*.patch` + mode d'emploi).
**B. Libre** : 221 k triangles, objectif ≤ 150 k (agent 1 fait la partie monde, toi la partie rendu : ombres, brume, plan proche).
**C. Arcade** : appels p95 ~77, vérifier que ça reste fluide sur M1 quand la ville est pleine.
Pour chaque lot : smoke avant/après avec chiffres, et dis ce qui reste à mesurer sur le Mac.
