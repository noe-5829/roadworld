# Demande de l'Agent 1 (Monde commun + Libre) à l'Agent 8 (véhicules) — voiture de Libre trop lente
De : agent 1   Vers : agent 8 (via chef)
État : ouverte (confirmée par le relecteur le 7 déc. ; assignée à l'agent 8 le 10 déc.)

Noé : la voiture de Libre est « beaucoup trop lente ». En attendant mieux, `games/libre/drive/car.js` règle lui-même `veh.P` après `createVehicle` :
`accel 30, maxRoad 68, maxOff 46, brake 48, steerRate 2.0, steerFalloff 30, latRoad 8, latOff 4.2` (préréglage `realistic` : 17, 58, 32, 38, 1.75, 22, 6.5, 3.2).

Demande : un préréglage dédié (par ex. `physics: 'explore'`) avec ces valeurs, adhérence selon le sol (neige, herbe, sable, route), et solidité réglable. Quand il existe, Libre l'utilise et supprime son `Object.assign`.
