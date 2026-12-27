# Code mort (agent 15, pour le chef et les propriétaires)

## Fichiers de `games/goofy/` qu'aucune page ne charge
Leur code vit en copie dans les modules regroupés. Vérifié : Chaos Road démarre et roule sans eux, sans erreur, et `check-imports` passe. Les copies actives n'ont pas été comparées ligne à ligne : au propriétaire de vérifier qu'aucune retouche récente n'est restée dans l'original avant de supprimer.

- `economy/progress.js` (138 lignes), `economy/wildlife.js` (67)
- `player/vehicle.js` (314)
- `fx/goofy-stuff.js` (170), `fx/hood-fire.js` (67)
- `render/tree-lod.js` (61), `save/cheats.js` (11), `ui/cheats-ui.js` (60)

`goofy/manifest.js` cite encore `fx/goofy-stuff.js` dans sa liste. `manifest.js` de Chaos Road, Libre et Arcade n'est importé par personne (convention du contrat, § 9 : à garder ou à retirer au choix du chef).

## Fonctions dont le nom n'apparaît qu'à leur déclaration
- `common/core/settings.js` : `clamp01` · `common/creatures/geo.js` : `mirrorX`
- `common/world/cities/goofy.js` : `shadeC` · `common/world/noise.js` : `ridged` · `common/world/signs.js` : `signTemplates`
- `games/goofy/` : `startAudio` (`audio/audio.js`), `msphere` (`bosses/bosses.js`), `hasProgress` (`economy/economy-1.js`), `updateExplosions` (`fx/fx.js`), `poseWalk` (`people/people.js`), `setPanels` (`player/player-1.js`), `stdC` et `makeDentable` (`tools/tools.js`)
- `games/libre/hud/index.js` : `hhmm`

Limite de la méthode : une fonction appelée seulement par d'autres fonctions mortes n'apparaît pas.

## Autre
- `tools/results/` (5 Mo de résultats de test) : à vider par le testeur s'ils ne servent plus.
- `tools/smoke.py` attend encore le titre « Goofy » (`EXPECT`) : il signale « bonne page = False » pour Chaos Road.
