# Mission 4 — VÉHICULES, DÉGÂTS, PERSONNAGES ET EFFETS

**Tu es l'agent 4 sur 7.** Tu possèdes : `common/vehicles/`, `common/people/`, `common/fx/`, `assets/models/vehicles/`. Lis d'abord `AGENTS.md`, `OWNERS.md`, `docs/CONTRACT.md` §8, `docs/DESIGN.md` §4–5, `docs/LEGACY-V17.md`.

## But
Les voitures, les gens et les effets sont **le cœur du plaisir** dans les trois jeux. Noé veut : **une voiture qui se déforme de façon réaliste**, **plus de fumée qui arrive au milieu de l'écran** (« insupportable ») → **des flammes sur le capot** à la place, des véhicules rencontrés plus variés et mieux faits, des personnages améliorés, des véhicules de police qui font mal.

## Livrables — Véhicules (`common/vehicles/`)
1. `createVehicle(ctx, spec)` **complet** (API du contrat §8), styles `'lowpoly'` (Libre/Goofy, modèles GLB) et `'voxel'` (Arcade, blocs, couleurs plates, **construits en code**).
2. **Gamme** : berline, taxi, sportive, SUV, pick-up, fourgonnette, ambulance, camion, bus, **police** (patrouille, intercepteur, fourgon d'intervention) + **originaux voxel** (≥ 12 silhouettes distinctes pour Arcade : hélicoptère de police, char, camion militaire, etc. — **noms et dessins originaux**, pas ceux du jeu de référence). Modèles lowpoly : Kenney Car Kit + Quaternius Realistic Car Pack (CC0) convertis en **GLB** (≤ 20 000 triangles, ≤ 2 matériaux) ; recolorables ; `manifest.js` + lignes de licence.
3. **Roues** qui tournent/braquent, **phares, feux de freinage, feux de recul** (blancs, quand on recule), **gyrophares** (sprites à dégradé radial, pas de lumières dynamiques), silhouette lisible de loin.
4. **Physique** (porte et améliore `70-simulation.js` / `40-player-car.js` de la v17) : presets `'arcade'` (adhérence forte, drift facile, nitro), `'realistic'` (masse, glissement crédible), `'goofy'` (v17 : vol, turbo, nitro). Sauts/rampes (`state.y`, vitesse verticale), **marche arrière avec S**, frein à main. La collision avec le monde est fournie par le jeu via `vehicle.world = { groundAt(x,z), blocked(x,z,r) }`.
5. **Dégâts réalistes** (`damage`) : déformation **de la carrosserie en temps réel** (déplacement des sommets autour du point d'impact, rayon et profondeur selon l'impulsion, plasticité — la tôle reste enfoncée —, un peu de bruit pour l'aspect « froissé », limites pour ne jamais produire de géométrie absurde), éléments qui **se détachent** (capot, portières, pare-chocs, rétroviseurs), vitres cassées, roue perdue, traces de brûlé, épave. Points de vie `hp`/`maxHp`, événements `vehicle:crash`, `vehicle:destroyed`. Reprend l'esprit de `42-damage.js` de la v17 (déformation cosmétique qui **n'altère pas** la conduite sauf si `hp` le dit). Coût CPU borné (déformation par lots, jamais sur tout le maillage chaque image).
6. **Règle absolue** : **aucune fumée ne vient vers la caméra**. Capot abîmé = **flammes** accrochées au capot ; la fumée éventuelle monte et disparaît en < 8 m, est **invisible à moins de 3 m de la caméra** (fondu en distance), et n'existe pas en vue intérieure.

## Livrables — Personnages (`common/people/`)
7. `createPerson(ctx, spec)` : looks `civil` (≥ 8 variantes), `cop`, `swat`, `player`, + variantes `voxel` (Arcade, avec casquette, etc.). Animations **procédurales** (idle, marche, course, saut, chute, tir, mort) sans fichiers d'animation ; **foule instanciée** pour les passants (coût minimal) ; ragdoll léger à la mort. Reprend `43-people.js` (v17), en mieux.

## Livrables — Effets (`common/fx/`)
8. `createFx(ctx)` : pools ; `explosion` (style normal et style **cubes** pour Arcade), `sparks`, `debris` (cubes ou éclats), `flame` (accrochée à un objet), `smoke` (selon la règle ci-dessus), marques de pneus plates, halo d'explosion en **sprite** (pas de sphère additive qui se dilate). Budgets selon `ctx.perf.tier.particles`.

## Dépend de
`core`, `render` (`createObjectPool`, `createInstanceBatch`) — stubs v0 en attendant. Tu fournis aux missions 5, 6, 7.

## Entrées fournies (`inputs/`)
`kenney_car-kit.zip` et `Realistic Car Pack…zip` (CC0), `legacy-v17/` : `21-models.js`, `40-player-car.js`, `42-damage.js`, `43-people.js`, `50-traffic.js`, `51-particles.js`, `70-simulation.js`, `31-tools.js` (helpers géométrie), `68-cannon.js` (réf. missiles/halos) ; `repo/docs/reference/smashy/` (silhouettes/couleurs : **étude seulement**).

## Pièges
- Les packs **Kenney** fournissent déjà des **GLB** (Car Kit : 50 modèles dans `Models/GLB format/`). Le pack **Quaternius** n'a que 7 modèles en FBX/OBJ/Blend (**pas de GLB**) : convertis-les (Blender en ligne de commande si disponible) ou n'utilise que Kenney et note-le dans `LIVRAISON.md`.
- Les véhicules `voxel` sont **procéduraux** (boîtes assemblées, couleurs de sommets) : zéro texture.
- Mémoire/GPU : partage géométries et matériaux, un seul matériau par couleur.

## Fini quand
Un jeu peut créer chaque véhicule et personnage listés, les conduire, les abîmer (déformation + flammes), les faire exploser ; la règle « pas de fumée vers la caméra » est respectée ; `manifest.js`, licences, `AGENT.md` (catalogue des véhicules/personnages, coûts en triangles) et `LIVRAISON.md` à jour.
