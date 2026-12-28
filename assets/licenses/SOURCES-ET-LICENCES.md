# Sources et licences des ressources

Une ligne par ressource ajoutée (ne réécris pas les lignes des autres). Garde le fichier de licence d'origine à côté (`assets/licenses/<pack>-License.txt`).

| Ressource | Auteur | Licence | URL | Utilisée dans |
|---|---|---|---|---|
| Three.js r128 | mrdoob et contributeurs | MIT | https://threejs.org | tout le projet (`vendor/three/`), voir `three-LICENSE.txt` |
| Realistic Car Pack (Nov 2018), converti OBJ→GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-realistic-cars-License.txt`) | https://quaternius.com | `assets/models/vehicles-quaternius/` (voitures de `common/vehicles/`) |
| Kenney City Kit (Roads) 2.2 | Kenney | CC0 1.0 (`kenney-city-roads-License.txt`) | https://kenney.nl/assets/city-kit-roads | `assets/models/roads/` (monde de Libre, `common/world/`) |
| Kenney City Kit (Suburban) 2.0 | Kenney | CC0 1.0 (`kenney-suburban-License.txt`) | https://kenney.nl/assets/city-kit-suburban | `assets/models/buildings/` (monde de Libre, `common/world/`) |
| Kenney Nature Kit (sous-ensemble chargé par le monde) | Kenney | CC0 1.0 (`kenney-nature-License.txt`) | https://kenney.nl/assets/nature-kit | `assets/models/nature/` (monde de Libre, `common/world/`) |
| Silkscreen Regular (converti TTF → WOFF2, glyphes inchangés) | The Silkscreen Project Authors | SIL OFL 1.1 (`assets/fonts/Silkscreen-OFL.txt`) | https://github.com/googlefonts/silkscreen | police pixel de l'interface : titres, chiffres, boutons (mission 2) |
| Pixelify Sans Medium (converti TTF → WOFF2, glyphes inchangés) | The Pixelify Sans Project Authors | SIL OFL 1.1 (`assets/fonts/PixelifySans-OFL.txt`) | https://github.com/eifetx/Pixelify-Sans | texte de l'interface (mission 2) |
| Icône, logo, vignettes du menu, pictogrammes, billet | Road World (mission 2) | dessins originaux du projet, faits par code (`menu/icon/make_art.py`, `common/ui/icons.js`) | — | menu, interface |
| Three.js r128, examples/js (GLTFLoader) | mrdoob et contributeurs | MIT (`three-LICENSE.txt`) | https://threejs.org | `vendor/three/` (chargement des modèles .glb) |
| meshoptimizer (décodeur `meshopt_decoder.js`, WebAssembly) | Arseny Kapoulkine | MIT (`vendor/meshopt/LICENSE.md`) | https://github.com/zeux/meshoptimizer | `vendor/meshopt/` (lecture des .glb compressés EXT_meshopt_compression) |
| world-detail.png | généré par `assets/textures/make-world-textures.py` (bruit calculé, Agent 1) | aucune source externe (domaine public) | — | grain du sol et bitume de `common/world/` |
| 50 LowPoly Guns (fusil d'assaut n° 1), repris en GLB de https://github.com/Touhid-HZ/shooter-asset-library | Quaternius | CC0 1.0 (`quaternius-armes-License.txt`) | https://quaternius.com | `assets/models/weapons/fusil-assaut-quaternius.glb` |
| Ultimate Nature Pack (Jun 2019), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-nature-ultimate-License.txt`) | https://quaternius.com | `assets/bibliotheque/nature-ultimate/` (voir `assets/bibliotheque/README.md`) |
| Simple Nature Pack (Dec 2016), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-nature-simple-License.txt`) | https://quaternius.com | `assets/bibliotheque/nature-simple/` (voir `assets/bibliotheque/README.md`) |
| Textured Stylized Trees (May 2020), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-arbres-stylises-License.txt`) | https://quaternius.com | `assets/bibliotheque/arbres-stylises/` (voir `assets/bibliotheque/README.md`) |
| Farm Buildings (Sept 2018), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-ferme-batiments-License.txt`) | https://quaternius.com | `assets/bibliotheque/ferme-batiments/` (voir `assets/bibliotheque/README.md`) |
| Medieval Village Pack (Dec 2020), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-village-medieval-License.txt`) | https://quaternius.com | `assets/bibliotheque/village-medieval/` (voir `assets/bibliotheque/README.md`) |
| Train Pack (April 2019), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-train-License.txt`) | https://quaternius.com | `assets/bibliotheque/train/` (voir `assets/bibliotheque/README.md`) |
| Ultimate Animated Animals (July 2021), converti en GLB (`chef/obj2glb.py`, `chef/gltf2glb.py`) | Quaternius | CC0 1.0 (`quaternius-animaux-animes-License.txt`) | https://quaternius.com | `assets/bibliotheque/animaux-animes/` (voir `assets/bibliotheque/README.md`) |
| Farm Animals (Quaternius), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-animaux-ferme-statiques-License.txt`) | https://quaternius.com | `assets/bibliotheque/animaux-ferme-statiques/` (voir `assets/bibliotheque/README.md`) |
| Dinosaur Animated Pack (Dec 2018), converti en GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-dinosaures-statiques-License.txt`) | https://quaternius.com | `assets/bibliotheque/dinosaures-statiques/` (voir `assets/bibliotheque/README.md`) |
| Public Transport Pack (Feb 2017), converti en GLB (`chef/obj2glb.py`, couleurs choisies par nom de matériau) | Quaternius | CC0 1.0 (`quaternius-transports-License.txt`) | https://quaternius.com | `assets/bibliotheque/transports/` (voir `assets/bibliotheque/README.md`) |
