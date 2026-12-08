# Livraison — textures, panneaux, villages vivants, reflets

## Fait (vérifié à l'écran ; `tools/check-imports.mjs` : OK)
- **Textures et matériaux** : `assets/textures/world-detail.png` (256², fabriquée par `assets/textures/make-world-textures.py`, aucune source externe, ligne ajoutée dans `SOURCES-ET-LICENCES.md`). Le sol reçoit du **grain** (herbe, terre, sable), des **taches de teinte** (qui cassent les aplats) et le **bitume** des gravillons, des fissures et des réparations. Le détail fin s'efface avec la distance. Déclarée dans `common/world/manifest.js` ; si elle manque, le sol reste uni.
- **Panneaux** (`common/world/signs.js`) : limites 30/50/70/90, virage, stop, flèche, entrée de village ; un tous les ~230 m à droite des grandes routes, lisibles dans les deux sens, hors villes. Construits en code.
- **Villages vivants** (`games/libre/villagers.js`) : des habitants marchent (et s'arrêtent) sur les trottoirs des villages (5 à 8) et des villes (16 à 22) quand on approche ; foule instanciée (peu d'appels de rendu), nombre selon la machine.
- **Reflets dans l'eau** (`common/world/water.js`, `water.setSky()`) : l'eau reflète le ciel (dégradé, soleil, nuages), plus fort de loin (Fresnel) ; Libre le repeint 2 fois par seconde selon l'heure et la météo. Vu au coucher du soleil : trace brillante du soleil.

## À savoir
- Le relief des routes vient de la texture (gravillons, fissures), pas d'un vrai relief 3D (pas de normales perturbées).
- Pas de voitures garées dans les villages (travail à faire avec l'Agent 8) ; pas de reflet des arbres ni des montagnes dans l'eau (seulement le ciel).
- Le panneau de village n'a pas de texte (pas de texture de texte) : une barre noire à la place du nom.
- Vu une fois, à 140 km/h, une bande de sol rayée traversant la route (z-fighting entre vue lointaine et proche à un changement de cellule) ; à revoir sur un vrai GPU.
- Pas mesuré sur un vrai Mac M1.
