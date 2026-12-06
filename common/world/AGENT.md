# Mission 5 — Monde commun (`common/world/`) — état : v1 (extraite de Libre)

Propriétaire : agent 5. API publique = `index.js` (seul fichier que les jeux importent). Conception et API : `docs/requests/5-monde-commun.md`.
**Aucune règle de jeu ici.** Hors connexion : aucun CDN, seulement des fichiers locaux (`assets/models/roads|buildings|nature`).

```js
import { createWorld } from '../../common/world/index.js';
const world = createWorld(ctx, { seed: 0, quality: 'max', features: {}, hooks: { decorate(env, h) { /* monuments du jeu */ } } });
await world.load(); await world.prebuild(x, z, 420);  // puis, à chaque image : world.update(camPos, fwd, dt, time, daylight)
```
| Fichier / dossier | Rôle |
|---|---|
| `index.js` | `createWorld`, `QUALITY`, exports utiles aux jeux |
| `noise.js` `shape.js` `terrain.js` | bruit (graine), relief naturel, rivières, climat, biomes, hauteur finale et couleur du sol |
| `roads.js` | réseau infini de routes, villes/villages aux carrefours, tremplins et plaques (géométrie) |
| `cell.js` | construction d'une cellule de 128 m (un maillage), par tranches ; profil de qualité, `features`, crochet `decorate` |
| `colliders.js` | collisions par cellule (cercles, boîtes, rampes) : `push`, `surface` |
| `builder.js` | `MeshBuilder` et primitives (boîte, cylindre, blob, toit, rampe) |
| `cities/` | villes et villages : `index.js` avec les modèles GLB, `code.js` en repli |
| `models/` | catalogue GLB, chargement unique, conversion en gabarits (couleur de palette cuite dans les sommets), arbres/rochers |
| `vegetation/` | arbres, buissons, rochers en code (repli) |
| `sites.js` `water.js` `vehicle-world.js` | petits sites isolés, eau, monde vu par `createVehicle` |

Qualités : `max` (relief 24×24, 100 % végétation), `standard` (16×16, 70 %, vue ×0,8), `light` (12×12, 40 %, vue ×0,6). `setThin(k)` allège en cours de partie.
Non testé : seule la qualité `max` a été vue à l'écran ; `standard` et `light` ne sont relues que sur le code.
