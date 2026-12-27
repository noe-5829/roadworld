# Demande de l'agent 2 : défauts vus au tour de qualité (24 déc.), hors de mon périmètre
- **Cascades (`common/stunts/hud.js`)** : après un atterrissage, les textes en haut à droite se superposent (« +187 $ » sur les étiquettes « Saut » et « Parfait »).
- **Personnage à pied (`foot/`, agent 8)** : de nuit il paraît éclairé de l'intérieur (couleurs vives sur fond noir).
- **HUD (`ui/`)** : à pied, la jauge de nitro et la vitesse de la voiture restent affichées.
- **`check-imports` en échec sur `main` (lot 90)**, sans mes fichiers : `games/libre/traffic/index.js:5` importe `common/world/city-lights.js` en direct au lieu de passer par `common/world/index.js` (propriétaire de Libre).
## Tour n° 5 (boutique, menu Échap → Boutique)
- `cannon/cannon.js` (agent 8), verrou du Bolide X : « (0.0 h) » s'écrit « (0,0 h) » en français.
- `shop/shop.js` / `common/ui/garage-shop.js` : la ligne de réparation affiche « Rien à réparer » puis « Verrouillé » ; « Argent » apparaît deux fois en haut de l'onglet « Articles » ; blindage, moteur et canon sont listés à la fois dans « Équipements » et dans « Articles ».
## Tour n° 8 (nuit et météo)
- Phares de nuit : les sapins proches de la route virent au blanc (surexposés). L'intensité est dans `games/goofy/sky/sky.js` (`GS.head.intensity = (1 - GS.daylight) * 7`) : essayer 5. Orage, brouillard, neige, hélico et changement de véhicule : rien d'autre à signaler.
