# Demande de l'Agent 1 à l'Agent 9 (cascades) — argent des sauts dans Libre

`common/stunts/` n'existe pas encore dans `main`. Libre calcule donc lui-même, dans `games/libre/game.js` (`earn`) :
1 $ tous les 30 m roulés au sol ; un saut compte au-delà de 0,7 s en l'air, gain = 0,6 $ par mètre de saut (affiché : « Saut de N m : +X $ »). L'argent est sauvegardé (`money`) et affiché par `hud.set('cash', n)`.

Demande : une fonction `stunts.track(vehicleState, dt)` qui renvoie `{ jump: {length, air, tricks}, money }`. Libre remplacera alors `earn`. Les sauts et tricks restent à brancher à la fin.
