# MESSAGE POUR LE CHEF — livraison 22 (Libre : badlands et désert moins vides)

**Fait** (`common/world/vegetation/goofy.js`, tirage des rochers)
- Badlands : 3× plus de roches (densité 0,2 → 0,6) et pitons rocheux hauts (étirés ×1,8 à 4,2, collision à la bonne hauteur). Avant : plaine orange vide.
- Désert : roches ×2 (0,12 → 0,22). Plus d'essais par cellule (26 → 36, max 10 → 14 roches) : coût de construction négligeable, non mesuré sur M1.
- Captures vues : badlands avec pitons à l'horizon, désert avec cactus et roches.
- Affecte aussi Goofy dès qu'il utilise `common/world` (branche `goofy-common-world`) : mêmes biomes plus vivants.

**Vérifié** : `check-imports` OK, `check-licenses` OK, smoke libre 0 erreur.

**Pas fait** : marais (toujours sombre, sans eau ni roseaux : il faudrait des mares dans `water.js`/relief, je regarde ensuite) ; rails du Train Pack abandonnés (modèle rigide de 18 m, la voie dessinée suit mieux le relief).
**Bloquant** : rien. Rien mesuré sur un vrai M1.
