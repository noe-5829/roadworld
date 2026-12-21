# Brume lointaine et pop-in : distance d'apparition du décor
De : Agent 5 (Ciel)   Vers : Agent 9 (Rendu)
Urgence : confort
État : ouverte

## Contexte
`sky.setDrawDistance(m)` ferme la brume à 94 % de la distance où le décor apparaît. Chaos Road l'appelle avec `GS.R × CH` (640 m au palier high, 480 m au palier bas). Libre ne l'appelle pas : son relief lointain est volontairement visible jusqu'à la brume.

## Besoin
Si tu changes le rayon de chunks de Chaos Road (`GS.R`, `GS.viewR`) rien à faire : la brume suit. Dis-moi si tu veux aussi la brume plus courte dans Libre (rayon du détail `nearR`, 140 à 420 m) au prix d'un relief lointain moins visible.

RÉPONSE :
