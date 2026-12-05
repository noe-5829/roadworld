# Ressources (modèles, textures, polices, sons, interface)

## Règles
- Licence **CC0 de préférence** ; sinon OFL (polices), MIT (bibliothèques) ou CC-BY (attribution obligatoire, à lister). Pas de ressource sans licence claire.
- Garde le fichier de licence fourni avec chaque pack (`assets/licenses/<pack>-License.txt`) et ajoute **une ligne** à `assets/licenses/SOURCES-ET-LICENCES.md` : nom · auteur · licence · URL · où elle est utilisée.
- **Aucune ressource du jeu Smashy Road** ni d'aucun jeu commercial. Les captures de référence ne sont jamais dans `assets/`.
- Formats : modèles **GLB** (convertir FBX/OBJ), textures PNG/JPG ≤ 1024², polices WOFF2, sons OGG/MP3 courts.

## État : les modèles sont dans le dépôt (`assets/models/`, voir son README.md)
GLB prêts à l’emploi pour les 4 packs de modèles ; le Realistic Car Pack est converti en GLB. Le UI Pack n’est pas copié (l’interface est dessinée par code).

## Inventaire fourni par Noé (zip « jeux aset »)
| Pack | Auteur | Licence | Contenu | Pour |
|---|---|---|---|---|
| Car Kit 3.1 | Kenney | CC0 | **50 modèles** de véhicules low-poly en **GLB**, OBJ et FBX (+ roues, accessoires) | mission 4 |
| Realistic Car Pack (Nov 2018) | Quaternius | CC0 (fichier de licence inclus) | **7 modèles** (berline, sportive, SUV, taxi, **police**…) en FBX/OBJ/Blend — **pas de GLB, à convertir** | mission 4 |
| City Kit Roads | Kenney | CC0 | **95 modèles** GLB : routes modulaires, panneaux, feux | mission 5 |
| City Kit Suburban 2.0 | Kenney | CC0 | **40 modèles** GLB : maisons, quartier résidentiel | mission 5 |
| Nature Kit | Kenney | CC0 | **329 modèles** GLB : arbres, rochers, végétation (choisir un sous-ensemble) | mission 5 |
| UI Pack | Kenney | CC0 | 400+ éléments d'interface PNG/SVG | mission 2 (base, à restyler) |

## Bibliothèque d'idées (`docs/ASSETS/bibliotheque_assets_arcade_threejs.html`)
Fournie par Noé : sélection de ressources libres pour un jeu arcade low-poly. À retenir :
- **Polices** : Lilita One (titres, arrondie), Fredoka (texte), Bungee (très court) — toutes OFL. *Décision du chef : pour coller aux captures de référence, police pixel (voir `DESIGN.md`) pour les titres et chiffres ; Fredoka pour le texte long.*
- **Sons** : Kenney Interface Sounds, Impact Sounds, Digital Audio (CC0). Le son est la priorité la plus basse.
- **Textures/éclairage** : Poly Haven (CC0), avec parcimonie.
- **Autres** : Quaternius Cars Pack / LowPoly Modular Street (CC0 indiqué sur leur page) — **vérifier la licence au téléchargement**.
- **Palette de départ** : #171D26 #FFD34E #65D69A #57B8F5 #F05B58 #F4F2E9 (intégrée à `tokens.css`).
- **Billets** : à dessiner nous-mêmes en SVG/CSS (animation : petit rebond, rotation sur Y, envol vers le compteur).
- **Organisation conseillée** : `assets/{models,textures,fonts,ui,audio,licenses}` — c'est la nôtre.

## Où mettre quoi
`assets/models/vehicles/` (4) · `assets/models/{roads,buildings,nature}/` (5) · `assets/fonts/` `assets/ui/` (2) · `assets/audio/` (1) · `assets/textures/` (5). Chaque module déclare ses ressources dans son `manifest.js`.

## Conversion
Les FBX/OBJ → GLB : script Node ou Blender en ligne de commande si disponible ; sinon utiliser les **glTF/GLB déjà inclus** dans les packs Kenney (le Car Kit et le Nature Kit en fournissent). Écrire le script de conversion dans `tools/` du propriétaire (mission 1 pour l'outillage général).
