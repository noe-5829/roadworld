# Livraison — étapes 2 et 3 : relief des routes, fumée ; voiture garée de près

## Fait (vu à l'écran, aucune erreur console ; check-imports OK)
- **Relief 3D des routes** (`common/world/cell.js`) : sur les grandes routes, bordures de 8 cm de chaque côté (face intérieure sombre, dessus clair, talus extérieur) : la chaussée se lit comme une dalle posée sur le sol.
- **Fumée des cheminées** (`common/world/cities/index.js`) : une colonne de boules grises qui grossissent et s'éclaircissent, penchée par le vent, sur ~60 % des maisons des villages. Statique : aucun coût d'animation. Elle ne change pas la disposition des maisons.
- **Voiture garée de près** : capture faite ; **la collision marche** (la voiture s'arrête net contre la voiture garée, 0 km/h). Les voitures garées sont maintenant **toujours au même endroit** (tirage fixé par village).
- **Ombres plus fines** : demande écrite à l'Agent 5 dans `docs/requests/1-5-sky-ombres-fines.md` (je ne touche pas à `common/sky/`).

## À savoir
- Les bordures sont visuelles : la physique ne les « sent » pas (pas de choc).
- La fumée part parfois du bord du toit, pas pile de la cheminée (les maisons sont des modèles sans position de cheminée).
- Les voitures garées occupent le bord de la chaussée (stationnement dans la rue) : un obstacle à éviter, surtout à grande vitesse.
