# Brume lointaine et pop-in : distance d'apparition du décor
De : Agent 5 (Ciel)   Vers : Agent 9 (Rendu)
Urgence : confort
État : ouverte

## Contexte
`sky.setDrawDistance(m)` ferme la brume à 94 % de la distance où le décor apparaît. Chaos Road l'appelle avec `GS.R × CH` (640 m au palier high, 480 m au palier bas). Libre ne l'appelle pas : son relief lointain est volontairement visible jusqu'à la brume.

## Besoin
Si tu changes le rayon de chunks de Chaos Road (`GS.R`, `GS.viewR`) rien à faire : la brume suit. Dis-moi si tu veux aussi la brume plus courte dans Libre (rayon du détail `nearR`, 140 à 420 m) au prix d'un relief lointain moins visible.

NOTE DE L'AGENT 5 (22 déc.) : mesuré au palier medium dans Libre. Le décor détaillé apparaît à `nearR` = 275 m, là où la brume n'est qu'à 29 % d'opacité (même ordre de grandeur aux paliers low et high : 28 % et 25 %). Fermer la brume à 1,5 × `nearR` la met à 52 % au moment de l'apparition et garde une vue jusqu'à 387 m (485 m aujourd'hui). Interrupteur d'essai livré dans `games/libre/game.js` : `?brume=courte` (désactivé par défaut, brume mesurée 152 → 388 m). Une capture fixe ne montre pas le pop-in : il faut le voir en roulant. Décision à prendre par Noé ou l'agent 9. Piste meilleure que la brume : un fondu d'apparition des objets (`common/world`, agent 11).

RÉPONSE :
