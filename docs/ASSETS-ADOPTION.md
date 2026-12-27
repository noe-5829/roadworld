# Assets : règles et adoption

> Noé, 14 déc. : « Il faut utiliser les assets un maximum. »

## Règles
- **Bibliothèque d'abord** : avant de coder un arbre, une maison, un animal, un véhicule ou une arme, prendre le modèle de `assets/bibliotheque/` (catalogue : son `README.md`) ou de `assets/models/` (`galerie.html`). Coder à la main seulement s'il n'existe rien, et le dire dans `LIVRAISON.md`. Arcade reste en voxel fait en code.
- **Licences** : CC0 de préférence ; sinon OFL, MIT ou CC-BY (auteur à citer). **Jamais Kenney** pour du nouveau (choix de Noé), rien d'un jeu commercial.
- Chaque ressource ajoutée : une ligne (nom, auteur, licence, URL, usage) dans `assets/licenses/SOURCES-ET-LICENCES.md`, avec le fichier de licence du pack.
- **Formats** : GLB (≤ 20 000 triangles et ≤ 2 matériaux par véhicule), textures PNG/JPG ≤ 1024², polices WOFF2. Conversion : `chef/obj2glb.py`, `chef/fbx2glb.mjs`, `chef/gltf2glb.py`.
- **Hors connexion** : seuls partent les modèles dont le chemin complet `assets/bibliotheque/<dossier>/<nom>.glb` est écrit dans le code (ou listé dans `assets/bibliotheque/utilises.txt`).

## Packs d'assets : qui les utilise
| Dossier de `assets/bibliotheque/` | Usage |
|---|---|
| `nature-ultimate/`, `nature-simple/`, `arbres-stylises/` | arbres, rochers, plantes par biome |
| `village-medieval/`, `ferme-batiments/` | villages et fermes |
| `train/` | train décor de Libre |
| `transports/` | bus, taxi, ambulance, tram, vélos, feux, panneaux, cônes |
| `animaux-animes/` | faune animée de Libre et Chaos Road |
| `animaux-ferme-statiques/`, `dinosaures-statiques/` | animaux de ferme, monstres (animés par le code) |
| `assets/models/vehicles-quaternius/` | trafic et voitures achetables |

## Contraintes de rendu
- Charger chaque GLB **une fois** puis `InstancedMesh` (un lot par modèle et matériau), jamais un `clone` par arbre.
- Version simplifiée au-delà d'environ 80 m ; chargement différé après « Jouer ».

## Suivi
Mesure : `node tools/assets-usage.mjs`. Chaque `LIVRAISON.md` indique « assets utilisés : N modèles ».
