# Ajouts rétro-compatibles au contrat (ciel, météo et rendu) : proposition de version mineure
De : mission 3 (Ciel, optimisation)   Vers : chef (`docs/CONTRACT.md`, `docs/CONTRACT-CHANGELOG.md`)
Urgence : confort
État : faite (le chef, 3 décembre)

## Contexte
Les signatures du contrat §6 et §7 sont respectées. Des ajouts non cassants existent et les missions 4, 5, 6 et 7 en auront besoin (route mouillée, phares, son de pluie et de tonnerre) ; ils sont documentés dans `common/sky/AGENT.md` et `common/render/AGENT.md`.

## Besoin (API souhaitée)
Inscrire au contrat (version mineure, par exemple 1.1.0) :
- `createSky` : options `dayLengthSec startHour plan weather weatherAuto weatherSeed precipitation stars clouds cloudCover shadows shadowsHalfRate fog fogRange sunAzimuth moonPhase sunIntensity hemiIntensity nightLevel cloudQuality autoFollow toneMapped` ; retour : `weather moonDir lightDir phase brightness dayLengthSec cloudCover shadowsHalfRate setTimeScale setDayLength setPlan setCloudCover setShadowsHalfRate`.
- **Météo** `sky.weather` : `set(nom, {duration})`, `auto(on|{minSec,maxSec,snow,seed})`, `strike(distance?, intensité?)`, lectures `rain snow wind fog wetness snowCover state target transitioning params names labels`. États : `clear partly cloudy overcast fog rain storm snow`.
- **Événements** : `sky:phase {phase}` · `sky:weather {state, from, duration, done}` · `sky:lightning {distance, intensity, azimuth}` · `sky:thunder {distance, intensity, azimuth}` (en retard de distance/343 s). Le son (pluie, vent, tonnerre) peut se brancher dessus.
- `attachSkyDebug(ctx, sky, opts)` : panneau de réglage pour le développement (`?debug` seulement).
- `createStreamer` : `build` peut renvoyer un Object3D, une Promise ou un générateur ; options `loadRadius unloadRadius backFactor parent place maxQueue onLoad onUnload disposeMaterials` ; méthodes `cellAt forEachLoaded refresh dispose` ; `stats {loaded visible asleep pending built freed}`.
- `createRelevance` : `isRelevantXZ(x, z, radius)` (sans allocation) et `weight(position, radius)`.
- `warmCameraModes` : renvoie une `Promise` (à `await`) ; caméras ou `{camera, enter, leave}` ; les objets passés sont rendus visibles le temps du préchauffage (`opts.reveal:false` pour l'éviter).
- Nouveaux outils exportés par `common/render/index.js` : `createInstanceBatch`, `mergeStatic`, `createLod`, `createSpatialGrid`, `disposeObject` (le contrat §7 listait déjà `createObjectPool`).

RÉPONSE :
