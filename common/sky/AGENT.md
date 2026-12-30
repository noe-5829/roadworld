# Mission 3 — Ciel et météo (`common/sky/`) · mode d'emploi et mesures

Mission d'origine : `MISSION.md` du zip ; contrat : `docs/CONTRACT.md` §6. Ce fichier documente ce qui existe.

## Utilisation
```js
import { createSky } from '../../common/sky/index.js';
sky = createSky(ctx, { style: 'realistic' /* ou 'flat' (Arcade) */, startHour: 9, weather: 'partly' });
// à chaque pas de jeu :
sky.update(dt);
sky.follow(player.position);   // position (scène) du joueur : la lumière, les ombres et la pluie le suivent
```
Sans `follow()`, le ciel suit tout seul la caméra, ou le point qu'elle regarde au sol quand elle regarde vers le bas (vue de dessus/isométrique) : `autoFollow:false` pour l'empêcher.
**Les matériaux du décor doivent réagir à la lumière** (`MeshLambertMaterial` ou plus) ; `castShadow` / `receiveShadow` sont à régler par le jeu sur ses objets.

## Options de `createSky`
`style` · `dayLengthSec` (600) · `startHour` (10) · `plan` · `weather` (`'partly'`) · `weatherAuto` (`true` ou `{minSec,maxSec,snow}`) · `weatherSeed` · `precipitation` (`false` : ni pluie ni neige ni éclair) ·
`stars` · `clouds` · `cloudCover` (0–1, force la couverture de départ) · `shadows` · `shadowsHalfRate` · `fog` / `fogRange` (le module crée le brouillard s'il n'y en a pas ; `fogRange:false` pour garder near/far du jeu) ·
`sunAzimuth` (radians : tourne la trajectoire du soleil ; Z− = devant) · `moonPhase` (0 nouvelle, 1 pleine, 0,8) · `sunIntensity` · `hemiIntensity` · `nightLevel` · `cloudQuality` (0–3) · `autoFollow` · `toneMapped` (`false` = couleurs du ciel exactes même si le rendu a un tone mapping).

## Retour (ajouts rétro-compatibles au contrat)
Contrat : `group sun hemi sunDir daylight hour setTime update follow dispose`. Ajouts : `weather` (voir plus bas), `moonDir`, `lightDir`, `phase`, `brightness`, `dayLengthSec`, `cloudCover`, `shadowsHalfRate`,
`setTimeScale(k)`, `setDayLength(s)`, `setPlan(plan)`, `setCloudCover(c)`, `setShadowsHalfRate(bool)`. Événement `sky:phase {phase}` (`dawn|day|dusk|night`).

## Météo (`sky.weather`)
États : `clear` dégagé · `partly` éclaircies · `cloudy` nuageux · `overcast` couvert · `fog` brouillard · `rain` pluie · `storm` orage · `snow` neige.
```js
sky.weather.set('storm', { duration: 20 });  // passe à l'orage en 20 s (0 = tout de suite) ; nom inconnu → erreur claire
sky.weather.auto(true);                      // enchaînement automatique plausible : { minSec:70, maxSec:200, snow:false, seed }
sky.weather.strike(distance?, intensité?);   // éclair à la demande (test, scénario)
```
**À lire par les jeux** (nombres 0..1, mis à jour en douceur) : `weather.rain` · `weather.snow` · `weather.wind` · `weather.fog` (échelle de visibilité, 1 = normal) · `weather.wetness` (sol mouillé : monte sous la pluie, sèche ensuite) · `weather.snowCover` · `weather.state` / `weather.target` · `weather.params` (tous les réglages) · `sky.brightness` (lumière réelle jour × météo : allumer les phares quand elle baisse).
**Événements** : `sky:weather {state, from, duration, done}` (début puis fin d'un changement) · `sky:lightning {distance, intensity, azimuth}` (au moment de l'éclair) · `sky:thunder {distance, intensity, azimuth}` (**en retard** de distance/343 s : à brancher sur le son ; azimut = atan2(x, z) comme la direction de la caméra).
**Ce que fait chaque état** : couverture et forme des nuages (jusqu'à une couche continue), grisaille et noirceur du ciel et des nuages, soleil et lune voilés, ombres qui s'effacent (le soleil direct baisse, la lumière diffuse monte), brouillard (distance de vue rétrécie, même couleur sur le ciel et le décor lointain), vent (les nuages vont plus vite, la pluie s'incline), pluie ou neige en particules, éclairs (flash du ciel et de la lumière, tracé en zigzag). Étoiles et lune disparaissent sous les nuages. De nuit sous les nuages, le ciel reste un bleu-gris sombre (jamais noir total) et la pluie reste visible.
**Recettes pour les jeux** : route mouillée `roadMat.color.copy(dryColor).multiplyScalar(1 - 0.35 * sky.weather.wetness)` · phares `if (sky.brightness < 0.35) headlights.on()` · son de pluie `rainGain = sky.weather.rain` · tonnerre `ctx.events.on('sky:thunder', e => play('thunder', e))` · feuillage qui bouge `sway = sky.weather.wind`.

## Cycle jour/nuit — règle de Noé
`plan` = liste `{ hour, at }` : `hour` = heure du jeu, `at` = moment du cycle (0..1, ou `sec` en secondes). Courbe monotone sans à-coup (PCHIP périodique).
Défaut (`DEFAULT_PLAN`, **600 s**, règle de Noé du 8 décembre pour les parties courtes) : aube 54 s · plein jour 270 s · coucher de soleil 84 s (l'orange sur le sol au loin garde son temps) · nuit qui tombe 42 s · **nuit noire ≈ 60 à 85 s** · lueur d'avant-aube 96 s. Le ciel ne s'arrête jamais : le soleil avance sans palier, la lune et les étoiles tournent, les nuages avancent ET changent de forme (les octaves fines du bruit dérivent lentement), la météo automatique enchaîne toutes les 70 à 200 s. Un jeu qui veut un autre rythme passe `dayLengthSec` ou son propre `plan`.
Régler d'un coup d'œil : `sky.setTimeScale(30)` ou `sky.setTime(18)` ; ou le panneau `attachSkyDebug`.


## Lune, étoiles, faisceaux de phares (8 décembre)
- **Lune** : sa position suit sa phase (`moonPhase` : écart au soleil = phase × 180° ; croissant près du soleil, pleine à l'opposé) et son côté éclairé regarde le vrai soleil. Disque au bord adouci (jamais plus fin que ~2 pixels), côté sombre presque transparent (lumière cendrée, jamais un trou noir), lueur serrée + voile large moins forts pour un croissant, plus jaune-orangé et un peu voilée quand elle est basse, **derrière les nuages** (les nuages sont dessinés par-dessus, et la lune les éclaire).
- **Étoiles** : chaque étoile s'éteint derrière un nuage (même formule que le dôme, calculée par étoile dans le vertex shader) et dans la lueur de la lune ; branchées par `stars.link(dome.uniforms)`.
- **Phares** : `createHeadlightBeams(ctx, vehicle.group)` (`beams.js`, exporté par `index.js`) → `{ update(night, haze), dispose() }`. Deux colonnes de lumière douces calculées pixel par pixel (longueur de brouillard éclairé traversée par le regard) : aucune arête, aucune strate, aucun grain ; éblouissantes de face, discrètes de dos, plus visibles dans la brume, la pluie et la neige (`haze` 0..1). Remplace les anciens cônes à facettes. Ne remplace pas le projecteur qui éclaire la route : **le sol doit être éclairé par pixel** (matériau `MeshPhongMaterial` avec `specular: 0`, pas `MeshLambertMaterial`, sinon la flaque de lumière est découpée en triangles : voir `docs/requests/5-1-eclairage-par-pixel.md`).


## Ombres : deux zones et un fondu (9 décembre)
Paliers moyen et haut : **deux cartes d'ombre** pour la même lumière. La zone large (90 m à 1024 au palier moyen, 130 m à 2048 au palier haut) est celle d'avant ; la zone proche couvre ±40 m autour du joueur à 2048 (≈ 4 cm par texel : les ombres sous la voiture ne sont plus en marches d'escalier). Elle est portée par une seconde `DirectionalLight` à intensité 0 (`rig.near`, ajoutée après le soleil dans `sky.group`) qui ne fait que sa carte. Palier bas et style plat : une seule carte, comme avant. Dans tous les cas l'ombre **s'efface** sur les derniers mètres de sa carte (plus de coupure nette) et les deux zones se fondent sans couture.
- Le calcul d'ombre de three est remplacé **une seule fois** (`installShadowShader` dans `shadows.js`, avant tout rendu) : pour la lumière 0 il lit la carte large, ajoute le fondu de fin de carte, puis mélange la carte proche quand on est dedans. Si la version de three change (ce n'est pas le cas : r128 figée dans `vendor/`), le patch se désactive tout seul et l'ancien rendu reste.
- **Règles pour les jeux** : n'ajoute pas de seconde lumière directionnelle qui projette des ombres (l'ordre des lumières compte : soleil = 0, carte proche = 1) ; mets `castShadow`/`receiveShadow` comme avant (`sky.shadows.configure`) ; un objet qui projette une ombre coûte un tracé de plus dans la zone proche seulement.
- Coût mesuré sur le vrai monde (triangles envoyés aux cartes d'ombre, comptés par caméra d'ombre) : palier haut 289 k (large, comme avant) + 93 k (proche) ; palier moyen 165 k + 83 k, mais la carte large y passe de 2048 à 1024 (4 fois moins de texels à remplir). Côté pixels : un second échantillonnage d'ombre seulement à moins de ~40 m. Je n'ai que du rendu logiciel : à mesurer sur le M1 par le testeur (images par seconde au palier moyen, Libre en forêt).


## Plan des parties courtes : `SESSION_PLAN` (Libre et Goofy)
`SESSION_PLAN` + `SESSION_CYCLE` (600 s) sont exportés par `common/sky/index.js` : jour court, tombée de la nuit en ≈ 1 min, nuit noire ≈ 2 min, aube qui revient. Valeurs réglées par le chef pour Libre (lot 18), reprises ici pour que Libre et Goofy partagent **le même** rythme : `createSky(ctx, { plan: SESSION_PLAN, dayLengthSec: SESSION_CYCLE, … })`. Goofy : `games/goofy/sky/sky.js`.


## Nuit des villes : lampadaires et phares du trafic (`nightlights.js`)
Sans aucune lumière dynamique (des `PointLight` en ville coûteraient plus que tout le reste) :
- `createStreetLights(ctx)` → `set(clé, [x, ySol, z, …])` quand une cellule de la ville est construite, `drop(clé)` quand elle est retirée, `update(night, camPos)` à chaque pas. Un halo doux face à la caméra (au-dessus du poteau, `height` 6,2 m) + une flaque de lumière chaude sur le sol. 2 appels de rendu pour tous les lampadaires ; seuls les `max` (192) plus proches dans 150 m sont dessinés ; allumés quand `night` > 0,3, effacés par la distance et le brouillard.
- `createCarLights(ctx)` → `update(night, [{ x, y, z, yaw }, …])` : une grande flaque ovale devant chaque voiture du trafic (jusqu'à 24) : un seul appel de rendu. Pour le faisceau visible dans la brume (pluie, neige), `createHeadlightBeams(ctx, groupe)` par voiture proche suffit.
- Les fenêtres s'allument déjà dans `common/world` (matériau `windows` suivant `daylight`). Les poteaux des villes sont ceux du monde : c'est lui qui appelle `lamps.set` (demande `5-1-lampadaires-nuit.md`).
- Banc d'essai : `demo/lab.html?lamps=1&hour=22` (une rue de lampadaires et trois voitures).

## Climat par biome (`biomes.js`, 19 décembre)
Sans aucun appel de rendu en plus : la brume existante est teintée, la météo automatique est pondérée, la pluie devient neige au froid.
- `sky.setBiome(id)` : à appeler quand le biome change (un biome identique ne coûte rien) ; fondu d'environ 6 s. `sky.biome` lit l'identifiant courant. Identifiants de `common/world` (`ocean beach plains forest birch taiga desert savanna jungle snow badlands swamp`) plus `tundra` ; un identifiant inconnu = plaines. `BIOME_CLIMATES` (exporté) donne pour chacun : `haze` (teinte), `hazeAmt` (force), `view` (multiplie la distance de vue : marais 0,62), `cold`, `bias` (poids de la météo automatique, 0 = n'arrive jamais).
- `sky.setDrawDistance(m)` : distance où le monde fait apparaître le décor ; la brume se ferme à 94 % de cette distance (plus de pop-in visible). 0 = ne rien faire.
- `sky.weather.setClimate({ bias, cold })` : utilisé par `setBiome`. Un temps devenu impossible (pluie dans le désert) se dissipe en 22 à 32 s. Au froid : pas de pluie ni d'orage, de la neige à la place.
- Branchement : Chaos Road dans `games/goofy/sky/sky.js` (`GS.curBiome`, `GS.R × CH`) ; Libre dans `games/libre/game.js` (`biomeOf`, deux fois par seconde, pas de `setDrawDistance` : le relief lointain y est voulu jusqu'à la brume).
- Banc d'essai : `?biome=desert&draw=380`.
- Contrôlé : simulation Node de 8 h par biome (désert 84 % dégagé/éclaircies sans pluie ; jungle 30 % de pluie ; toundra 28 % de neige) ; captures du vrai monde en désert et en marais ; brume de Chaos Road au palier high = 601,6 m ; smoke et hors connexion sans erreur. De nuit la teinte n'éclaircit rien. Non mesuré : GPU M1.

## Lune : hauteur et force (`moonHeight`, `moonLight`, 21 décembre)
Deux options de `createSky`, sans effet par défaut (Libre et Arcade inchangés). `moonHeight` (0,2 à 1) écrase la hauteur de la lune : le plan de session la fait monter presque au zénith (hauteur 0,6 à 0,94 de 19 h à 1 h), donc hors cadre derrière la voiture ; à 0,5 elle reste visible. `moonLight` (0 à 4) multiplie sa lumière directe (0,17) ; au-dessus de 1, les nuages ne la coupent plus qu'à 40 % au lieu de 85 % (le disque, lui, reste voilé).
Chaos Road : `moonLight: 3, moonHeight: 0.5`. Mesuré en jeu à 22 h 30 : luminosité moyenne 20,0 → 32,3 ; orage de nuit 9,5 → 18,8. ×4 commence à délaver, d'où ×3.
Banc d'essai : `?plan=session&night=0.55&moonlight=3&moonh=0.5`.

## Couleur de la brume : espace d'AFFICHAGE (22 décembre)
Piège de Three r128 : le shader des matériaux mélange la brume APRÈS l'encodage sRGB (`encodings_fragment` puis `fog_fragment`). La couleur de `scene.fog` doit donc être donnée telle qu'elle s'affiche, comme celle du dôme (composée en espace d'affichage). Avant, `pal.work` la convertissait en linéaire : tout le décor lointain tendait vers un bleu plus sombre et plus saturé que l'horizon du ciel (mesuré à 15 h : brume (101,163,229), horizon du ciel (165,205,238)), d'où une « dalle » bleue visible quand on survole le terrain chargé (le plan d'eau de 4 000 m fondu dans la brume). Maintenant `scene.fog.color.copy(fogCol)` ; le fond (`scene.background`), lui, reste converti (il est caché par le dôme). Sous l'horizon le dôme vaut `uHor` (plus `× 0,9`) : il prolonge exactement la brume. Mesuré : dalle (167,206,239) contre ciel (165,205,238). Nuit de Chaos Road : luminosité 32,3 → 32,9, arbres lointains lisibles sur l'horizon.
Ne remets pas `pal.work` sur la brume ; si Three est mis à jour avec la gestion des couleurs (r152+), il faudra relire cette règle.

## Horizon lointain (`horizon.js`, 22 décembre)
Option `createSky(ctx, { horizon: { heightAt, sea } })` : le relief au-delà du terrain chargé (montagnes à 3–10 km, jusqu'à 286 m dans `common/world`), en basse définition, noyé dans la brume. Sans l'option : rien ne change. `origin: () => {x, y}` pour un monde recalé (Chaos Road). Le jeu passe sa fonction de hauteur (`common/sky` n'importe rien de `common/world`). Elle doit être **sans effet de bord** : Chaos Road passe par `games/goofy/sky/sky.js`, qui sauvegarde et rend les poids de biome `BW`.
- `sky.horizon.reset()` après une téléportation ; `sky.horizon.setVisible(false)` pour le couper.
- 1 maillage, 1 appel de rendu, 1 548 sommets ; les sommets gardent leur direction (silhouette exacte) sur un rayon unitaire, puis le maillage est mis à l'échelle juste au-delà de la fin de la brume (1,12 × `fog.far`, ≤ 0,92 × `camera.far`) : il passe devant le grand plan d'eau (qui montrait une fausse mer à la place de la terre) et reste derrière le terrain chargé. Part de brume : 0,99 au raccord → 0,64 très loin. 1 rangée recalculée au plus par mise à jour (20 Hz) : 129 appels de `heightAt` à 13 µs ≈ 1,7 ms (mesuré sous Node). Invisible tant que les 12 rangées ne sont pas prêtes.
- Banc d'essai : `?horizon=1`. Libre est branché. Vu en capture dans le désert à 30 m de haut. Dans Chromium (sans GPU) à 60 m/s : médiane 0,2 ms, 95e centile 3 ms, moyenne 0,53 ms, un pic à 13,6 ms. Vu en vol dans Libre (96 à 182 m). Non mesuré : fluidité sur GPU.

### Temps bouché et nuit de Libre (23 déc.)
- L'anneau suit la météo (`update(..., visibility)`) : sous la pluie et l'orage les montagnes s'assombrissent et se noient (avant, un sommet enneigé brillait plus que le ciel gris).
- Libre prend aussi `moonLight: 3, moonHeight: 0.5` : orage de nuit, luminosité moyenne 18,0 → 34,6 au banc d'essai ; nuit claire 32,5 → 42,3.
- Ombres au soleil bas vérifiées (vue plongeante à 6 h 48) : longues et présentes, rien à changer.

## Éclairs (24 déc.)
Pendant un éclair, en plus du ciel et de l'intensité ambiante : la couleur ambiante (surtout la nuit), la brume et les montagnes s'éclairent, puis reviennent exactement à leurs valeurs (vérifié de jour et de nuit). Luminosité moyenne pendant l'éclair, banc d'essai : nuit 82 → 106. `sky.strike(distance?, force?)` déclenche un éclair (essais, triches).

### Horizon détaillé : biomes et routes (24 déc.)
`horizon: { heightAt, sea, biomeAt, roads: { S, roadX, roadZ, halfWidth } }` (les deux derniers facultatifs). 17 rangées (dès 300 m) × 161 secteurs, plus 14 rubans de route (± 2,8 km), couleurs par biome et forêts mouchetées, toujours 1 appel de rendu (5 005 sommets). Au plus 1 rangée et 1 route recalculées par mise à jour ; aucune recoloration si rien n'a changé. Coût dans Chromium sans GPU à 60 m/s en continu : médiane 0,7 ms, moyenne 1,42 ms, p95 4,9 ms (avant ce détail : moyenne 0,53 ms). La retouche « vue d'en haut » du lot 88 est conservée.

## Météo visible sur le monde (`surface.js`, 24 déc.)
Option `createSky(ctx, { surface: true })` : sous la pluie le sol s'assombrit, la route luit et se couvre de flaques (reflet de la couleur du ciel) ; sous la neige tout ce qui regarde vers le haut blanchit (route en traces, relief lointain aussi). Aucun appel de rendu en plus.
- Greffe sur les matériaux du décor (Phong, couleurs de sommets, opaque, spéculaire noir) sans toucher à `common/world` ; rien n'est recompilé tant qu'il ne pleut ni ne neige. Voitures, eau, vitres et feux ne sont pas touchés. Si un matériau du monde change de type ou de spéculaire, il n'est plus reconnu.
- Mouillé en ≈ 8 s, sec en 45 s ; neige au sol en ≈ 40 s, fonte en 60 s. `sky.surface.set(mouillé, neige)` force (essais) ; `set(null)` rend la main.
- Banc d'essai : `?surface=1&wet=1&snowg=0`. Libre l'active ; Chaos Road non (à décider). Vu en vrai jeu (pluie, neige), 0 erreur. Non mesuré : coût sur GPU (quelques calculs de plus par pixel de décor, seulement après la première pluie).

## Ombres de nuages et arc-en-ciel (24 déc.)
- Ombres : dans `surface.js`, grandes taches (~150 m) qui glissent avec le vent ; de jour, ciel à éclaircies, palier medium et high seulement (un bruit de plus par pixel de décor). Mesuré : un tiers du sol assombri de plus de 8 %, au plus ≈ 22 %. Elles imposent la greffe des matériaux dès qu'il y a des nuages (plus seulement sous la pluie).
- Arc-en-ciel : dans le dôme, à 42° du point opposé au soleil (visible dos au soleil, soleil bas). Automatique après la pluie (souvenir ≈ 60 s), jamais de nuit ni sous la neige. `sky.setRainbow(0..1 | null)`, `sky.rainbow`.
- Banc d'essai : `?look=anti&bow=1`.

### Allègement de la météo au sol (25 déc.)
Trois états par matériau du décor : shader d'origine (ni pluie, ni neige, ni nuages : grand soleil compris, les ombres ne commencent qu'au-dessus de 0,22 de couverture), « shade » (ombres de nuages seules), « full » (pluie, neige et ombres). Le bruit est lu dans une texture 64×64. Vérifié : au banc d'essai, après pluie et neige, le sol revient identique au pixel près ; dans Libre, clair → éclaircies → pluie → neige → clair sans erreur. Contrepartie : recompilation à chaque changement d'état (saccade possible, non mesurée). La mesure de coût sans GPU est trop bruitée (± 40 %) pour chiffrer le gain.

## Page de mesure (`demo/mesure.html`, 25 déc.)
Un bouton : coût par image de l'horizon, des ombres de nuages, de la pluie et de la neige au sol, et saccade à chaque changement, sur la machine qui l'ouvre ; résumé JSON à copier. Pilote `lab.html` dans un cadre (rendu relu à chaque image : comparaison, pas des images par seconde). Les images par seconde du jeu entier se mesurent avec la page admin ou `?fps=1`. `?rapide=1` pour un essai.

### Horizon au réglage graphique bas (26 déc.)
Palier `low` (vue ≤ 300 m) : pas de routes au loin, rangées recalculées deux fois moins souvent, biome relevé un secteur sur quatre. Mesuré dans Chromium à 60 m/s : moyenne 0,86 → 0,33 ms, p95 4,4 → 2 ms ; medium inchangé. Le basculement de palier en cours de partie est géré. Une tache pâle sous la caméra, vue au banc d'essai vers 250 m en plongée, n'apparaît pas dans Libre (vols à 244 et 305 m au palier bas) : aucune correction.

## Vu d'en haut (28 déc., demande `1-5-horizon-vu-d-en-haut`)
Ces points remplacent ce qui est dit plus haut sur la coquille et les rangées.
- L'anneau est un **cylindre** (la distance horizontale porte la position et l'ordre de masquage). Au sol : juste derrière la brume ; de 60 à 200 m de hauteur, il se rapproche jusqu'à juste derrière le terrain chargé (0,95 × distance de vue). Ainsi le plan d'eau ne fait pas de couronne de fausse mer.
- La brume recule avec la hauteur au-dessus du sol (`horizon.altitude`) : au-delà de 60 m, +1,2 × la hauteur, sans dépasser 0,95 × `camera.far`. Au bord, l'anneau reprend la part de brume du terrain.
- 31 rangées (+10 % jusqu'à 3 km, écart de coquille `STEP`), 7 259 sommets, toujours 1 appel de rendu. Coût à 60 m/s (Chromium sans GPU) : medium 0,87 ms (avant 0,83), bas 0,32 ms (avant 0,31).

## Nuit lisible (28 déc.)
Pour les jeux à lune renforcée (`moonLight` > 1 : Libre, Chaos Road), l'ambiante de nuit tire vers un bleu-gris (poids 1 − jour), davantage sous les nuages ; les ombres de lune s'adoucissent. Le sol mouillé ne s'assombrit presque plus la nuit. Luminosité de la route mesurée en vraie partie (0–255), avant → après : Libre nuit 22,6 → 33,3, orage de nuit 15,7 → 34,4 ; Chaos Road nuit 15,6 → 26,8, orage de nuit 9,1 → 31,8, pluie de nuit 9,9 → 31,1.

## Coût des effets au palier bas (29 déc.)
Mesuré dans Chromium sans GPU, une page, 4 tours alternés (écart à l'image de base) : sol enneigé +9 à +10 %, sol mouillé +8 %, nuages +7 %, horizon +6 %, gouttes de pluie ≈ 0 %. Changement : au palier `low`, plus de sol mouillé (shader d'origine sous la pluie : −1 % mesuré) ; la neige reste. Essayés sans gain mesurable, donc abandonnés : neige à un seul bruit, sol mouillé sans reflets, horizon à un sommet sur deux. Couper les nuages gagnerait 5 à 7 % : non fait (choix visuel).

## Banc d'essai (`demo/lab.html`)
Outil de développement, non précaché : caméra fixe, visée du soleil ou de la lune, vrai monde commun, phares. Adresse : `?hour=21&weather=clear&look=moon&dy=-8&moon=0.8` · `?world=1&at=-4000,0&yaw=0&pitch=-10&h=2.4&lights=1&beams=1&phong=1&cyaw=90` (`phong=1` essaie le correctif d'éclairage par pixel sur le monde) · `?quality=low|medium|high` · `?style=flat`. `window.__lab` donne `{ sky, ctx, THREE, beams, car, world }` pour les captures.
## Comment c'est fait (pour ne pas casser)
- **Dôme = un triangle plein écran** à profondeur maximale, dessiné en dernier parmi les opaques : jamais coupé par la distance de vue, jamais rattrapé, insensible à l'origine flottante, et seuls les pixels non couverts par le décor sont calculés. Soleil (disque, couronne, halo), lune (phase), lueur d'horizon, bande rose poudré opposée, nuages, brouillard et flash d'éclair : tous dans ce seul shader (pas de grand additif plein écran).
- Nuages par palier : low = 2 octaves · medium = relief éclairé · high = + cirrus. Changent tout seuls à `perf:quality`.
- Style `flat` : trois aplats, soleil franc et bas (≤ 21°) donc **longues ombres plates et franches** (référence Arcade), nuages = cubes en un seul `InstancedMesh` (leur nombre suit la couverture), `PCFShadowMap`.
- Pluie = un objet de traits, neige = un objet de points, calculés dans le shader (aucune boucle JS) ; l'intensité règle la densité sans reconstruire. Nombre de gouttes/flocons et taille de la boîte selon le palier (low 2 500 · medium 5 500/4 500 · high 9 000/7 000 ; style plat ×1,6). Brouillard décalé de la distance caméra→joueur (vue de dessus).
- **Une seule lumière qui ombre** : soleil le jour, lune la nuit (même `DirectionalLight`, direction/couleur changent quand son intensité est ~0 → aucune recompilation de matériau). Caméra d'ombre calée sur la grille de texels dans le repère de la lumière → pas de scintillement.
- **Couleurs** : le dôme compose en espace d'affichage puis décode si `renderer.outputEncoding` est sRGB ; fond, brouillard, lumières, nuages-cubes et particules sont convertis à part. **Ciel identique en sortie linéaire (état actuel du noyau) et en sRGB** (vérifié). Avec un tone mapping ACES le ciel est plus pâle ; `toneMapped:false` garde ses couleurs au prix d'un léger raccord avec le brouillard. Les intensités de lumière sont réglées pour une sortie sans tone mapping.
- Mises à jour de l'état 20 fois/s (pas à chaque image) ; aucune allocation dans `update`.

## Coût (MESURÉ avec `renderer.info`, ciel seul dans la scène, navigateur sans GPU : appels et triangles ne dépendent pas du GPU)
| | Appels de rendu | Triangles | Points / traits |
|---|---|---|---|
| `realistic`, temps clair ou nuageux | **2** (dôme + étoiles) | **1** | 600 / 1000 / 1400 points (low/medium/high) |
| `realistic`, couvert ou brouillard | **1** (les étoiles ne sont plus dessinées) | **1** | — |
| `realistic`, pluie / neige | **2** | 1 | 5 500 traits / 4 500 points (medium) |
| `realistic`, orage **avec éclair** (pire cas) | **3** | 1 | 5 584 traits |
| `realistic`, pluie→neige à mi-parcours | **3** | 1 | 5 500 traits + 4 500 points |
| `flat`, selon la météo | **2 à 4** (dôme, nuages-cubes, étoiles, pluie/neige, éclair) | 37–289 (nuages) | 8 800 traits / 7 000 points (×1,6) |
| Passe d'ombre | + 1 par objet qui ombre (le jeu fusionne/instancie) | selon le jeu | — |
Cible « ≤ 6 appels » tenue dans tous les cas mesurés. Non mesuré : le temps GPU sur MacBook Air M1 ou GPU intégré (F3) — à confirmer par Noé.
Contrôles faits dans un navigateur sans GPU : démo et jeu modèle sans erreur console ; huit états météo de jour, pluie et neige de nuit, orage au crépuscule, éclair figé à l'instant du flash (tracé visible, tonnerre reçu avec le bon retard et le bon azimut), style plat en vue de dessus avec pluie, sorties linéaire / sRGB / sRGB+ACES, changement de palier en cours de partie. Sous Node : machine à états de la météo (transition, mi-parcours, sol mouillé/sec, mode auto sur 4 h de jeu, même graine = même météo).

## Régler d'un coup d'œil
`attachSkyDebug(ctx, sky, { extra })` (`debug.js`) : panneau heure / vitesse du temps / boutons de météo / éclair / météo automatique / ombres. Outil de développement : à n'activer que sous `?debug`. Démo : `demo/index.html` (`?weather=storm&hour=18&az=-90`…).

## Fichiers
`index.js` (orchestrateur) · `biomes.js` (climat par biome) · `horizon.js` (relief lointain) · `surface.js` (sol mouillé, neige) · `plan.js` (horloge) · `palette.js` (couleurs) · `dome.js` (shader) · `stars.js` · `beams.js` · `flatclouds.js` · `shadows.js` · `weather.js` (états et transitions) · `precip.js` (pluie, neige, éclairs) · `debug.js` · `demo/`.
