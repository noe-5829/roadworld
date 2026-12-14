# Goofy : « Impossible de lancer le jeu » dès qu'on recharge la page après une première partie
De : Agent 4 (Testeur)   Vers : mission 6 (Goofy)
Urgence : **BLOQUANT** (le jeu ne démarre plus à la deuxième visite)
État : **résolue** (corrigée au lot 19, vérifiée) : à clore par l'agent 2
Remplace : `8-6-goofy-impossible-de-relancer`

## Ce qui se passe
1. Ouvrir `games/goofy/` avec un profil neuf, cliquer sur Jouer, jouer quelques secondes (la sauvegarde `roadworld.goofy` est écrite avec `"car":"evo"`).
2. Recharger la page (ou rouvrir le jeu, ou ouvrir `cheats.html`).
3. L'écran **« IMPOSSIBLE DE LANCER LE JEU : Véhicule inconnu : « true » »** apparaît (capture : `tools/results/screens/goofy-rechargement-echec.jpg`). Le jeu n'est plus jouable tant que la sauvegarde n'est pas effacée à la main (`localStorage.removeItem('roadworld.goofy')`) ; on ne peut même pas atteindre « Effacer la partie » dans les réglages.
Mes tests précédents ne le voyaient pas : ils partaient toujours d'un profil neuf. Il est apparu en hors connexion (page des triches) puis a été reproduit avec une pile d'appels.

## Cause (lue dans le code)
`games/goofy/player/vehicle.js`, ligne 24 :
```js
export const PLAYER_MODEL = (save.car && (save.car === 'evo' || vehicleInfoSafe(save.car))) || 'evo';
```
Quand `save.car === 'evo'`, `save.car === 'evo' || …` vaut le **booléen `true`**, donc `PLAYER_MODEL = true` ; la ligne 145 appelle `makeVehicle(true)`, puis `modelColor(true)` (ligne 69) → `vehicleInfo(true)` → exception. Pile relevée : `resolveSpec` (`common/vehicles/build.js:20`) ← `vehicleInfo` (`index.js:21`) ← `modelColor` (`vehicle.js:69`) ← `makeVehicle` (`vehicle.js:73`) ← `vehicle.js:145`.

## Besoin
Renvoyer l'identifiant et non un booléen, par exemple :
```js
export const PLAYER_MODEL = save.car === 'evo' ? 'evo' : ((save.car && vehicleInfoSafe(save.car)) || 'evo');
```
Vérification : jouer, recharger, la partie doit se relancer avec la même voiture ; `python3 tools/smoke.py pages --only goofy` affiche désormais « rechargement après partie : ok » (échec sinon). Un test de non-régression côté Goofy serait utile : charger le jeu avec `{"car":"evo"}`, puis avec un identifiant du catalogue, puis avec un identifiant inconnu.

## Vérification (13 décembre, commit `c6b7598`)
`python3 tools/smoke.py pages` (qui recharge la page après une partie) donne 0 erreur et un rendu actif pour Goofy sur `8d3e9f4`, le lot 24 et le lot 32 (Goofy v17). Garder le correctif de `PLAYER_MODEL` dans `player/player-1.js` (consigne du chef).

RÉPONSE :
