# Performances : paliers, résolution adaptative, schedule annulable, incrustation F3
De : mission 1 (Socle)   Vers : chef
Urgence : confort
État : faite (le chef, 4 décembre)

## Contexte
Contrat §7 : `quality`, `tier`, `budget`, `stats`, `setQuality`, `schedule`, `perf:quality`. `PERFORMANCE.md` : 60 i/s à 1080p sur MacBook Air M1 et GPU intégrés, F3 fourni par le noyau, tout jeu lit `ctx.perf.tier`.

## Besoin (API souhaitée)
À reporter dans `CONTRACT.md` §7 :
- Valeurs des paliers (`common/core/perf.js`) : `low` pixelRatio 1, ombres 1024 / 50 m, vue 260 m, densité 0,35, particules 0,4, 6 voitures, 6 piétons ; `medium` 1,25, 2048 / 90 m, 500 m, 0,7, 0,8, 14, 16 ; `high` 1,5, 2048 / 130 m, 800 m, 1, 1, 22, 30. `ctx.perf.tier` **change** quand la qualité change : relire, ne pas copier.
- Palier de départ selon le GPU (`ctx.gpu {renderer, vendor, integrated, software, tier}`) : Apple, NVIDIA, AMD dédiés → `high` ; Intel Iris Xe/Arc et « AMD Radeon Graphics » sans numéro de modèle (Ryzen) → `medium` ; Intel UHD/HD, Vega, mobiles, rendu logiciel → `low` ; inconnu → `medium` (classement vérifié sur 17 noms de GPU réels).
- Résolution adaptative (mode `auto` seulement) : baisse de 0,1 si l'image est trop lente pendant 1,5 s (« trop lent » = plus de 1,3 × la cadence visée, qui suit `settings.fpsCap`), remonte de 0,05 après 10 s stables, **apprend son plafond** (ne retourne pas au niveau qui venait d'échouer) ; au minimum de résolution, **descend d'un palier** (`perf:quality`) et ne remonte jamais de palier seule. Nouveaux : `perf.auto`, `perf.resolutionScale`, `perf.pending`, `perf.TIERS`, `stats.geometries` / `stats.textures`.
- `schedule(fn, priorité)` : `fn` peut renvoyer `true` pour être rappelée (travail en plusieurs tranches) ; retourne une fonction d'**annulation**. Budget 3 ms/image au total (1,5 ms si l'image est déjà lente).
- **F3** : FPS, ms, appels, triangles, géométries, textures, mémoire GPU estimée, qualité, résolution, ratio, mémoire JS ; en `?debug` + GPU et origine. `?fps=1` l'affiche sans la mémoriser. Plafond d'images : voir `1-chef-cycle-de-vie.md`.

RÉPONSE : Validé : fpsCap, paliers, F3 (CONTRACT.md et PERFORMANCE.md).
