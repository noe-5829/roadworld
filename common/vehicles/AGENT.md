# Véhicules (`common/vehicles/`) — missions 4 puis 8 — état : v2 livrée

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
`model` : voir le catalogue ci-dessous (`listVehicles()` renvoie les fiches pour le garage). `style` : `'lowpoly'` (Libre/Goofy) ou `'voxel'` (Arcade) ; par défaut `lowpoly` pour la gamme de la route et `voxel` pour les 15 originaux (tous les modèles existent dans les deux styles). `physics` : `'arcade'` (défaut), `'realistic'`, `'explore'`, `'goofy'`. `detail` : `'high'` pour **le véhicule du joueur** (tôle très fine, creux nets, ≤ 18 000 triangles), `'normal'`, `'low'` pour **le trafic** (≤ 4 400 triangles). `halos: true` ajoute les halos de phares / feux de freinage / feux de recul (sprites, aucune lumière dynamique) ; les gyrophares existent d'office sur la police et l'ambulance.

## Nouveautés de la v2 (retours de Noé du 6 décembre et suivants) — API inchangée, tout est optionnel
- **Solidité réglée par `physics`** : points de vie × (`arcade` 1,8 · `realistic` 2,0 · `goofy` 2,4) et pertes × (0,6 · 0,55 · 0,5) — soit une voiture arcade qui encaisse ≈ 4 fois plus qu'avant ; berline : 180 / 200 / 240 PV. `spec.durability` (défaut 1) multiplie encore les PV, `v.damageScale` les pertes ; `spec.hp` reste absolu. La formule `perte = max(0, impulse − 3,5) × 1,7 × damageScale × dmgMul × (1,3 − 0,14 × protection)` garde la conversion des dégâts de tir d'Arcade (`hurt`).
- **Vitesse en `realistic`** (voiture de Libre) : vitesse max 76 m/s (274 km/h, au lieu de 58), 0–100 km/h en ≈ 3 s, freinage 17 m/s², braquage plus franc à haute vitesse. La vraie cause de la lenteur : hors route le plafond tombait à 24 m/s (86 km/h) — il est maintenant ≥ 60 m/s sur l'herbe.
- **Adhérence selon le terrain** : lit `world.surface(x, z)` (`road | dirt | grass | sand | snow | ice | water`, plus alias `rock`, `gravel`, `mud`, `beach`…) — relu au plus tous les 1,2 m — et agit sur la **traction** (accélération), le **freinage**, l'**adhérence latérale** (glisse), la **vitesse maximale**, la **traînée** et l'**efficacité du braquage** ; les **pentes raides** réduisent la prise. Force de l'effet par préréglage : `realistic` 1, `arcade` 0,6, `goofy` 0,35. Mesuré (berline `realistic`, 12 s plein gaz) : route 224 km/h · terre 145 · herbe 117 · neige 97 · sable 81 ; freinage depuis 90 km/h : route 17,7 m · herbe 18,3 · neige 24,1 · sable 19,4. `v.state.surface` et `v.state.grip` sont renseignés.
- **Pas de freinage en l'air** : sans contact avec le sol, ni frein, ni frein à main, ni marche arrière, ni poussée des roues (`throttle` ignoré, le nitro reste actif) ; les feux de freinage ne s'allument pas.
- **Rotation en l'air pour les cascades** (`arcade` et `goofy`, pas `realistic`) : après 0,22 s de vol, `controls.pitch` (+1 = cabré ; par défaut −`throttle` : Z pique du nez, S fait un saut périlleux arrière), `controls.roll` (+1 = roulis à droite ; par défaut `steer`) et `controls.yaw` (vrille). L'assiette est un quaternion libre pendant le vol (aucun blocage de cardan) ; à l'atterrissage la voiture se réaligne ; si elle retombe sur le toit (`cos(tangage) × cos(roulis) < 0,3`) elle se remet sur ses roues **avec des dégâts** (choc 14). Événement **`vehicle:stunt { vehicle, flips, rolls, spins, airTime, success }`** à l'atterrissage (vol de plus de 0,5 s avec rotation ou raté) pour les points de cascade ; `v.state.airTime` et `v.state.stunt` aussi. Vitesses de rotation : arcade 4,8 / 5,6 / 2,6 rad/s, goofy 5,4 / 6,6 / 3,0.
- **Le rotor** : l'hélicoptère (`heli_police`) a maintenant un rotor principal complet (moyeu, mât, **4 pales effilées à pointes rouges**), un rotor de queue, et un **disque flou translucide** qui apparaît à vitesse de vol (`v.state.rotorSpeed` > 16) ; le rotor tourne à 38 rad/s, ralentit sur l'épave. Même rendu en lowpoly et en blocs.
- **Voiture d'évolution (Goofy)** : `createVehicle(ctx, { model: 'evolution', tier: 0 | 1 | 2 })` — **0 = La Verte** (moche : caisse bancale, portière rouillée, rustines, matelas sur le toit, pot qui pend), **1 = La Rouge** (berline sportive, bande blanche, aileron), **2 = La Jaune** (supervoiture basse et large, bandes noires, grand aileron, quatre échappements), **3 = Bolide X** (voiture finale, nom provisoire : noire à liserés bleu électrique, double aileron ; à acheter après ~5 h de jeu — c'est le jeu qui décide). `vehicleInfo('evolution').tiers` donne noms, peintures et fiches ; `v.evolve(tier)` renvoie un **nouveau** véhicule au look suivant (même état, même monde, même proportion de PV, même vue ; l'ancien est supprimé).
- **Dégâts visibles** en plus des creux : la **peinture s'érafle** (assombrie et rougie autour de chaque choc, plus large que le creux ; remise à neuf à la réparation) ; les **vitres fêlées** deviennent une mosaïque de facettes claires et sombres, visible de loin ; une **roue perdue affaisse la caisse** de son côté ; une voiture sous 30 % de PV **jette des étincelles** par-dessous en roulant ; flammes de capot et épave comme avant.
- **Modèles Quaternius** (`assets/models/vehicles-quaternius/`, CC0 — style retenu par Noé le 8 décembre, **plus de Kenney**) : en style `lowpoly`, 7 voitures ont un `.glb` : `sedan` (NormalCar1), `berline_b` (NormalCar2), `sport` (SportsCar), `coupe` (SportsCar2), `suv`, `taxi`, `police_patrol` (Cop). `await preloadVehicles(ctx, ['sedan', 'suv'] | 'all', onProgress)` les charge **une seule fois** via `ctx.loader` (`manifest.js`, format du contrat §9) ; le jeu n'est jamais bloqué : un échec laisse le modèle en code. Sans appel, `createVehicle` demande le modèle en arrière-plan : les **véhicules suivants** l'utilisent (événement `vehicles:glb`) — **pour que la voiture du joueur l'ait, appelle `preloadVehicles` à l'init**. Chaque `.glb` est « cuit » : peinture repeignable sans texture (sauf taxi et police, livrée gardée), vitres, feux, et **les 4 roues séparées du corps** (pneu + jante) pour tourner et braquer ; pièces qui partent = débris construits en code. `source: 'code'` force le modèle en code ; le style `voxel` (Arcade) n'utilise jamais les `.glb`. Triangles : 3 000 à 4 900 (niveau normal). **Ce qui manque** (camions, bus, pick-up, fourgon, ambulance, pompiers, moto, tracteur…) reste en code : voir `docs/requests/8-chef-packs-vehicules-quaternius.md`.
- **Collisions voiture contre voiture** (`collisions.js`, nouveau) : `vehicleCollisions(ctx)` — registre unique par `ctx` où **chaque véhicule créé s'inscrit seul** (sauf `parent: false` ou `collide: false`, et retiré par `dispose()`). Le jeu appelle `vehicleCollisions(ctx).update(dt)` **une fois par pas, après avoir avancé les véhicules**. Cercles le long des caisses, séparation selon les masses (le plus léger recule le plus), impulsion avec rebond, puis `a.ram(b, …)` : **les deux encaissent** selon la masse de l'autre et leur `contactDamage` (1 par défaut ; les lames et pointes à venir le font monter). Pas de choc si l'un survole l'autre (> 1,9 m d'écart) ni avec un hélicoptère en altitude. Événement `vehicle:collision { a, b, relSpeed, point }`. Mesuré : berline à 60 m/s contre camion → berline 81/180 PV, camion 375/396.
- **Destruction = explosion qui touche les voisins** : à 0 PV (ou `explode()`), explosion puis **souffle** (`splash`) : jusqu'à 7 m (×puissance), impulsion 24 m/s au centre, voisines repoussées et blessées ; une voisine achevée explose à son tour (réaction en chaîne). Événement `vehicle:destroyed`.
- **Casse et réparation du joueur** : `v.condition()` → `{ hp, maxHp, hp01, dent, wheelsLost, partsLost[], glass, burning, burn, destroyed }` ; `v.repairCost(prix?)` (défaut : 2 / PV, 80 / roue, 40 / pièce, 30 la vitre, jusqu'à 60 pour la tôle) ; `v.fix('wheels' | 'parts' | 'glass' | 'paint' | 'dents' | 'fire' | 'all')` répare **une partie à la fois** (capot, portes, pare-chocs, rétros reviennent ; roues, affaissement, vitres, éraflures, creux, feu), `v.repair(n)` rend des PV, `v.fix('all')` remet à neuf.
- **Armes montées** (`weapons.js`, nouveau) : `v.mountWeapon(type, { level: 1..5, slot })` avec `type` ∈ **`mitrailleuse`** (toit, tourelle), **`roquettes`** (capot, deux caissons, salves, guidage doux dès le niveau 3), **`canon`** (arrière, tourelle, obus à l'arc : l'élévation est calculée pour la portée, cible la plus proche devant ou `aimRange`), **`lames`** (disques à scie devant les roues avant, qui tournent) et **`pointes`** (barre à pointes devant). `v.weapon(type)`, `v.unmountWeapon(type)`, `v.upgradeWeapon(type)` (renvoie le niveau), `v.fire(type)`, `v.rearm()`. **Commandes de `v.step`** : `fire` (mitrailleuse), `fire2` (roquettes), `fire3` (canon), `reload`, `aim` (angle monde des tourelles, comme le char), `aimRange`, `aimPitch`. Chaque arme a : `level`, `ammo`/`mag`, `reloading` (rechargement automatique à vide), `stats` (fiche du niveau), `upgradeCost()` (prix indicatif de la montée, le jeu décide). **Niveaux** (`WEAPON_STATS`) : mitrailleuse 3 → 13 PV par balle, 9 → 18 coups/s, chargeur 100 → 400, dispersion 3,2° → 1,1° ; roquettes 38 → 112 PV, souffle 4 → 5,8 m, salves 2 → 8, chargeur 4 → 20 ; canon 90 → 260 PV, souffle 5 → 7,5 m, chargeur 6 → 16 ; lames ×1,5 → ×3,2 et pointes ×1,6 → ×3,8 sur les **dégâts de bélier** (pointes pour un choc de face, lames pour un choc de flanc, via `ram`). Les modèles grossissent avec le niveau (canons de mitrailleuse 1 → 3, tubes de roquettes, canon plus long, disques et pointes plus grands). **Projectiles** : un seul `InstancedMesh` par `ctx` (256 au plus) ; touchent le sol (`groundAt`), les obstacles (`blocked`), les véhicules (sauf le tireur) et les cibles déclarées par le jeu : `weaponSystem(ctx).addTargets(() => [{ x, y, z, r, h, hurt(hp, info), ref }])` (piétons, créatures). Les dégâts sont en points de vie du module (`v.hurt(hp, info)`, nouveau : creux visible + PV, explosion à 0). Événements `weapon:fire`, `weapon:hit`, `weapon:kill`, `weapon:reload`, `weapon:empty`, `vehicle:hurt`. Les projectiles avancent dans `vehicleCollisions(ctx).update(dt)` **ou** dans `v.step` d'un véhicule armé (une seule avance par image grâce à `ctx.time.now`). Coût : 1 à 4 appels de rendu par arme.
- **Camions** : roues qui dépassent de la caisse (elles étaient cachées dans le camion et dans les pompiers) ; faces confondues séparées automatiquement (scintillement des vitres et des bandes) ; vitres de la citerne et des pompiers corrigées. **Roues en blocs** à 8 pans (fini les dalles noires), **nouveau kart** et **nouvelle moto**.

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
- `v.hp` / `v.maxHp` (`(20 + 40 × life) × hpMul du préréglage × durability`) ; `v.invulnerable`, `v.damageScale` (réglables par le jeu) ; la protection de la fiche réduit la perte. **La déformation est cosmétique** ; seuls `hp` bas (< 35 % : jusqu'à −28 % de puissance) et les roues perdues (−12 % chacune + le véhicule tire de côté) changent la conduite.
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

## Vue intérieure des `.glb`
La coque d'un `.glb` n'a qu'une face. `interior.js` ajoute une doublure (mêmes sommets, face arrière, donc déformée avec la voiture ; `paint`, ou `fixed` sans les vitres pour taxi et police), un tableau de bord et un plancher. Les yeux sont à mi-hauteur des vitres (`glb.js`, `interior.eye`).

## Ombre
Voitures, camions et bus : deux blocs invisibles (`shadow-proxy`, un maillage, 24 triangles) projettent l'ombre, et `paint`, `fixed`, `lamp` n'en projettent plus. Coupée à plus de 125 m et en vue intérieure. `spec.shadowProxy: false` rend l'ancienne ombre. Motos, chars, hélicos : inchangés.

## Panne (`spec.breakdown: true`)
À 0 PV la voiture n'explose pas : `v.broken = true`, moteur, nitro, saut et vol coupés, freinage jusqu'à l'arrêt, capot arraché, vitres fêlées, petit feu. Événement `vehicle:broken` `{vehicle}`. `v.repair()` la remet en route ; `v.condition().broken` donne l'état. Les tôles marquent dès un choc de 2,8 (4,5 sans l'option), creux ×1,5. `v.explode()` appelé directement explose toujours.

## Armes clés en main (`arsenal.js`)
`createArsenal(ctx, { targets: () => [véhicules], level })` puis `arsenal.update(dt, véhicule, { enabled, fire, next })` à chaque image : cycle rien → mitrailleuse → roquettes → canon, affichage des munitions, `dispose()`. Branchement dans Libre : `docs/requests/8-13-armes-libre.patch`.

## Bus et ambulance (`assets/bibliotheque/transports/`)
Entrées `transports` de `GLB_ENTRIES` (`yaw`, `size`, `tire`, `paint`, `glassOut`), mailles 2,2 fois plus grosses. Bus 7,4 × 2,5 × 3 m, repeint ; ambulance 4,9 × 2,2 × 2,5 m, livrée fixe. Le taxi de la bibliothèque n'est pas utilisé (tout jaune, sièges compris). Car scolaire (`SchoolBus`) : variante d'apparence du bus (`spec.variant: 'scolaire'`), tirée au sort pour 30 % des bus créés en `detail: 'low'` (trafic) ; absente du catalogue et des garages.

## Carrosserie légère
Tant qu'un véhicule est intact, `lite-paint` / `lite-fixed` (forme d'origine, non découpée, géométrie partagée par gabarit) remplacent les maillages fins ; bascule au premier choc, vitre fêlée, pièce arrachée ou brûlure, retour après réparation complète. `spec.lite: false` pour s'en passer. Tout code qui modifie directement `paint`/`fixed` d'un véhicule intact doit passer par ces mêmes états.

## Compteurs et sièges (`interior.js`)
Vitesse (|vitesse| / `maxRoad`) et état (PV / PV max, témoin vert, orange, rouge). Si `v.invulnerable` (le jeu compte les PV lui-même), le cadran d'état est masqué. `interior.update(…, speed01, state01)` est appelé par `v.update` : rien à faire côté jeu.

## Pneus crevés et portières accrochées
Choc de 10 à 22 près d'une roue : parfois un pneu crevé (`v.wheelsFlat`, roue écrasée, traction `v.pull` du même côté, `perfK` × 0,95). Choc de 8 à 18 près d'une portière : elle peut rester accrochée et battre ; le choc suivant l'arrache. `v.condition().wheelsFlat` ; `v.fix('wheels')`, `v.fix('parts')` et `v.repair()` réparent. Une roue perdue fait maintenant vraiment tirer la voiture (la ligne était commentée par erreur).

## Version figée pour un trafic maison
`staticVehicle(ctx, id, hex)` (`glb.js`) : forme d'origine d'un `.glb` (carrosserie, feux, roues), ou `null` tant qu'il charge. Utilisée par `games/goofy/traffic/` pour les citadines, sportives, taxis, bus, cars scolaires et ambulances, avec retour aux boîtes au-delà de 60 m (`THREE.LOD`). La police, les pick-up, camionnettes et camions gardent les boîtes. Petits chocs dans Chaos Road (`traffic.js`, `BUMP_MAX = 12` m/s d'écart) : en dessous, la voiture est repoussée, cabossée, vitres d'une teinte fêlée, et s'arrête 1,8 s ; au-dessus, elle explose comme avant. Le joueur ne subit rien.

## Loi de vol
Décollage et adhérence : loi unique de `common/stunts/AGENT.md` (débattement `travel`, 0,12 m par défaut). Gravité : `realistic` et `explore` 14, `arcade` 30, `goofy` 32. Dégâts d'atterrissage à partir de 10 m/s d'arrivée relative au sol (`impulse = 2 + (landed − 10) × 0,7`).
`explore` : conduite vive en monde ouvert (68 m/s sur route, sans nitro, `dmgMul` 0,5, PV ×2).

## Catalogue (39 modèles : 13 de la route + 15 originaux voxel + 2 réservés aux `.glb` (`berline_b`, `coupe`) + la voiture d'évolution)
Fiche : moteur/protection/vie (1 à 5) · PV (préréglage `arcade`) · longueur×largeur×hauteur (m) · triangles par niveau de détail (haut / normal / bas, modèle en code) · appels de rendu. Plafond de la mission : ≤ 20 000 triangles — tenu à **18 000** même au niveau haut ; les `.glb` Quaternius font 3 000 à 4 900 triangles.

| id | nom | rareté | genre | moteur/prot./vie | PV | taille (m) | triangles haut/normal/bas | appels |
|---|---|---|---|---|---|---|---|---|
| `compact` | Citadine | common | car | 2/2/2 | 180 | 3.9×2.1×1.5 | 17.6 k / 7.7 k / 3.5 k | 7 |
| `sedan` | Berline | common | car | 3/2/2 | 180 | 4.2×2.2×1.5 | 14.5 k / 7 k / 3.8 k | 7 |
| `taxi` | Taxi | common | car | 3/2/3 | 252 | 4.2×2.2×1.6 | 15 k / 7.3 k / 4.1 k | 7 |
| `sport` | Sportive | rare | car | 5/1/1 | 108 | 4.1×2.3×1.4 | 14.3 k / 9 k / 3.7 k | 7 |
| `suv` | SUV | rare | car | 3/4/4 | 324 | 4.5×2.3×1.8 | 17.3 k / 7.6 k / 3.5 k | 7 |
| `pickup` | Pick-up | common | car | 3/3/3 | 252 | 4.7×2.2×1.7 | 15.7 k / 9.5 k / 3.9 k | 7 |
| `van` | Fourgonnette | common | car | 2/2/3 | 252 | 4.5×2.3×1.9 | 16.4 k / 7.6 k / 4.4 k | 7 |
| `ambulance` | Ambulance | rare | car | 3/3/4 | 324 | 4.5×2.3×2.0 | 12.9 k / 9.1 k / 3.9 k | 7 |
| `truck` | Camion | rare | car | 2/4/5 | 396 | 9.4×2.5×3.6 | 5.9 k / 2.6 k / 1.4 k | 9 |
| `bus` | Bus | epic | car | 1/5/5 | 396 | 9.2×2.5×2.8 | 16.5 k / 6 k / 3 k | 7 |
| `police_patrol` | Patrouille | common | car | 3/3/3 | 252 | 4.2×2.2×1.5 | 15.8 k / 7.9 k / 4.2 k | 7 |
| `police_interceptor` | Intercepteur | epic | car | 5/3/2 | 180 | 4.1×2.3×1.4 | 15.6 k / 7.7 k / 3.9 k | 7 |
| `police_swat` | Fourgon d’intervention | legendary | car | 3/5/5 | 396 | 4.5×2.3×2.0 | 14.7 k / 8.9 k / 4.4 k | 7 |
| `heli_police` | Hélico Faucon | legendary | heli (voxel) | 5/2/3 | 252 | 7.0×1.9×3.0 | 2.1 k / 1.6 k / 0.6 k | 7 |
| `char` | Char Mastodonte | legendary | tank (voxel) | 1/5/5 | 396 | 5.8×4.0×1.6 | 13.9 k / 5 k / 3 k | 4 |
| `camion_militaire` | Camion Convoi | epic | car (voxel) | 2/4/4 | 324 | 8.0×2.3×3.0 | 6.5 k / 2.9 k / 1.2 k | 9 |
| `buggy` | Buggy des Dunes | rare | car (voxel) | 4/1/2 | 180 | 3.9×1.6×1.8 | 3.2 k / 1.6 k / 0.9 k | 7 |
| `moto` | Moto Furtive | common | car (voxel) | 4/1/1 | 108 | 3.0×0.9×2.2 | 1.3 k / 0.7 k / 0.3 k | 5 |
| `tracteur` | Tracteur Costaud | common | car (voxel) | 1/3/4 | 324 | 5.0×2.1×2.8 | 3.5 k / 2.2 k / 0.8 k | 7 |
| `bulldozer` | Bouteur Rasoir | epic | tank (voxel) | 2/5/5 | 396 | 6.2×3.4×2.8 | 4.4 k / 2.5 k / 1.2 k | 3 |
| `camion_pompiers` | Camion Lance-Flammes | epic | car (voxel) | 2/4/5 | 396 | 8.4×2.5×2.7 | 7.9 k / 4.4 k / 1.9 k | 9 |
| `citerne` | Citerne Bonbonne | rare | car (voxel) | 2/3/4 | 324 | 8.8×2.3×3.1 | 7.4 k / 3.6 k / 1.4 k | 9 |
| `limousine` | Limousine Gala | epic | car (voxel) | 3/3/3 | 252 | 6.7×2.2×1.5 | 11.3 k / 7.2 k / 2.5 k | 7 |
| `monster` | Monstre Écrase-Tout | legendary | car (voxel) | 4/4/5 | 396 | 6.0×2.2×3.2 | 9.4 k / 5.1 k / 1.8 k | 7 |
| `kart` | Kart Moustique | common | car (voxel) | 2/1/1 | 108 | 2.7×1.3×1.7 | 2.1 k / 1.4 k / 0.6 k | 7 |
| `blinde` | Blindé Rempart | epic | car (voxel) | 2/5/5 | 396 | 7.7×2.6×2.8 | 6.9 k / 2.4 k / 1.2 k | 9 |
| `bolide` | Bolide Éclair | legendary | car (voxel) | 5/1/1 | 108 | 4.9×1.9×1.2 | 2.6 k / 1.6 k / 0.7 k | 7 |
| `glacier` | Camion à Glaces | rare | car (voxel) | 1/2/3 | 252 | 5.0×2.6×3.8 | 10.1 k / 8.7 k / 2.7 k | 7 |
| `suv_luxe` | SUV de luxe | epic | car | 4/4/4 | 324 | 4.5×2.3×1.8 | 17.3 k / 7.6 k / 3.5 k | 7 |
| `livraison` | Camion de livraison | common | car | 2/3/3 | 252 | 4.5×2.3×1.9 | 16.4 k / 7.6 k / 4.4 k | 7 |
| `plateau` | Camionnette plateau | common | car | 2/3/3 | 252 | 4.7×2.2×1.7 | 15.7 k / 9.5 k / 3.9 k | 7 |
| `camion_ordures` | Camion-poubelle | rare | car | 2/4/5 | 396 | 9.4×2.5×3.6 | 5.9 k / 2.6 k / 1.4 k | 9 |
| `bolide_futur` | Bolide du futur | legendary | car | 5/1/1 | 108 | 4.1×2.3×1.4 | 14.3 k / 9 k / 3.7 k | 7 |
| `tracteur_police` | Tracteur de la police | rare | car | 1/3/4 | 324 | 4.2×2.2×1.5 | 15.8 k / 7.9 k / 4.2 k | 7 |
| `berline_b` | Berline familiale | common | car | 3/2/2 | 180 | 4.2×2.2×1.5 | 14.5 k / 7 k / 3.8 k | 7 |
| `berline_c` | Berline classique | common | car | 3/2/2 | 180 | 4.2×2.2×1.5 | 14.5 k / 7 k / 3.8 k | 7 |
| `coupe` | Coupé | rare | car | 4/1/2 | 180 | 4.1×2.3×1.4 | 14.3 k / 9 k / 3.7 k | 7 |
| `sport_b` | Sportive orange | rare | car | 5/1/1 | 108 | 4.1×2.3×1.4 | 14.3 k / 9 k / 3.7 k | 7 |
| `evolution` | Voiture d’évolution | common | car | 5/2/3 | 180 | 3.9×2.2×2.0 | 13.8 k / 8.7 k / 3.3 k | 7 |
Les silhouettes sont **originales** (aucun nom ni dessin repris du jeu de référence). Les modèles en code servent de secours aux `.glb` ; `manifest.js` reste vide (les `.glb` passent par `ctx.loader`, voir `preloadVehicles`).

## Coût d'un véhicule
Un véhicule = 3 maillages fusionnés + 2 à 6 roues (+ pièces mobiles) = **7 appels de rendu** pour une voiture (5 pour l'hélicoptère, 4 pour le char), 1 matériau par couleur de carrosserie (cache partagé), géométries de roues et gabarits partagés. Hors du champ de la caméra : le jeu doit cacher ou retirer le véhicule (`group.visible`, `dispose()`). Les roues ne sont pas dessinées au-delà de 70 m, l'ombre s'éteint à 125 m. Le trafic utilise `detail: 'low'`.

## Fichiers
`index.js` (API) · `vehicle.js` (assemblage, pas de simulation, feux, vues) · `physics.js` (préréglages, conduite, collisions, hélico) · `damage.js` (PV, détachement, roues, flammes, explosion, épave) · `deform.js` (déformation) · `build.js` (gabarits : profils, voxélisation, couches, roues, pièces) · `geo.js` (outils de géométrie) · `catalog.js` / `catalog-voxel.js` / `catalog-glb.js` / `catalog-evo.js` (les fiches), `glb.js` (cuisson et chargement des `.glb`), `manifest.js` (contrat §9) · `materials.js` · `interior.js` (habitacle, sapin) · `traffic.js` · `manifest.js` · `demo/` (garage jouable : `?model=sport&style=voxel`).

## Non essayé / à surveiller
Aucune carte graphique ni navigateur réels pendant la mission : vérifié sous Node avec le vrai Three r128 (géométries, physique, dégâts, événements, démo avec faux navigateur) et par rendu logiciel des images d'aperçu. Le **rendu GPU** réel (ombres, halos, flammes dans le shader) et la **fluidité sur le Mac de Noé** ne sont pas mesurés.

## Autres exports de `index.js`
- Constantes : `MODEL_IDS` (tous les modèles), `REGULAR_IDS` (véhicules ordinaires), `ORIGINAL_IDS` (originaux en voxels), `WEAPON_TYPES` (les cinq armes), `DEFAULT_SLOT` (emplacement de chaque arme : toit, capot, arrière, flancs, avant), `PRESETS` (réglages de physique `arcade`, `realistic`, `explore`, `goofy`).
