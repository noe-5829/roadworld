# Monde commun (`common/world/`) : contenu et API proposée
De : agent 5 (Monde commun + Libre)   Vers : chef (validation), agent 6 (Goofy)
Urgence : utile (Goofy remplace son monde v17 dès que c'est fusionné)
État : validée

## Ce qui passe dans `common/world/` (la carte, aucune règle de jeu)
- **Terrain** : relief infini, rivières, lacs, biomes (9), couleurs du sol, hauteur `heightAt`, `biomeOf`.
- **Eau** : plan d'eau qui suit la caméra.
- **Routes** : réseau infini (grandes routes, chemins), tremplins et plaques de vitesse **dessinés** (géométrie seulement), hauteur de chaussée.
- **Villages et villes** : placement aux carrefours, rues et maisons en modèles GLB (repli en code si un modèle manque), petits sites isolés (ruines, cabane, campement, tour de guet).
- **Bâtiments, végétation, décor** : maisons, lampadaires, arbres, rochers, cactus, buissons (modèles Kenney convertis une fois en gabarits, repli en code).
- **Chargement par morceaux** : cellules de 128 m fusionnées en un seul maillage (un appel de rendu par cellule), construction par tranches, préconstruction derrière l'écran de chargement, collisions par cellule.
- **Aides pour les jeux** : monde vu par les véhicules (`vehicleWorld`), collisions `push`, `groundAt`, question « suis-je sur une plaque ? » `padAt`, outils de construction de maillages (pour que chaque jeu dessine ses propres monuments).

## Ce qui reste dans `games/libre/`
Conduite (turbo, réparation automatique, plaques de vitesse = effet), caméras, à pied, **easter eggs et récompenses**, journal, garage, HUD et mini-carte, mode photo, faune, trafic, sauvegarde, touches.
Goofy fera de même : sa progression, son argent, sa boutique, sa police, ses monstres, sa triche.

## API proposée
```js
import { createWorld } from '../../common/world/index.js';
const world = createWorld(ctx, {
  seed: 0,                       // 0 = la carte de Libre ; une autre graine = une autre carte (une seule carte par page)
  quality: 'max',                // 'max' | 'standard' | 'light'
  features: { ramps: true, pads: true, villages: true, sites: true, vegetation: true, water: true },   // tout est vrai par défaut
  hooks: { decorate(env, h) {} },// le jeu dessine ses monuments dans une cellule (env : maillage, colliders, exclusions ; h : hauteur locale)
});
await world.load(onProgress);    // charge les modèles GLB (une fois) ; sans réseau ni échec : repli en code
await world.prebuild(x, z, rayon, onProgress);
world.update(camPos, forward, dt, time, daylight);   // à chaque image
world.groundAt(x, z, y) · world.push(x, z, y, r) · world.heightAt · world.biomeOf · world.padAt(x, z)
world.vehicleWorld({ solid: true })                  // { groundAt, blocked, surface } pour createVehicle
world.setThin(k)                                     // 0.25..1 : moins d'objets si le jeu rame (jamais moins de qualité)
world.quality · world.config
```
Exports utiles aux jeux (mêmes noms qu'aujourd'hui) : `SEA, CELL, BIOME_FR, S, LANE_HALF, HWY_HALF, roadX, roadZ, roadTangent, nearestRoad, roadAllowed, isHwy, settlementAt, settlementNear` et les outils de maillage `MeshBuilder, box, cyl, blob, gable, wedge, lin, shade, mix`.

### Niveaux de qualité
| | max (Libre) | standard | light (Goofy modeste) |
|---|---|---|---|
| Résolution du relief | 24×24 par cellule | 16×16 | 12×12 |
| Végétation | 100 % | 70 % | 40 % |
| Distance de vue (× palier de la machine) | ×1 | ×0,8 | ×0,6 |
| Modèles de maisons | tous | tous | tous |
Le palier de la machine (`ctx.perf.tier`) s'applique en plus ; `setThin` ajuste en cours de partie.

## Règles
Aucune règle de jeu (ni argent, ni score, ni easter egg) dans `common/world/` ; hors connexion, aucun CDN (seuls des fichiers locaux de `assets/models/`) ; chaque fichier ≤ 600 lignes ; les jeux n'importent que `common/world/index.js`.

## À décider par le chef
1. Les petits sites isolés (ruines, cabane…) restent dans le monde : ce sont du décor, pas des règles.
2. La graine ne change pas encore le tracé du quadrillage de routes (relief, biomes et villages changent). À améliorer plus tard si Goofy en a besoin.

RÉPONSE : API validée par le chef le 6 déc. (conforme au code livré). 1 : oui, les petits sites isolés restent dans le monde comme décor. 2 : on garde pour l'instant ; à reprendre si Goofy a besoin d'un tracé qui dépend de la graine.
