# Mission 4 — Effets (`common/fx/`) — état : v1 livrée

Propriétaire : mission 4. API publique = `index.js`. Tout est généré par code (aucune texture, **aucun son**, hors connexion).

```js
import { createFx } from '../../common/fx/index.js';
const fx = createFx(ctx);              // MÊME instance pour un même ctx (les véhicules l'utilisent aussi)
fx.ground = (x, z) => monde.groundAt(x, z);
// à chaque pas : fx.update(dt)         (si le jeu l'oublie, le premier véhicule qui avance le fait à sa place)
fx.explosion({ x, y, z }, puissance = 1, { style: 'normal' | 'cubes' });
fx.sparks(point, normaleOuNull, n);  fx.debris(point, [0xff0000, 0x333333], n, { style: 'cubes' | 'shards', speed, size });
const f = fx.flame(object3D, { x: 0, y: 0.2, z: 0 }, taille, { extent: [largeur, profondeur] });  f.setSize(1.2); f.stop();
fx.smoke(point, taille, sombre?);  fx.setInteriorView(true);            // vue intérieure : plus aucune fumée
fx.tireMark(x, y, z, yaw, largeur, longueur);  fx.scorch(x, z, taille);  fx.clear();  fx.dispose();
```
## Règles absolues respectées (retours de Noé)
- **Aucune fumée vers la caméra** : la fumée monte de moins de 8 m, vit < 2,2 s, est **invisible à moins de 3 m de la caméra** (fondu dans le shader), n'existe pas en vue intérieure ; **ni les flammes ni l'explosion n'en produisent**.
- **Flammes belles et vives, accrochées au capot** : des **langues de feu** (texture générée : base arrondie jaune pâle, corps orange, pointe rouge qui s'effile et ondule), ancrées par le bas, qui naissent, s'allongent puis se rétractent (durée 0,35–0,65 s), tailles variées, scintillement, braises qui montent, lueur douce posée sur la tôle. Elles vivent **dans le repère de l'objet** (matrice relue à chaque pas) : elles suivent le capot exactement, sans traîner derrière. Fusion **normale** (pas additive) : elles restent orange en plein jour. 8 foyers au plus en même temps.
- **Aucune sphère qui se dilate** : l'éclair d'explosion est un sprite de taille fixe qui s'éteint en 0,1 s ; le reste est fait de langues de feu projetées et d'éclats.
- **Explosion** : style `normal` (éclats en tétraèdres orange/jaune/noir) ou `cubes` (Arcade : cubes orange et jaunes, puis cubes noirs plus lents), étincelles, tache de brûlé au sol.

## Réserves et budgets
5 `InstancedMesh` de particules (cubes 520, éclats 320, flammes 320, lueurs 160, fumée 100) + 2 de marques au sol (tirets 220, brûlures 40) = **7 appels de rendu au plus**, quelle que soit l'activité. Les capacités effectives suivent `ctx.perf.tier.particles` (relu à chaque pas). Aucune allocation par image (tableaux plats). Origine flottante : les particules libres et les marques suivent `world:rebase` toutes seules.
