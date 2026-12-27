# Direction des jeux et direction artistique

## 1. Les jeux (décisions de Noé)
| Jeu | Rôle | Monde | Graphismes |
|---|---|---|---|
| **Libre** | Balade en voiture, le plus joli possible : cascades, villages, paysages, petits easter eggs. Ni police ni monstres ; l'argent sert à améliorer la voiture. | commun | aucune concession, mais dans un navigateur |
| **Chaos Road** (`games/goofy`) | Libre **+ n'importe quoi** : police à tuer, argent, boutique, armes, monstres, gore, triche. | commun (à terme) | concessions possibles pour la fluidité |
| **Arcade** | Au plus près de *Smashy Road: Wanted 2*. Totalement indépendant. | à part | voxel |

Libre et Chaos Road partagent carte, véhicules, personnages, effets et ciel, **pas** la sauvegarde. Ce qui sert aux deux va dans `common/`.

**Chaos Road** garde l'âme de l'ancien jeu « Route Infinie » : on fait n'importe quoi, sans réfléchir (Gabriel Vatal, météores, chaos, canon). La voiture finale s'appelle Bolide X (nom provisoire), achetable après environ 5 h, jamais donnée. Pas de zones à débloquer : seule la difficulté monte (police, monstres). Araignée géante et un monstre par biome. Pas de « brain rot ».

**Libre** : le train est un décor (navette sans conducteur, on ne monte pas dedans).

## 2. Inspiration extrême, copie zéro (Arcade)
On reprend les **idées** : composition des écrans, place du HUD, proportions, palette en aplats, police pixel, boutons et cadres, rythme des animations, mécaniques, vue isométrique, monde en blocs, effets en cubes.
On ne reprend **jamais** : leurs fichiers (modèles, textures, sons, polices, images), leur logo, leurs noms (« Smashy », « Wanted »), leurs personnages ou véhicules à l'identique, leur code. Les captures de référence servent d'étude : jamais dans `assets/`, jamais commitées.

## 3. Couleurs (`common/ui/tokens.css` = seule source)
| Jeton | Valeur | Usage |
|---|---|---|
| `--rw-ink` | #12120e | contours, ombres pleines, texte sur jaune |
| `--rw-night` | #171d26 | fond d'interface sombre |
| `--rw-paper` | #f4f2e9 | chiffres, textes clairs |
| `--rw-yellow` | #fad24c | écran-titre, récompense, bouton principal |
| `--rw-red` / `--rw-red-light` | #bc4a4b / #e26858 | gros bouton d'action et son liseré |
| `--rw-red-deep` | #ac1f1d | carrosserie rouge, danger |
| `--rw-green` | #62c55b | chronomètre, succès |
| `--rw-money` | #65d69a | argent |
| `--rw-teal` · `--rw-sky` · `--rw-blue` | #4ca983 · #47d6fd · #57b8f5 | eau · ciel · accent |
| raretés | commun #9aa5a0 · rare #57b8f5 · épique #7657c6 · légendaire #cbb166 | fiches véhicule |

Accent par thème (`data-theme`) : Arcade jaune #fad24c · Libre vert #5fc58a · Chaos Road violet #a777ff (pas d'orange). Un thème ne change que des variables.

## 4. Typographie
- **Silkscreen** (`--rw-font-pixel`) : titres, chiffres, boutons, noms. Capitales seulement.
- **Pixelify Sans Medium** (`--rw-font-text`) : texte long. `font-variant-ligatures: none` (la ligature « fi » se lit « A »).
- Aucune autre police, canvas compris. Tailles multiples de la grille, `image-rendering: pixelated`, contour noir 1–2 px sur les chiffres blancs, jamais sur un texte noir.

## 5. Interface
- Angles droits ou « pixel », **contour noir 3–4 px**, **ombre pleine** `4px 4px 0` ; jamais de flou, de verre dépoli ni de dégradé.
- **Boutons** ≥ 64 px de haut, aplat saturé, liseré clair en haut à gauche, sombre en bas à droite ; appui = descend de 2 px ; animation `steps(4)`.
- **HUD Arcade** : mini-carte carrée en haut à gauche, score à droite, deux cases d'objets dessous ; lampes bleu/rouge de recherche en haut au centre ; chrono vert en haut à droite ; gros bouton rouge en bas à droite. Échelle par `clamp`.
- **HUD Chaos Road et Libre** : VIE à gauche, vitesse au centre, NITRO à droite.
- **Étoiles de police** : vraies étoiles à 5 branches, jaunes si acquises, contour sinon, clignotantes pendant la recherche (Chaos Road 0–5, Arcade 0–6).
- **Garage** : fond de la couleur de rareté ; nom, rareté et trois barres (moteur, protection, vie) en haut à gauche ; carrousel vertical avec l'élu grand qui tourne ; panneau sombre à droite (compteurs de rareté, amélioration, peinture) ; jouer (▶) en bas à gauche, retour (◀) en bas à droite.
- **Écran-titre** : jaune uni, logo à gros contour, véhicules en cubes, bouton Jouer massif.
- **Argent** : billets dessinés par nous, qui s'envolent vers le compteur.
- **Menu pause** : un seul (Échap), carte centrale, avec la boutique ; pas d'overlays en jeu ni au démarrage.

## 6. Univers 3D
| Jeu | Style |
|---|---|
| Arcade | blocs, aplats sans textures (`MeshLambertMaterial`), vue isométrique (≈ 55°, FOV 30–35°), longues ombres plates, explosions en cubes |
| Libre | réaliste et beau : lumière douce, beau ciel, brume, végétation riche, matériaux simples ; assets Quaternius (**jamais Kenney**) ; jamais d'arbres roses ou violets |
| Chaos Road | couleurs franches, humour, gore assumé ; menus et HUD avec les briques communes |

## 7. Effets et interdits
Flammes sur le capot, **jamais de fumée vers la caméra** ; **aucun son** ; marques de pneus plates ; ni bloom lourd ni flou de mouvement.
Interdits : verre dépoli, néons génériques, étiquettes en capitales espacées, ombres floues, arrondis d'application mobile, icônes de bibliothèque, informations inutiles.

## 8. Icône
Un « R » jaune à contour noir sur ciel turquoise (`menu/icon/`, `make_icon.py`).

## 9. Pièges de rendu (Three r128)
Les couleurs hexadécimales brutes sont lues comme linéaires (délavées) : passer par `color(hex)`. Des matériaux créés à la volée figent le changement de vue : préchauffer (`warmCameraModes`).
