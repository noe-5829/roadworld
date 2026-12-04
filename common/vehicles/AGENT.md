# Mission 4 — Véhicules (`common/vehicles/`) — état : v1 livrée

Propriétaire : mission 4. API publique = `index.js`. **Feux arrière toujours allumés (rouges, plus vifs et halo plus grand au freinage). Aucun son, aucun fichier à charger, aucun réseau** : les 28 véhicules sont construits par code (hors connexion garanti).

## Ce que le jeu peut faire
```js
import { createVehicle, listVehicles, vehicleInfo, createTrafficPicker, makeFir } from '../../common/vehicles/index.js';
import { createFx } from '../../common/fx/index.js';

const fx = createFx(ctx);                        // une seule instance par ctx ; le jeu appelle fx.update(dt) à chaque pas
fx.ground = (x, z) => monde.groundAt(x, z);      // pour que les débris retombent sur le vrai sol
const v = createVehicle(ctx, { model: 'sport', style: 'lowpoly', physics: 'arcade', color: 0xe26858, detail: 'high', halos: true, world: monde });
v.place(x, z, yaw);
// à chaque pas (dt = 1/60) :
v.step(dt, { throttle: 1, steer: -0.4, brake: 0, handbrake: false, nitro: false, jump: false });   // + fly, dash, lift (goofy) · aim (char)
fx.update(dt);
```
`model` : voir le catalogue ci-dessous (`listVehicles()` renvoie les fiches pour le garage). `style` : `'lowpoly'` (Libre/Goofy) ou `'voxel'` (Arcade) ; par défaut `lowpoly` pour la gamme de la route et `voxel` pour les 15 originaux (tous les modèles existent dans les deux styles). `physics` : `'arcade'` (défaut), `'realistic'`, `'goofy'`. `detail` : `'high'` pour **le véhicule du joueur** (tôle très fine, creux nets, ≤ 18 000 triangles), `'normal'`, `'low'` pour **le trafic** (≤ 4 400 triangles). `halos: true` ajoute les halos de phares / feux de freinage / feux de recul (sprites, aucune lumière dynamique) ; les gyrophares existent d'office sur la police et l'ambulance.

### Commandes (`controls`)
`throttle` −1..1 (**S = reculer** : `throttle < 0` freine puis recule) · `steer` −1..1 (**+ = droite**) · `brake` 0..1 (frein analogique) · `handbrake` · `nitro` (arcade, goofy) · `jump` (arcade 9 m/s, goofy 11 m/s ; 0 en réaliste) · goofy : `fly` (vol activé/désactivé), `lift` −1..1, `dash` (turbo) · hélicoptère : `lift` (ou nitro/frein à main pour monter/descendre) · char/bouteur : `aim` (angle de visée en monde pour la tourelle).

### Le monde (fourni par le jeu) : `vehicle.world = { groundAt(x, z), blocked(x, z, r, alt) }`
- `groundAt` → hauteur du sol (scène). Rampes : si le sol s'écarte plus vite que la chute libre, le véhicule **décolle** (`state.onGround = false`, `state.vy`, `state.alt`), et atterrit avec un choc.
- `blocked(x, z, r, alt)` → `false` (libre), `true` (bloqué : la normale est sondée) ou **`{ nx, nz }`** (normale de l'obstacle vers le véhicule : plus précis, recommandé). `alt` = hauteur au-dessus du sol (les obstacles bas peuvent être survolés).
- Facultatif : `surface(x, z)` → `'road'|'dirt'|'grass'|'sand'|'snow'|'ice'|'water'` (adhérence, vitesse max, traînée).
Les collisions sont des cercles le long de la caisse (jusqu'à 5) ; chaque choc > 1,2 m/s appelle `damage` ; pas de collision véhicule↔véhicule dans ce module : le jeu détecte et appelle `a.ram(b, point, normal, vitesseRelative)` (chacun encaisse selon la **masse** de l'autre : la police, plus lourde et blindée, « fait mal »).

### État (`v.state`)
`x z y yaw speed vx vz vy pitch roll steer alt nitro nitroOn onGround flying braking reversing drifting slip wheelAng` (+ `rotor` pour l'hélico). **Origine flottante** : `ctx.events.on('world:rebase', (p) => v.rebase(p.dx, p.dz))` (décale l'état, le groupe et les débris ; les flammes et marques suivent seules).

## Dégâts
- `v.damage({ point, normal, impulse, hp?:false, force?:true })` : `point` en **monde**, `normal` = **de l'obstacle vers le véhicule** (si elle est inversée, le creux est rentré de force vers l'intérieur : jamais de bosse qui sort), `impulse` ≈ **vitesse d'impact normale en m/s**. Sous 4,5 m/s : étincelles seulement. Au-delà : creux, étincelles, débris ; > 8 : des éléments peuvent se détacher ; > 9 : pare-brise fêlé ; > 22 : une roue peut partir.
- **Déformation (corrigée après retour de Noé : « moche »)** : creux **plats et nets** — le fond du creux est plan, le bord est franc, trois plis rectilignes très légers partent du bord ; **aucun bruit aléatoire** (deux chocs identiques → deux creux identiques) ; chocs voisins fusionnés ; profondeur plafonnée (≈ 0,24 m, selon la largeur) ; la tôle reste enfoncée ; normales lissées sous 22° seulement (bords nets, pas de facettes en éclats). Coût : un balayage des sommets **par impact**, 2 impacts traités au plus par pas, jamais par image.
- **Éléments qui se détachent** : capot, portières, pare-chocs avant/arrière, rétroviseurs — plages de sommets extraites à la volée (aucun appel de rendu en plus tant qu'ils sont en place), lancés en l'air, retombent, disparaissent au bout de 14 s (12 objets libres au plus par véhicule). `v.parts` indique ce qui reste.
- `v.hp` / `v.maxHp` (`20 + 40 × life`) ; `v.invulnerable`, `v.damageScale` (réglables par le jeu) ; la protection de la fiche réduit la perte. **La déformation est cosmétique** ; seuls `hp` bas (< 35 % : jusqu'à −28 % de puissance) et les roues perdues (−12 % chacune + le véhicule tire de côté) changent la conduite.
- **Flammes** : sous 40 % de `hp`, des flammes vives (langues de feu, voir `common/fx`) s'accrochent au capot (`fx.flame`), plus grandes quand `hp` baisse ; la peinture noircit (roussie puis calcinée). À 0 : `v.explode()` (aussi appelable seul) → explosion (style `normal` ou `cubes` en voxel), pièces projetées, 1-2 roues perdues, vitres noires, feux éteints, **épave** qui continue de brûler 16 s puis s'éteint, événement `vehicle:destroyed`.
- `v.repair(n)` rend des `hp` et redresse la tôle ; à `maxHp` : remise à neuf complète (pièces, roues, vitres, peinture). `v.reset({ x, z, y, yaw })` : neuf + replacé.
- Événements : `vehicle:crash { vehicle, impulse, point }` (au plus un toutes les 0,12 s) · `vehicle:destroyed { vehicle }`.

## Feux
**Feux arrière toujours allumés** sur tous les véhicules (rouge franc), **plus vifs au freinage** (`state.braking`) ; avec `halos: true`, le halo arrière est toujours là (petit) et grossit au freinage. Phares : `v.setHeadlights(true)` (nuit) ; feux de recul blancs quand on recule ; gyrophares rouge/bleu alternés quand `v.siren = true` (police, ambulance, pompiers, hélico). Tous éteints sur l'épave.

## Vue intérieure (`v.setView('interior' | 'exterior')`)
Habitacle propre construit à la première demande (donc **à préchauffer** : passe `[v.group]` à `warmCameraModes`, après `v.setView('interior')`, pour éviter la pause de la v17 — les matériaux de l'habitacle sont les mêmes que ceux de la carrosserie, aucun nouveau programme). **Pavillon (plafond) gris sur toute la longueur de l'habitacle avec bandeau avant, pare-brise dégagé** (le verre ne se dessine que de l'extérieur ; montants fins ; tableau de bord bas), volant qui tourne avec la direction, sièges, banquette, **rétroviseur intérieur avec un point d'accroche** : `v.interior.hang(makeFir(ctx))` suspend **le sapin** (ou tout `Object3D`, `hang(obj, longueur)`), il se balance avec les accélérations (pendule amorti). `v.interior.unhang()`. Caméra : `v.getInteriorPose(outPos, outQuat)` (yeux du conducteur, monde) ; `v.interior.eyeAnchor`, `v.interior.hook`, `v.interior.mirror`. En vue intérieure : plus de fumée (`fx.setInteriorView`), plus de halos. Pense à `ctx.camera.near = 0.05`.

## Variété du trafic (corrigée après retour de Noé)
`createTrafficPicker({ player: { model, color }, originals: true }).next()` → `{ model, color }` : **jamais le modèle du joueur, jamais une peinture voisine** (teinte ±35° et luminosité proche), pas de répétition parmi les 4 derniers modèles / 6 dernières peintures ; peintures de trafic variées (`TRAFFIC_COLORS`) ; taxi, ambulance et police gardent leur peinture d'origine ; pondération par rareté (`include: ['police_patrol']` pour en ajouter ; `originals: true` autorise tracteur, moto, glacier, limousine, citerne, camion de pompiers, kart, buggy). Utilise `detail: 'low'` pour le trafic.

## Physique (préréglages, portés de la v17 et améliorés)
`arcade` (adhérence forte, drift facile au frein à main, nitro 26 %/s, saut) · `realistic` (accélération limitée par la puissance, sous-virage, perte d'adhérence avec la vitesse, inertie de lacet, masse, pas de nitro, freinage mesuré : ≈ 35 m depuis 52 m/s) · `goofy` (v17 : vol, turbo, nitro ×1,5, braquage immédiat). Facteurs par modèle (`handling` : vitesse, accélération, direction, adhérence, masse) × fiche (`engine`). Hélicoptère : vol stationnaire, tangage à la poussée, lacet libre. Char/bouteur : chenilles, pivotent sur place, tourelle suit `aim`.

## Catalogue (28 modèles : 13 de la route + 15 originaux voxel ; tous jouables dans les deux styles)
Fiche : moteur/protection/vie (1 à 5) · PV · longueur×largeur×hauteur (m) · triangles par niveau de détail (haut / normal / bas) · appels de rendu (1 carrosserie + 1 éléments fixes + 1 feux + roues ; pièces mobiles en plus). Budget de la mission : ≤ 20 000 triangles — tenu à **18 000** même au niveau haut (les mailles grossissent d'elles-mêmes pour y rentrer).

| id | nom | rareté | genre | moteur/prot./vie | PV | taille (m) | triangles haut/normal/bas | appels |
|---|---|---|---|---|---|---|---|---|
| `compact` | Citadine | common | car | 2/2/2 | 100 | 3.9×2.1×1.5 | 17.6 k / 7.7 k / 3.5 k | 7 |
| `sedan` | Berline | common | car | 3/2/2 | 100 | 4.2×2.2×1.5 | 14.5 k / 7 k / 3.8 k | 7 |
| `taxi` | Taxi | common | car | 3/2/3 | 140 | 4.2×2.2×1.6 | 15 k / 7.3 k / 4.1 k | 7 |
| `sport` | Sportive | rare | car | 5/1/1 | 60 | 4.1×2.3×1.4 | 14.3 k / 9 k / 3.7 k | 7 |
| `suv` | SUV | rare | car | 3/4/4 | 180 | 4.5×2.3×1.8 | 17.3 k / 7.6 k / 3.5 k | 7 |
| `pickup` | Pick-up | common | car | 3/3/3 | 140 | 4.7×2.2×1.7 | 15.7 k / 9.5 k / 3.9 k | 7 |
| `van` | Fourgonnette | common | car | 2/2/3 | 140 | 4.5×2.3×1.9 | 16.4 k / 7.6 k / 4.4 k | 7 |
| `ambulance` | Ambulance | rare | car | 3/3/4 | 180 | 4.5×2.3×2.0 | 12.9 k / 9.1 k / 3.9 k | 7 |
| `truck` | Camion | rare | car | 2/4/5 | 220 | 9.4×2.5×3.6 | 5.9 k / 2.6 k / 1.4 k | 9 |
| `bus` | Bus | epic | car | 1/5/5 | 220 | 9.2×2.5×2.8 | 16.5 k / 6 k / 3 k | 7 |
| `police_patrol` | Patrouille | common | car | 3/3/3 | 140 | 4.2×2.2×1.5 | 15.8 k / 7.9 k / 4.2 k | 7 |
| `police_interceptor` | Intercepteur | epic | car | 5/3/2 | 100 | 4.1×2.3×1.4 | 15.6 k / 7.7 k / 3.9 k | 7 |
| `police_swat` | Fourgon d’intervention | legendary | car | 3/5/5 | 220 | 4.5×2.3×2.0 | 14.7 k / 8.9 k / 4.4 k | 7 |
| `heli_police` | Hélico Faucon | legendary | heli (voxel) | 5/2/3 | 140 | 7.0×1.9×3.0 | 2.1 k / 1.6 k / 0.6 k | 5 |
| `char` | Char Mastodonte | legendary | tank (voxel) | 1/5/5 | 220 | 5.8×4.0×1.6 | 13.9 k / 5 k / 3 k | 4 |
| `camion_militaire` | Camion Convoi | epic | car (voxel) | 2/4/4 | 180 | 8.0×2.3×3.0 | 6.5 k / 2.9 k / 1.2 k | 9 |
| `buggy` | Buggy des Dunes | rare | car (voxel) | 4/1/2 | 100 | 3.9×1.6×1.8 | 3.2 k / 1.6 k / 0.9 k | 7 |
| `moto` | Moto Furtive | common | car (voxel) | 4/1/1 | 60 | 3.0×0.9×2.2 | 0.7 k / 0.3 k / 0.2 k | 5 |
| `tracteur` | Tracteur Costaud | common | car (voxel) | 1/3/4 | 180 | 5.0×2.1×2.8 | 3.5 k / 2.2 k / 0.8 k | 7 |
| `bulldozer` | Bouteur Rasoir | epic | tank (voxel) | 2/5/5 | 220 | 6.2×3.4×2.8 | 4.4 k / 2.5 k / 1.2 k | 3 |
| `camion_pompiers` | Camion Lance-Flammes | epic | car (voxel) | 2/4/5 | 220 | 8.4×2.5×2.7 | 7.9 k / 4.4 k / 1.9 k | 9 |
| `citerne` | Citerne Bonbonne | rare | car (voxel) | 2/3/4 | 180 | 8.8×2.3×3.1 | 7.4 k / 3.6 k / 1.4 k | 9 |
| `limousine` | Limousine Gala | epic | car (voxel) | 3/3/3 | 140 | 6.7×2.2×1.5 | 11.3 k / 7.2 k / 2.5 k | 7 |
| `monster` | Monstre Écrase-Tout | legendary | car (voxel) | 4/4/5 | 220 | 6.0×2.2×3.2 | 9.4 k / 5.1 k / 1.8 k | 7 |
| `kart` | Kart Moustique | common | car (voxel) | 2/1/1 | 60 | 2.3×1.1×1.6 | 1.1 k / 0.7 k / 0.3 k | 7 |
| `blinde` | Blindé Rempart | epic | car (voxel) | 2/5/5 | 220 | 7.7×2.6×2.8 | 6.9 k / 2.4 k / 1.2 k | 9 |
| `bolide` | Bolide Éclair | legendary | car (voxel) | 5/1/1 | 60 | 4.9×1.9×1.2 | 2.6 k / 1.6 k / 0.7 k | 7 |
| `glacier` | Camion à Glaces | rare | car (voxel) | 1/2/3 | 140 | 5.0×2.6×3.8 | 10.1 k / 8.7 k / 2.7 k | 7 |

Les silhouettes sont **originales** (aucun nom ni dessin repris du jeu de référence). Les modèles GLB Kenney/Quaternius n'étaient pas dans `inputs/` : tout est construit en code (voir `LIVRAISON.md`) ; `manifest.js` est vide (aucun fichier à charger).

## Coût d'un véhicule
Un véhicule = 3 maillages fusionnés + 2 à 6 roues (+ pièces mobiles) = **7 appels de rendu** pour une voiture (5 pour l'hélicoptère, 4 pour le char), 1 matériau par couleur de carrosserie (cache partagé), géométries de roues et gabarits partagés. Hors du champ de la caméra : le jeu doit cacher ou retirer le véhicule (`group.visible`, `dispose()`). Les roues ne sont pas dessinées au-delà de 70 m, l'ombre s'éteint à 125 m. Le trafic utilise `detail: 'low'`.

## Fichiers
`index.js` (API) · `vehicle.js` (assemblage, pas de simulation, feux, vues) · `physics.js` (préréglages, conduite, collisions, hélico) · `damage.js` (PV, détachement, roues, flammes, explosion, épave) · `deform.js` (déformation) · `build.js` (gabarits : profils, voxélisation, couches, roues, pièces) · `geo.js` (outils de géométrie) · `catalog.js` / `catalog-voxel.js` (les 28 fiches) · `materials.js` · `interior.js` (habitacle, sapin) · `traffic.js` · `manifest.js` · `demo/` (garage jouable : `?model=sport&style=voxel`).

## Non essayé / à surveiller
Aucune carte graphique ni navigateur réels pendant la mission : vérifié sous Node avec le vrai Three r128 (géométries, physique, dégâts, événements, démo avec faux navigateur) et par rendu logiciel des images d'aperçu. Le **rendu GPU** réel (ombres, halos, flammes dans le shader) et la **fluidité sur le Mac de Noé** ne sont pas mesurés.
