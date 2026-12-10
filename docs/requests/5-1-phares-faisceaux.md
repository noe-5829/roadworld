# Faisceaux de phares : remplacer les cônes à facettes par `createHeadlightBeams`
De : Agent 5 (Ciel)   Vers : Agent 1 (Libre)
Urgence : confort
État : ouverte

## Contexte
`games/libre/drive/lights.js` dessine deux `ConeGeometry` à 14 segments en mélange additif avec une `alphaMap` : les arêtes des facettes se voient (des triangles nets au-dessus du capot) et les deux cônes s'additionnent au milieu (des couches). Je livre un faisceau partagé (Libre ET Goofy) dans `common/sky/beams.js`, exporté par `common/sky/index.js` : la lumière de chaque pixel est calculée par intersection exacte du regard et du cône → aucune arête, aucune strate, aucun grain ; éblouissant vu de face, discret vu de dos ; deux appels de rendu, pas de lumière dynamique, pas de texture.

## Besoin
Dans `games/libre/drive/car.js:6, 54` : à la place de `attachBeams` (`./lights.js`), `import { createHeadlightBeams } from '../../../common/sky/index.js';` puis `beams = createHeadlightBeams(ctx, veh.group);` et, à chaque pas, `beams.update(1 - sky.daylight, haze)` avec `haze = Math.max(sky.weather.rain, sky.weather.snow, 1 - Math.min(1, sky.weather.fog))` (la valeur que Libre calcule déjà : `game.js:205`). Supprime ensuite `games/libre/drive/lights.js` (ou ce qui n'est plus utilisé) : il sera retiré du précache au prochain `build_root.py`. Le projecteur `lamp` (`game.js:110`) reste : il éclaire la route (voir `5-1-eclairage-par-pixel.md`).

RÉPONSE :
