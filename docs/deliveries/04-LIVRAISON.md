# Livraison 08-A — véhicules : trafic joli (Quaternius) et voiture finale

## MESSAGE POUR LE CHEF
1. **Voitures en style Quaternius uniquement** (retour de Noé) : les 7 voitures de `assets/models/vehicles-quaternius/` sont toutes utilisées en `lowpoly` (`sedan`, `berline_b`, `sport`, `coupe`, `suv`, `taxi`, `police_patrol`), **repeignables** (sauf taxi et police) et avec leurs **4 roues séparées du corps** pour tourner et braquer. **Kenney n'est plus utilisé** (ni modèles, ni débris : les pièces qui partent sont construites en code). Chargement par `ctx.loader` via `common/vehicles/manifest.js` (format du contrat §9), une seule fois.
2. **Ce qui manque** (reste en modèles faits en code, plus « boîtes ») : pick-up, fourgon, ambulance, camion de livraison, camion, bus, camion de pompiers, camion-poubelle, moto, tracteur, et des voitures en plus pour varier le trafic. Il faut que Noé dépose un ou deux packs Quaternius de véhicules / camions (CC0) dans `assets-a-trier/` — détail et marche à suivre dans `docs/requests/8-chef-packs-vehicules-quaternius.md` (je n'ai pas pu ouvrir quaternius.com d'ici pour donner le nom exact).
3. **Voiture finale de Goofy** : 4e look de `evolution`, `tier: 3`, **Bolide X** (nom provisoire) ; c'est le jeu qui décide de l'achat après ~5 h. API inchangée.
4. Les tâches « pas de freinage en l'air », « rotation en l'air » et « rotor » étaient déjà livrées dans le zip précédent (08). Restent à faire dans les prochains zips : **collisions voiture contre voiture et dégâts du joueur**, puis **les armes montées**.

## En clair (pour Noé)
- Le trafic des jeux « Libre » et « Goofy » utilisera de belles voitures Quaternius (7 modèles, couleurs au choix) au lieu des voitures en boîtes, dès que le jeu appelle `preloadVehicles` (note `docs/requests/8-jeux-preload-modeles-glb.md`).
- Les camions, bus, fourgons, motos restent faits en code tant que tu n'as pas déposé un pack Quaternius de véhicules.
- La voiture d'évolution de Goofy a maintenant 4 looks : la verte moche, la rouge, la jaune et le Bolide X.
- Captures : `common/vehicles/demo/captures/` (9 images).

## Fait
`glb.js` (Quaternius seulement, séparation des roues par composantes connexes pneu + jante), `manifest.js`, `catalog-glb.js` (`berline_b`, `coupe`), `catalog-evo.js` (tier 3), `damage.js` (débris en code), `traffic.js` (le style `lowpoly` favorise les voitures Quaternius et rend rares les modèles en boîtes), `AGENT.md`, démo et captures.

## Mesuré (Three r128 sous Node, sans GPU)
- 7 modèles : 4 roues séparées chacun (rayon 0,26 à 0,34 m), 3 000 à 4 900 triangles (niveau normal), 5 900 à 9 700 au niveau haut ; roues qui tournent et braquent.
- Dégâts, débris, réparation, vue intérieure, sapin : essayés sur les 7 modèles ; 39 modèles se créent en lowpoly et en blocs ; feux arrière rouges sur tous.
- `tools/check-imports.mjs` et `tools/check-licenses.mjs` : OK.

## Pas fait / limites
Pas de navigateur ni de carte graphique : captures par mon moteur de rendu maison. Le trafic ne sera plus joli que lorsque les jeux appellent `preloadVehicles`.
