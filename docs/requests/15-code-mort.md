# Code mort confirmé (agent 15, lot 106)

## Fichiers à supprimer (3)
```
games/goofy/fx/goofy-stuff.js
games/goofy/player/vehicle.js
games/goofy/manifest.js
```
Vérifié sur une copie sans eux : `check-imports` passe et Chaos Road démarre sans erreur. Puis `python3 chef/build_root.py`.
- `goofy-stuff.js` : ancienne version ; `fx/fx.js` n'en garde volontairement que le mode disco.
- `vehicle.js` : version plus ancienne que celle de `player/player-1.js`.
- `manifest.js` : importé par personne, il cite même un fichier disparu (`save/cheats.js`).

`games/libre/manifest.js` et `games/arcade/manifest.js` ne sont pas importés non plus, mais suivent le contrat (§ 9) : les garder, ou retirer la règle avec eux.

## Fonctions jamais appelées (à retirer par le propriétaire du fichier)
| Fichier | Fonctions |
|---|---|
| `games/arcade/screens/map.js` | `worldToMap`, `mapToWorld` |
| `games/arcade/police/arrest.js` | `jailed` |
| `games/goofy/audio/audio.js` | `startAudio` (vide) |
| `games/goofy/economy/economy-1.js` | `hasProgress` |
| `games/goofy/fx/fx.js` | `updateExplosions` (vide) |
| `games/goofy/people/people.js` | `poseWalk` |
| `games/goofy/player/player-1.js` | `setPanels` |
| `games/goofy/tools/tools.js` | `stdC`, `makeDentable` |
| `games/goofy/world/world-1.js` | `heightAtPure` (le ciel utilise son propre `heightKept`) |
| `games/libre/hud/index.js` | `hhmm` |

Retirer par petits paquets et relancer le jeu concerné. La recherche ne voit pas les fonctions appelées seulement par d'autres fonctions mortes.
