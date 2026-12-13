# MESSAGE POUR LE CHEF — livraison 27 (Libre : retouches de biomes, rivages, lampadaires) — contient le zip 26

**Fait** (`common/world/vegetation/goofy.js`, `common/world/shape.js`, `common/world/houses.js`)
- Les 5 retouches du zip 26 (toundra, plaines, roseaux de marais, désert, rives « Marais » ; savane ×1,9 d'arbres) : toujours pas fusionnées dans `main` au moment de cette livraison.
- Nouveau — rivages : palmiers (jungle, savane, désert) ou touffes de roseaux (autres climats chauds) juste au-dessus de l'eau (0,5 à 3,4 m), là où la végétation ne poussait pas du tout.
- Nouveau — maisons de plaine : lampadaire devant la porte (poteau + lanterne chaude).

**Vérifié** : `check-imports` OK, `check-licenses` OK, smoke libre et goofy 0 erreur. **Non vu en capture** : les rivages (aucun rivage chaud trouvé près des points testés : jungle/savane sont à l'intérieur des terres) et le lampadaire (petit, pas cadré). Rien mesuré sur un vrai M1.

**Pas fait** : nénuphars, oasis du désert, lampadaires de village hors maisons de plaine, lumières réelles des lampadaires (décor seulement).
**Bloquant** : rien.
