# Code mort confirmé (agent 15, lot 107)

## Fichiers
Les trois fichiers morts de Chaos Road ont été supprimés (lot 107).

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
| `games/goofy/player/player-1.js` | `setPanels`, `parkAt` |
| `games/goofy/tools/tools.js` | `stdC`, `makeDentable` |
| `games/goofy/world/world-1.js` | `heightAtPure` (le ciel utilise son propre `heightKept`) |
| `games/libre/hud/index.js` | `hhmm` |

Retirer par petits paquets et relancer le jeu concerné. La recherche ne voit pas les fonctions appelées seulement par d'autres fonctions mortes.
