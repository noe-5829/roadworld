# Direction artistique

## 0. Principe : inspiration extrême, copie zéro
Noé adore la direction artistique de *Smashy Road: Wanted 2* et veut **s'en approcher le plus possible** — dans la limite de la légalité.

**On reprend (c'est de la direction artistique, des idées, pas des fichiers) :**
composition des écrans, emplacement et rôle de chaque élément de HUD, proportions, logique de palette (aplats saturés), style de police (pixel épais), forme des boutons et des cadres, rythme des animations, mécaniques de jeu, vue de dessus isométrique, monde en blocs, effets en cubes.

**On ne reprend JAMAIS :** leurs fichiers (modèles, textures, sons, polices exactes, images), leur logo ou leur nom (« Smashy », « Wanted »), leurs personnages et véhicules reproduits à l'identique, leur code. Les noms de véhicules, de personnages, de missions sont **originaux**. Les captures de `docs/reference/smashy/` servent d'étude : elles ne sont **jamais** copiées dans `assets/`, jamais commitées, jamais publiées.

Applications : **Menus, HUD, polices, icône, gameplay → on colle au plus près.** Véhicules et personnages → même esprit (blocs, couleurs vives) mais dessins originaux.

## 1. Couleurs (jetons dans `common/ui/tokens.css` — seule source)
Relevées sur les captures (aplats) et sur la palette de `bibliotheque_assets_arcade_threejs.html`, dont le jaune est quasi identique.
| Jeton | Valeur | Usage |
|---|---|---|
| `--rw-ink` | #12120e | contours noirs, ombres pleines, texte sur jaune |
| `--rw-night` | #171d26 | fond d'interface sombre |
| `--rw-paper` | #f4f2e9 | chiffres, textes clairs |
| `--rw-yellow` | #fad24c | fond d'écran-titre, récompense, bouton principal |
| `--rw-red` | #bc4a4b | gros bouton d'action (carré, bas droite) ; liseré clair `--rw-red-light` #e26858 |
| `--rw-red-deep` | #ac1f1d | carrosserie rouge, danger |
| `--rw-green` | #62c55b | chronomètre, succès |
| `--rw-money` | #65d69a | argent, billets |
| `--rw-teal` | #4ca983 | eau, parcs |
| `--rw-sky` | #47d6fd | ciel de l'icône |
| `--rw-blue` | #57b8f5 | accent, rareté « rare » |
| `--rw-lamp-blue/red` | #3b57c0 / #e24b4b | gyrophares et lampes de niveau de recherche |
| raretés | commun #9aa5a0 · rare #57b8f5 · épique #7657c6 · légendaire #cbb166 | fonds de la fiche véhicule/personnage |
| sols | `--rw-desert` #c29c68 · `--rw-asphalt` #7e6c5e | Arcade |
Thèmes (`data-theme`), accent : Arcade jaune #fad24c · Libre vert #5fc58a · Goofy violet #a777ff (l'orange est abandonné : décision de Noé du 6 décembre, thème changé dans `common/ui/tokens.css:74`). Un thème ne change que des variables.
Les agents peuvent **échantillonner** les captures pour affiner une valeur (puis la mettre dans `tokens.css` via la mission 2 — `docs/requests/`).

## 2. Typographie (identique dans le menu et les trois jeux)
- **Silkscreen** (OFL), jeton `--rw-font-pixel` : tout ce qui est court — titres, chiffres (score, argent, chrono), boutons, noms, raretés. Elle n'a que des capitales.
- **Pixelify Sans Medium** (OFL), jeton `--rw-font-text` : texte long (réglages, aide, descriptions). Désactiver les ligatures (`font-variant-ligatures: none`) : la ligature « fi » se lit comme un « A ».
- Aucune autre police, y compris dans les textes dessinés sur un canvas (panneaux, étiquettes 3D).
- Pas de lettres espacées en capitales décoratives. Tailles multiples de la grille de la police ; `image-rendering: pixelated` pour tout ce qui est pixel ; contour noir 1 à 2 px autour des chiffres blancs. Pas de contour noir sur un texte noir (touches `<kbd>`).
- Chiffres du HUD : **gros**, blancs avec contour noir, alignés à gauche du score ; chrono en vert avec petit « s ».

## 3. Interface (Arcade : au plus près ; Libre/Goofy : mêmes briques, thème adapté)
- **Formes** : angles droits ou « pixel » (marches), jamais de grand arrondi flou. **Contour noir 3–4 px**. **Ombre pleine** décalée (`4px 4px 0 ink`), jamais de flou, jamais de verre dépoli, jamais de dégradé.
- **Boutons** : gros (≥ 64 px de haut), aplat saturé, liseré clair intérieur en haut/gauche, plus foncé en bas/droite ; appui = descend de 2 px et perd l'ombre ; animation par paliers (`steps(4)`).
- **HUD Arcade** (mise en page de référence) : mini-carte carrée en haut à gauche (cadre noir épais) · score à sa droite · en dessous, deux cases carrées d'objets (emplacements) · rangée de **petites lampes bleu/rouge** en haut au centre = niveau de recherche (allumées = niveau actuel) · chronomètre en haut à droite (vert) · **gros bouton carré rouge** en bas à droite avec un pictogramme blanc. Tout se met à l'échelle de la fenêtre (`clamp`).
- **Fiches véhicule/personnage (garage)** : écran partagé en colonnes pleines hauteur, **chacune d'un aplat de la couleur de rareté**, modèle 3D qui tourne, **nom** en gros (blanc, pixel), **rareté** dessous, **trois barres de stats** avec pictogramme (moteur, protection, vie) sur fond sombre.
- **Garage complet (capture 07)** : fond **violet uni** (la couleur de rareté du véhicule affiché) · en haut à gauche : **nom** (« 4X4 »), **rareté** (« EPIC »), **trois barres de stats** avec pictogrammes (moteur, protection, cœur) · en haut au centre-droit : **compteur de collection** « 36/36 » en pixel blanc · **carrousel vertical** de véhicules : l'élu **grand** au centre qui tourne, les voisins **petits** au-dessus et en dessous · **colonne droite** = panneau sombre bleuté (`--rw-panel` #352f48) à contour clair : rangée de **4 compteurs de rareté** (vert, bleu, violet, or : icône de voiture + nombre possédé), bloc **UPGRADE** (titre blanc pixel, barre de progression entre deux icônes de niveau, **gros bouton violet « caddie »** pour acheter), **palette de couleurs 13 × 8** (pastilles carrées à coins nets, la sélection entourée d'un liseré vert vif) pour **repeindre** le véhicule · **boutons carrés gris** (`--rw-gray` #666666) à **contour blanc** : « jouer » (▶) en bas à gauche, « retour » (◀) en bas à droite.
- **Écran-titre** : fond jaune uni, logo à gros contour noir, véhicules en cubes alignés, ombres plates ; bouton Jouer massif.
- **Argent** : billets dessinés par nous en SVG/CSS (original), rebondissent, tournent sur l'axe Y, s'envolent vers le compteur qui défile chiffre par chiffre.
- **Pause** : fond assombri, carte centrale de même style, 4 gros boutons.
- Menu principal Road World : trois grandes tuiles (Libre, Goofy, Arcade), chacune de la couleur et du caractère de son jeu, même grille et mêmes boutons.

## 4. Univers 3D par jeu
| Jeu | Style | Notes |
|---|---|---|
| **Arcade** | Blocs / voxel, couleurs plates, **sans textures**, `MeshLambertMaterial` à aplats (ou couleurs de sommets), caméra **vue de dessus isométrique** (inclinaison ≈ 55°, FOV 30–35°, ~30 m visibles en largeur), **longues ombres plates** (lumière basse), débris en cubes, explosions en cubes orange/jaune puis cubes noirs | Villes en grille (blocs bas, toits à deux pentes ou plats, liserés blancs, touches orange), routes à tirets blancs, trottoirs beiges, passages piétons, stations, désert, eau turquoise |
| **Libre** | Réaliste et **beau** (GTA/Minecraft dans l'esprit) : lumière douce, ciel magnifique, brume, ombres propres, végétation riche ; matériaux simples (pas de photoréalisme lourd) | Quaternius (style choisi par Noé le 8 déc.) comme base ; les modèles Kenney actuels sont remplacés peu à peu ; complété par du procédural |
| **Goofy** | Look v17 conservé (voir `docs/LEGACY-V17.md`), menus/HUD refaits avec les briques communes | N'importe quoi permis : couleurs franches, humour |
Le `style` des véhicules et personnages (`'lowpoly' | 'voxel'`) se choisit à la création : Arcade = `voxel`, Libre = `lowpoly`, Goofy = les deux selon le cas.

## 5. Effets
Flammes (capot, épave) et étincelles lisibles ; **pas de fumée qui vient vers la caméra** ; **aucun son** ; débris en cubes (Arcade) ou éclats (autres) ; marques de pneus plates ; pas de bloom lourd ; flou de mouvement interdit.

## 6. Icône / favicon
Icône actuelle (`menu/icon/`) : un gros « R » en blocs jaunes à contour noir sur ciel turquoise, lisible en petit. Entièrement originale. Fichiers : SVG source, PNG 16/32/180/192/512/1024, `favicon.ico`, `.icns` (`menu/icon/make_icon.py`).
Encore ouvert : Noé doit dire si ce « R » lui convient (`QUESTIONS.md`) ; le backlog évoque aussi une grosse voiture simplifiée pour les petites tailles.

## 7. Ce qu'on ne fait pas
Verre dépoli, dégradés néon génériques, étiquettes en capitales espacées, ombres floues, arrondis « app mobile », icônes génériques de bibliothèque, infos inutiles à l'écran.
