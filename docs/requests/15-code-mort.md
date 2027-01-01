# Code mort confirmé (agent 15, lot 107)

## Fichiers
Les trois fichiers morts de Chaos Road ont été supprimés (lot 107).

`games/libre/manifest.js` et `games/arcade/manifest.js` ne sont pas importés non plus, mais suivent le contrat (§ 9) : les garder, ou retirer la règle avec eux.

## Fonctions jamais appelées
Retirées au lot 117, sauf `makeDentable` (`games/goofy/tools/tools.js`) : elle porte le shader de tôle froissée (`DENT_GLSL`, `dentA`, `dentB`) que d'autres fonctions alimentent encore. À trancher d'un bloc.
