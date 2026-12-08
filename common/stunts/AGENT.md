# Mission 12 — Cascades (`common/stunts/`) — état : v1.1 (réglages fins Libre/Goofy, aide au placement des rampes, affichage argent et combo)

Propriétaire : mission 12. API publique = `index.js`. **Aucun son, aucun fichier à charger, aucun réseau, aucun CDN.** Indépendant des jeux : Libre, Goofy et Arcade branchent le même module avec leur préréglage. Dépend de `common/vehicles` (état du véhicule) et de `common/ui` (HUD, pictogrammes, billets).

## En 30 secondes
```js
import { createStuntTracker, createAirControl, createStuntHud } from '../../common/stunts/index.js';

const tracker = createStuntTracker(vehicle, { config: 'goofy', events: ctx.events });   // 'libre' | 'goofy' | 'arcade' | { preset, …réglages }
const air = createAirControl(vehicle, { config: 'goofy' });      // facultatif : fait tourner la caisse en l'air (voir « Rotations »)
const hud = createStuntHud(ctx, tracker);                        // compteur de longueur de saut, tricks, gain

tracker.on('money', ({ amount }) => { save.cash += amount; ctx.ui.hud.set('cash', save.cash); });   // le jeu encaisse
// à chaque pas, dans cet ordre :
vehicle.step(dt, air.filter(controls));
air.update(dt, controls);
tracker.update(dt);
```
`events: ctx.events` : le tracker suit tout seul `world:rebase` (origine flottante) et relaie ses événements en `stunts:jump`, `stunts:land`… Sans lui, appeler `tracker.rebase(dx, dz)` à côté de `vehicle.rebase`.

## Ce que le tracker lit
Seulement `vehicle.state` : `x z` (obligatoires), `y`, `onGround`, `alt`, `vy`, `vx vz`, `speed`, `flying` ; et `vehicle.group.quaternion` pour l'orientation (repli : angles `pitch/yaw/roll` de `state`). Sol : `opts.groundAt` ou `vehicle.world.groundAt` si `onGround`/`alt` manquent. Surface : `opts.surfaceAt` ou `vehicle.world.surface`.
Ignorés : vol de Goofy (`state.flying`), hélicoptère (`vehicle.kind === 'heli'`), épave (`vehicle.destroyed`).

## Événements (`tracker.on(nom, fn)` → fonction qui désabonne)
| Événement | Quand | Charge utile |
|---|---|---|
| `jump` | décollage confirmé (0,18 s en l'air : une bosse ne compte pas) | `{ x, z, y, speed, vy }` |
| `trick` | trick validé en l'air (`pending: true`) ou au sol (deux roues, atterrissage parfait) | `{ type, name, label, count, degrees, dir, points, total, combo, pending, money? }` |
| `land` | atterrissage d'un saut confirmé | `{ distance, airTime, height, impact, tilt, clean, bail, perfect, counted, tricks[], trickPoints, combo, comboMult, farm, jumpMoney, trickMoney, money, record{distance,airTime,height,trickScore}, from, x, z }` |
| `distance` | tous les `distance.step` mètres de route | `{ delta, road, all, money }` |
| `money` | chaque versement (**c'est lui que le jeu branche sur son argent**) | `{ amount, source: 'jump'\|'trick'\|'distance', total }` |

`distance` du saut = distance à vol d'oiseau décollage → atterrissage (mètres). Il rapporte s'il fait ≥ `jump.minDistance` ET ≥ `jump.minAirTime`.
`tracker.update(dt)` renvoie l'argent versé pendant ce pas ; `tracker.lastJump` = charge utile du dernier `land` (`distance` = longueur, `airTime` = temps en l'air, `tricks[]`, `money`). Un jeu qui n'a que l'état du véhicule peut passer `{ state, group }`.
`tracker.stats` : `jumps bails bestJump bestAirTime bestHeight bestTrickScore tricks trickPoints distanceRoad distanceAll money{jump,trick,distance,total}` (le jeu peut les sauvegarder). `tracker.state` : instantané en direct (`airborne confirmed airTime distance height maxHeight tilt rotation{pitch,roll,yaw} clock`). Autres : `observe(fn)`, `setEnabled`, `setMultiplier(x)` (boutique, niveau…), `flushDistance()`, `reset()` (après une téléportation voulue), `rebase`, `dispose`.

## Tricks
Angles cumulés **depuis le décollage, dans le repère du véhicule** (indépendant de l'ordre d'Euler de `vehicle.js`). Points par tour dans `config.tricks.points`.
| Type | Condition | Libellé |
|---|---|---|
| `barrelRoll` | tour complet de roulis (≥ ≈ 317°) | Tonneau (×2…) |
| `backflip` / `frontflip` | tour complet nez par-dessus queue / l'inverse | Saut en arrière / en avant |
| `spin` | par demi-tour de lacet (≥ ≈ 151°) | Vrille 180° / 360°… |
| `twoWheels` | inclinaison latérale 28–82° tenue 0,45 s à > 6 m/s (au sol, typiquement après la réception) | Deux roues |
| `perfectLanding` | réception à plat (< 10°), sans choc (< 8 m/s), sur un vrai saut | Atterrissage parfait |
Réglages fins par jeu (`config.js`, tout est surchargeable) :
| | Libre (réaliste) | Goofy (fun) | Arcade |
|---|---|---|---|
| Rotation en l'air (rad/s : salto / tonneau / vrille) · réactivité | 3,6 / 4,0 / 3,0 · 7 (voiture lourde) | 7,5 / 8,5 / 6,5 · 14 (vive) | 5 / 5,5 / 4 · 9 |
| Tolérance pour valider un tour (flip / roll / spin, rad) | 0,6 / 0,6 / 0,4 | 0,95 / 0,95 / 0,8 | 0,75 / 0,75 / 0,5 |
| Temps en l'air pour un salto · tonneau · vrille 180° (réaction du joueur 0,3 s en plus) | 1,7 s · 1,6 s · 1,1 s | 0,8 s · 0,7 s · 0,4 s | 1,2 s · 1,1 s · 0,8 s |
| Combo (par type de trick de plus) · 2e tour du même trick | +35 % · +15 % | +75 % · +50 % | +50 % · +25 % |
| Raté si incliné de plus de… · points gardés | 80° · 10 % | 100° · 60 % | 80° · 0 % |
| Deux roues (inclinaison, durée tenue, vitesse mini) | 30–80° · 0,6 s · 10 m/s | 25–88° · 0,35 s · 6 m/s | 28–82° · 0,45 s · 6 m/s |
| Maintien de la caisse inclinée après une réception sur deux roues | 1,0 s | 1,3 s | 0,9 s |
Libre garde `bailTilt` 80 / `perfectTilt` 10 / `perfectImpact` 8 comme valeurs de base, car `games/libre/drive/car.js` les relève à l'exécution avec les amortisseurs. Points de base par tour (vrille : par demi-tour) : Libre tonneau 200, salto 260, vrille 120, deux roues 100, parfait 30 ; Goofy et Arcade 250 / 300 / 150 / 120 / 40.
Enchaînement : le bonus de combo s'applique aux types de rotation différents faits dans le même saut. **Raté** : les points de tricks tombent à `landing.bailKeep` ; le jeu décide des dégâts avec `land.bail` (la démo appelle `vehicle.damage`).

## Rotations en l'air : à connaître
**La physique de `common/vehicles` ne retourne jamais la caisse** (tangage et roulis suivent le sol et la trajectoire, bornés à ±0,6 rad ; le lacet est amorti ×0,25 en l'air). Sans aide, seuls les sauts « à plat » existent. `createAirControl` est donc fourni : purement visuel (la trajectoire ne change pas), il compose une rotation de cascade avec l'orientation que `vehicle.step` vient de poser.
- En l'air : **S** saut en arrière · **Q/D** tonneau · **Espace + Q/D** vrille · **Espace + Z** saut en avant. **Z seul ne fait rien** (on garde l'accélérateur en sautant sans partir en salto) ; petit braquage ignoré (`air.steerDeadzone`). Autres touches : `controls.trick = { pitch, roll, yaw }` (−1..1).
- Il faut du temps en l'air, qui dépend du jeu (tableau des tricks) : prévoir les rampes avec `planRamp` (section « Placer une rampe »).
- À la réception : sur deux roues, la caisse reste inclinée 0,9 s puis se redresse ; sur le toit/nez (raté), 0,45 s puis elle se redresse.
- `air.filter(controls)` : la physique freine et accélère aussi en l'air (**S freine même sans contact**) ; en cascade `filter` met accélérateur, frein, frein à main et braquage à zéro pour `vehicle.step`. Sans `filter`, un saut en arrière raccourcit le saut.
- Ordre : `vehicle.step` → `air.update` → `tracker.update` (le tracker lit l'orientation que l'aide vient de poser).
Désactiver l'aide : `config.air.enabled = false` ou `air.setEnabled(false)` ; le tracker marche tout de même (vrilles lentes, deux roues sur pente).

## Distance de route
`distance.mode` : `'auto'` (défaut) = seulement la route **si le monde fournit `surface(x, z)`** (compte `surfaces: ['road']`), sinon tout le sol ; `'road'` / `'all'` pour forcer. Compte seulement les images au sol, **pas la marche arrière** (`countReverse`), jamais sur un saut. Le monde de Libre/Goofy doit donc répondre `'road'` sur la route et autre chose ailleurs (`'dirt'`, `'grass'`, `'snow'`…). Téléportation (écart > 8 m + 4× la vitesse par image) : saut abandonné, aucune distance comptée.

## Argent (`config.money`, fonctions pures dans `money.js`)
- Saut : `distance^jumpExponent × jumpPerMeter + airTime × airPerSecond + hauteur × heightPerMeter` (un saut deux fois plus long rapporte plus du double).
- Tricks : `points × (1 + comboStep × (types − 1)) × trickPerPoint`.
- Route : `mètres × roadPerMeter` (fractions conservées), versée tous les `step` mètres.
- Anti-bourrinage : un saut qui suit un autre de moins de `jump.farmWindow` s rapporte ×`farmDecay` de plus à chaque fois (plancher `farmFloor`) ; `distance.capPerMinute` plafonne l'argent de route (Arcade : 60/min).
- Multiplicateur : `money.multiplier` (config) × `tracker.setMultiplier()` (exécution).
| Préréglage | Route | Saut de 68 m (1,3 s, +2,5 m) | + un saut en arrière | 1 min de route à 200 km/h |
|---|---|---|---|---|
| `libre` | 1 $ / 30 m | ≈ 41 $ | + 26 $ | ≈ 110 $ |
| `goofy` | 0,08 $/m | ≈ 405 $ | + 270 $ | ≈ 260 $ |
| `arcade` | 0,012 $/m (plafond 60 $/min) | ≈ 72 $ | + 75 $ | ≈ 40 $ |
Libre est calé sur ce que le jeu calculait déjà (`docs/requests/5-9-argent-et-sauts.md` : 1 $ tous les 30 m, ≈ 0,6 $/m de saut, saut compté au-delà de 0,7 s) ; l'argent de Libre sert à améliorer la voiture. Goofy est à l'échelle de ses boss (400–800 $) et de ses véhicules (500 à 46 000 $).
**Chiffres de première passe** : à régler avec Noé pour l'équilibre de chaque jeu (surtout Goofy, dont la progression en dépend). Tout se change : `createStuntTracker(v, { config: { preset: 'arcade', money: { jumpPerMeter: 2 } } })`.

## Affichage (`createStuntHud`)
De haut en bas : étiquettes `rw-tag` (« Saut », palier « Grand saut » 40 m / « Saut énorme » 80 m / « Saut légendaire » 140 m en couleurs de rareté, puis « Record », « Parfait » ou « Raté ») ; **compteur de longueur de saut** en direct (`rw-num`, unité `m`) ; **gain** : pendant le vol « ≈ +$1 411 » (ce qu'on gagnerait en se posant proprement maintenant), à l'atterrissage le vrai gain qui **monte** jusqu'à sa valeur en 0,6 s (`hud.countTime`) ; une ligne de détail « saut $1 009 · tricks $709 » quand les deux existent, et « enchaîné ×0,7 » quand l'anti-bourrinage réduit le saut ; **pastille de combo** dès deux types de tricks différents dans le même saut : « Combo ×1,75 · +450 pts » (elle rebondit à chaque palier, devient rouge « Combo perdu » sur un raté) ; **pastilles de tricks** (4 au plus ; un trick qui progresse met sa pastille à jour, elles restent en vol jusqu'à la réception). Les montants sont écrits avec des espaces (« 12 345 »), les décimales avec une virgule. Se fige 2,8 s après l'atterrissage. Options : `position: 'top'|'left'|'right'`, `banknotes: true` (billets `ui.banknote`, à n'activer que si le jeu n'en lance pas déjà), `parent` ; réglages `config.hud` (`holdTime trickTime countTime estimate unit tiers`). `hud.setVisible(false)` pour le mode photo ; `hud.destroy()`.
Intégration : lit `ctx.ui` (créé par le noyau), s'abonne au tracker (le jeu n'appelle que `tracker.update`), pose `stunts.css` tout seul (à mettre dans le précache : `chef`). Couleur = `--rw-accent` du thème du jeu. Durées en temps de jeu : rien ne tourne en pause. DOM écrit seulement si la valeur change.

## Placer une rampe (`planRamp`, `createRampGuide`)
Pour poser une rampe sans tâtonner : calcul balistique (`ramps.js`, sans THREE, utilisable sous Node ou dans un éditeur de monde) et repère 3D (`guide.js`).
```js
import { planRamp, describePlan, createRampGuide } from '../../common/stunts/index.js';
// « à 200 km/h, quelle rampe pour un salto arrière en Goofy ? »  (autres objectifs : distance, airTime, tricks: [...], slope)
const plan = planRamp({ speed: 55, trick: 'backflip', vehicle, config: 'goofy', length: 14 });
console.log(describePlan(plan));   // « 14 m de long × 4,6 m de haut (18°) à 198 km/h : 73 m, 1,4 s en l'air, sommet +5,2 m · tricks possibles : … »
const guide = createRampGuide(ctx); guide.set(plan, { x, y: hauteurDuBoutDeLaRampe, z, yaw: 0, width: 10 });   // trajectoire + case d'atterrissage + contour
```
`plan` : `slope angleDeg length height vy airTime distance apexAboveLip impactVy landingAngleDeg hardLanding landing{slope,startAt} tricks{spin180,spin360,backflip,frontflip,barrelRoll → {need, ok}} runUp{distance,time,topSpeed,reachable} warnings[]`. `landingRise` (sol de réception plus haut/bas que le pied), `margin` (1,25), `reaction` (0,3 s) se règlent. `trajectoryPoints(plan)`, `trickAirTime(trick, config)`, `runUpDistance(vehicle.P, vitesse)` existent aussi.
Modèle (celui de `physics.js`) : montée de rampe `vy = pente × vitesse` plafonnée à **40 m/s** (au-delà : avertissement), gravité arcade 30 / realistic 24 / goofy 32 (copie : à resynchroniser si l'Agent 8 les change), traînée de 3 %/s en l'air, élan par `v' = a (1 − v/vmax) − drag·v`. Distance = du bout de la rampe au point de réception, comme le tracker.
**Vérifié** sur la vraie physique (démo, 24 sauts automatiques : 8 scénarios × 3 jeux) : distance mesurée à 1–4 % de la prévision. Conseils : en Libre un salto demande une rampe d'environ 22 m × 10 m à 200 km/h ; en Goofy 14 m × 4,6 m suffit.
Démo : `?view=side&guide=1` (profil), `G` repère, `+` / `−` hauteur de la rampe courante, panneau « prévu / mesuré ».

## Consommation
Aucune allocation par pas dans le tracker et l'aide (quaternions sur des objets réutilisés) ; `surface()` interrogée 10 fois par seconde au plus ; HUD : ≈ 12 éléments DOM, écriture seulement sur changement, aucun appel de rendu 3D, aucun `requestAnimationFrame` ni minuteur. Le module ne touche ni au rendu ni à `localStorage` (le jeu sauvegarde `tracker.stats` s'il le veut).

## Fichiers
`index.js` (API) · `tracker.js` (sauts, tricks, distance, argent) · `air.js` (aide en l'air) · `hud.js` + `stunts.css` (affichage) · `config.js` (réglages et préréglages) · `money.js` (calcul de l'argent) · `ramps.js` (aide au placement des rampes) · `guide.js` (repère 3D) · `quat.js` (quaternions sans THREE) · `demo/` (piste d'essai jouable : `demo/index.html?game=goofy`, `?auto=all` pilote automatique ou le nom d'une cascade, `?view=side`, `?guide=1`, `?panel=0`, `?banknotes=0`) · `demo/screens/` (captures).

## Pièges
- Appeler `tracker.update` **après** `vehicle.step` et `air.update`, une fois par pas (`dt` constant 1/60).
- Après un `v.reset()` / `v.place()` voulu : `tracker.reset()` et `air.reset()`.
- Recentrage de l'origine flottante : passer `events: ctx.events` (ou `tracker.rebase`), sinon un saut en cours est abandonné.
- `state.rotor` existe sur **tous** les véhicules (pas seulement l'hélico) : l'hélico se reconnaît à `vehicle.kind === 'heli'`.
- `state.landed` n'est pas remis à zéro par la physique : le tracker calcule son propre choc.
- `vehicle.js` pose `rotation.set(pitch, yaw, roll)` en ordre XYZ : le tangage tourne autour de l'axe X du **monde**. Le tracker lit le quaternion réel, donc n'en souffre pas, mais les angles `state.pitch/roll` ne sont pas ceux de la caisse.
