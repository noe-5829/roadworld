# Sources et licences des ressources

Une ligne par ressource ajoutée (ne réécris pas les lignes des autres). Garde le fichier de licence d'origine à côté (`assets/licenses/<pack>-License.txt`).

| Ressource | Auteur | Licence | URL | Utilisée dans |
|---|---|---|---|---|
| Three.js r128 | mrdoob et contributeurs | MIT | https://threejs.org | tout le projet (`vendor/three/`), voir `three-LICENSE.txt` |
| Realistic Car Pack (Nov 2018), converti OBJ→GLB (`chef/obj2glb.py`) | Quaternius | CC0 1.0 (`quaternius-realistic-cars-License.txt`) | https://quaternius.com | `assets/models/vehicles-quaternius/` (pas encore utilisé par un jeu) |
| Kenney Car Kit 3.1 | Kenney | CC0 1.0 (`kenney-car-kit-License.txt`) | https://kenney.nl/assets/car-kit | `assets/models/vehicles/` (pas encore utilisé par un jeu) |
| Kenney City Kit (Roads) 2.2 | Kenney | CC0 1.0 (`kenney-city-roads-License.txt`) | https://kenney.nl/assets/city-kit-roads | `assets/models/roads/` (Libre, Arcade, et Goofy via `common/world/`) |
| Kenney City Kit (Suburban) 2.0 | Kenney | CC0 1.0 (`kenney-suburban-License.txt`) | https://kenney.nl/assets/city-kit-suburban | `assets/models/buildings/` (Libre, Arcade, et Goofy via `common/world/`) |
| Kenney Nature Kit (sous-ensemble) | Kenney | CC0 1.0 (`kenney-nature-License.txt`) | https://kenney.nl/assets/nature-kit | `assets/models/nature/` (Libre, Arcade, et Goofy via `common/world/`) |
| Silkscreen Regular (converti TTF → WOFF2, glyphes inchangés) | The Silkscreen Project Authors | SIL OFL 1.1 (`assets/fonts/Silkscreen-OFL.txt`) | https://github.com/googlefonts/silkscreen | police pixel de l'interface : titres, chiffres, boutons (mission 2) |
| Pixelify Sans Medium (converti TTF → WOFF2, glyphes inchangés) | The Pixelify Sans Project Authors | SIL OFL 1.1 (`assets/fonts/PixelifySans-OFL.txt`) | https://github.com/eifetx/Pixelify-Sans | texte de l'interface (mission 2) |
| Icône, logo, vignettes du menu, pictogrammes, billet | Road World (mission 2) | dessins originaux du projet, faits par code (`menu/icon/make_art.py`, `common/ui/icons.js`) | — | menu, interface |
| Three.js r128, examples/js (GLTFLoader) | mrdoob et contributeurs | MIT (`three-LICENSE.txt`) | https://threejs.org | `vendor/three/` (chargement des modèles .glb) |
| Anton (Regular), anciennes polices de la v17 | Vernon Adams | SIL OFL 1.1 (`assets/licenses/legacy-fonts-OFL.txt`) | https://fonts.google.com/specimen/Anton | `legacy/src/fonts/anton.woff` (version d'archive uniquement) |
| Fira Sans (400, 500, 600, 700), anciennes polices de la v17 | The Mozilla Foundation, Telefonica S.A., Carrois Corporation | SIL OFL 1.1 (`assets/licenses/legacy-fonts-OFL.txt`) | https://github.com/mozilla/Fira | `legacy/src/fonts/fira*.woff` (version d'archive uniquement) |
| world-detail.png | généré par `assets/textures/make-world-textures.py` (bruit calculé, Agent 1) | aucune source externe (domaine public) | — | grain du sol et bitume de `common/world/` |
| fusil-assaut.glb (Assault Rifle) | Zsky (trouvé sur Sketchfab, dépôt de Noé) | **licence à confirmer** (probablement CC-BY : crédit à Zsky) | — | `assets/models/weapons/fusil-assaut.glb` (arme du personnage à pied, non branchée) |
