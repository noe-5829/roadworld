# Mission 4 — Personnages (`common/people/`) — état : v1 livrée

Propriétaire : mission 4. API publique = `index.js`. Aucun fichier à charger, aucun son.

```js
import { createPerson, createCrowd } from '../../common/people/index.js';
const p = createPerson(ctx, { look: 'cop', style: 'lowpoly', variant: 3, color: 0x2b6cb0 });   // look : civil | cop | swat | player ; style : lowpoly | voxel
ctx.scene.add(p.group); p.group.position.set(x, y, z); p.group.rotation.y = yaw;
p.play('run', { speed: 5.5 });  p.update(dt);                  // à chaque pas
p.play('dead', { cause: 'car', impulse: { x: 4, y: 7, z: -5 } });   // ragdoll léger ; événement person:dead { person, cause }
```
- **Tenues** : `civil` (12 variantes : `variant` 0–11, peau/cheveux/haut/pantalon/chaussures, casquette, sac), `cop` (képi, gilet, ceinturon, pistolet), `swat` (casque, gilet, fusil), `player` (casquette). `color` remplace le haut. **Voxel** (Arcade) : mêmes tenues, proportions de blocs, grosse tête, casquette à visière.
- **Animations par code** : `idle` (respiration), `walk`, `run` (cadence selon `speed`), `jump`, `fall`, `shoot` (visée ; `play('shoot', { fire: true })` donne le recul), `dead` : projeté par `impulse`, tourne, retombe en rebondissant (`p.ground = (x, z) => hauteur`), puis s'affale, membres mous (ressorts amortis). `p.dead`, `p.vel`.
- **Foule** `createCrowd(ctx, { max, style })` : un maillage instancié par variante et par pose de marche (2 poses) → au plus 24 appels de rendu (invisibles quand vides) pour 12 variantes, quel que soit le nombre de passants (`max` suit `ctx.perf.tier.maxPeople`). `crowd.add({ x, y, z, yaw, speed, variant })` → id (ou −1 si plein) · `crowd.set(id, x, y, z, yaw, speed)` · `crowd.remove(id)` · `crowd.promote(id)` → un vrai `createPerson` à la même place (pour le faire tomber/voler) · `crowd.update(dt)` · `crowd.rebase(dx, dz)`.
- **Coût** : civil 324 triangles (voxel 192) ; policier 540 (voxel 288) ; swat 492 (252) ; joueur 420 (240). 6 maillages par personnage articulé (corps, 2 jambes, 2 bras, arme).
- Origine flottante : `crowd.rebase(dx, dz)` ; le jeu décale lui-même les `group` des personnages.

## Autres exports de `index.js`
- `ANIMS` (noms d'animation acceptés par `play`), `LOOKS` (tenues disponibles pour `look`), `civilLook(v)` (apparence du civil `v`), `CIVIL_VARIANTS` (nombre de civils différents).
