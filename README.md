# Route Infinie

Jeu de conduite 3D (Three.js r128) en un seul fichier HTML : un monde libre où tu roules, tu casses, tu t'enrichis, et où la police s'en mêle si tu fais trop de dégâts. Pensé pour Mac M1 + Zen / Helium.

## Jouer
- **En ligne** : https://noe-5829.github.io/roadworld/ (une fois GitHub Pages activé, voir ci-dessous).
- **Hors ligne** : ouvre `index.html` dans le navigateur (le fichier est autonome). Entrée = Jouer.
- Les sources sont dans `src/` ; `python3 src/build.py` régénère `index.html` (le seul fichier dont le site a besoin).

## Activer GitHub Pages (une seule fois)
1. Sur GitHub, ouvre le dépôt `noe-5829/roadworld` → **Settings** → **Pages** (menu de gauche).
2. **Build and deployment** → *Source* : **Deploy from a branch**.
3. *Branch* : **main**, dossier **/ (root)** → **Save**.
4. Attends 1 à 2 minutes, puis recharge la page Settings → Pages : l'adresse du site s'affiche en haut, `https://noe-5829.github.io/roadworld/`.

Ensuite, chaque `git push` sur `main` met le site à jour tout seul (1 à 2 minutes). Le fichier `.nojekyll` est déjà là ; `index.html` à la racine est le lanceur.

## Touches
| Touche | Action |
|---|---|
| Z | avancer · A : avancer sans arrêt (croisière) |
| ← / → | tourner |
| S | freiner, puis **reculer** ; en vol : descendre (pas de marche arrière en vol) |
| Espace | drift (sol) · monter (vol) |
| Tab | nitro |
| Q / E / D | conduite normale / vol / turbo |
| F | descendre de la voiture · remonter (à côté d'elle) |
| C | rappeler la voiture (elle réapparaît près de toi) |
| 1 – 9 | boutique |
| V | changer de vue (intérieur, derrière, devant) |
| G | choisir l'image de Gabriel |
| A+Z+E (à peu près ensemble) ou H | masquer / réafficher le panneau |

## La v17 : un monde libre, façon Smashy Road
- **Dégâts et mort.** La voiture a des points de vie (100, 150 avec le Blindage). Faire exploser des voitures ou écraser des animaux ne te blesse pas ; la police, les murs, les arbres pris trop vite et le feu, si. Voiture détruite : écran « Remorquage » ; mort à pied : « Frais d'hôpital ». Dans les deux cas la note est de 5 % de ton argent, et tu repars au volant, sur place (remorqué sur la route si tu étais à l'eau).
- **Réparer en payant.** Boutique, touche 1 : remise à neuf sur place, 10 $ par point de vie. Une station-service (sur les routes) répare à 5 $ le point : arrête-toi sous l'auvent ; si l'argent manque, la réparation s'arrête et le dit.
- **À pied.** F pour descendre : tu marches, tu cours (Tab pour sprinter) et tu as ta propre vie (100 PV). Les passants et les policiers sont tous faits avec le même modèle de personnage (`js/43-people.js`), avec leurs tenues (civil, agent, GIGN). C rappelle la voiture n'importe où.
- **La police réagit à tes dégâts, pas à ta présence.** Chaque bêtise ajoute de la « recherche » : voiture qui explose (9), animal tué (3, 5 ou 7 selon sa rareté), passant écrasé (18), et encore plus si tu tues des agents ou détruis des voitures de police. Étoiles à 18 / 50 / 100 / 170 points ; la recherche retombe si tu te fais oublier. Il n'y a pas de fuite à réussir : tu te balades, et si tu en fais trop, ils arrivent.
  - Voiture de police (1 étoile), Intercepteur (3), Fourgon du GIGN (4, trois agents, fusil). Ils te foncent dessus, les agents descendent et te tirent dessus, remontent quand tu t'éloignes, et leurs voitures te font vraiment mal quand elles t'éperonnent. Les détruire rapporte 500 / 1 000 / 2 800 $.
  - Les gyrophares éclairent la nuit.
- **Boutique** (touches 1 à 9) : Réparer · Gabriel Vatal 300 $ · Pluie de météores 400 $ · Boss 500 $ · Chaos total 600 $ · Blindage 3 000 $ (+50 PV) · **Moteur renforcé 25 000 $** (+12 % de vitesse de pointe, +25 % d'accélération, prise d'air sur le capot) · **Canon automatique 100 000 $** · **Léviathan 1 000 000 $**. « Pluie de vaches » et « Brainrots » ont été retirés.
- **Canon automatique.** Une tourelle sur le toit (visible hors de la vue intérieure) vise et tire seule sur les policiers, leurs voitures et les ennemis à moins de 80 m, avec ligne de vue dégagée.
- **Léviathan** (le truc complètement abusé) : la voiture devient dorée, la tourelle passe à quatre canons à tir rapide, portée 150 m, missiles à tête chercheuse qui explosent sur la cible, vitesse de pointe +20 %. Il garde le canon.
- **Véhicules sur la route** : berline, taxi (jaune), sportive, pick-up, fourgonnette, ambulance, bus, camion. Gabarits, couleurs et vitesses différents ; la ville et la campagne n'ont pas la même circulation.
- **Marche arrière** : S freine puis recule (feux blancs à l'arrière) ; en vol, S descend. On ne peut plus se coincer en ville.
- **Vue intérieure** : un seul sapin, centré.
- **Panneau d'aide à gauche** (touches + boutique) : hauteur adaptée à l'écran (voir plus bas) ; **Nouvelle partie** sur l'écran d'accueil (deux clics rapprochés) efface la sauvegarde.
- Les gains, la boutique et les améliorations sont mémorisés par le navigateur (`localStorage`).

## Ajouts de la v16 : biome Ville
- `js/65-city.js` : une ville environ tous les 3,6 km de route (grille de blocs, tours vitrées, immeubles, commerces à néons, parcs, lampadaires, passages piétons). L'autoroute devient l'avenue centrale ; le relief est aplati.
- **Passants** (jusqu'à 34) : marchent de trottoir en trottoir, traversent aux passages piétons, fuient la voiture rapide. Les écraser rapporte 12 $ (×3 rare, ×10 légendaire), combo jusqu'à ×5 (4 s).
- **Voitures de ville** (jusqu'à 22) : roulent à droite, tournent aux carrefours, certaines sont garées ; elles explosent comme le trafic.
- **En ville : conduite normale seulement** (vol E et turbo D refusés ; si on arrive en volant, retour au sol). Le nitro marche toujours.
- Nuit : fenêtres allumées, flaques de lumière chaude sous les lampadaires (disques additifs, aucun coût).
- Options d'URL : `?city` démarre 560 m avant la première ville ; `?nocity` désactive les villes. Console : `window.__city`.

## Ajouts de la v15 : le monde se peuple
- **Villages et bâtiments** (`js/23-structures.js`, `js/24-sites.js`) : maisons, églises, granges et silos, moulins à vent, cabanes de taïga, igloos, adobe, ville western, cases de savane, château d'eau, temples de jungle, cabane de sorcière. Chaque genre apparaît dans les biomes qui lui vont ; tout est fabriqué une seule fois (gabarits) et fusionné par chunk. De nuit, les fenêtres, enseignes et lampes s'allument.
- **Station-service** (rare) : auvent, pompes, garage, grande enseigne. S'y arrêter (< 9 m/s, au sol) remet la carrosserie à neuf, recharge le nitro et, depuis la v17, répare les points de vie contre de l'argent.
- **Bord de route** : balises tous les 24 m, bornes, poteaux téléphoniques avec fils. Tout ce qui est construit est solide.

## Ajouts de la v14
- **Carrosserie qui s'abîme** : chaque choc enfonce la tôle, arrache la peinture, brise la vitre ; un capot très abîmé fume (`js/42-damage.js`).
- **Arbres solides en vol** : le tronc compte au sol ; en vol, le houppier aussi. Le turbo saute par-dessus tout. Déplacement par pas de 2 m max : rien n'est traversé.
- **Nuit lente** : cycle de 16 min 40 réglable dans `DAY_PLAN` (`js/00-core.js`). La partie démarre en matinée.

## Ajouts de la v13
- Toujours visibles : argent (haut droite), vitesse + nitro (bas gauche). Le panneau de gauche se masque avec A+Z+E ou H.
- Une explosion de voiture te propulse vers l'avant. Des ailes se déplient en mode vol (E). Biome « Forêt de bouleaux ».
- Image de Gabriel Vatal (sur sa tête) : touche G ou glisser-déposer sur la fenêtre, ou une image dans `src/gabriel/` puis `python3 src/build.py` (voir `src/gabriel/LISEZ-MOI.txt`).

### Compteurs et mise en page du panneau
Argent et compteurs de morts (animaux, voitures, passants, policiers) ont **exactement** la même taille (variable CSS `--cnt` : 52 / 44 / 38 px, seuils de hauteur 960 et 830 px). Le panneau liste les touches dans l'ordre d'importance et `fitKeys()` (`js/80-display.js`) masque les dernières lignes si la fenêtre est trop basse : il ne chevauche jamais le bloc vitesse / nitro. Vérifié de 640 à 1080 px de haut.

## Architecture
- `src/index.html` : page de dev (balises `ui:` / `js:` lues par `build.py`)
- `src/css/style.css`
- `src/js/` (ordre de chargement, tout dans une seule portée : un nom global ne doit exister qu'une fois) :
  - `00-core` monde, biomes · `10-rendering` · `11-sky` · `20-terrain-shader` · `21-models` · `22-chunks`
  - `23-structures` · `24-sites` bâtiments, villages, bord de route
  - `30-state` · `31-tools` · `40-player-car` · `41-audio` · `42-damage` carrosserie et réparation
  - `43-people` modèle de personnage (civil, agent, GIGN)
  - `50-traffic` véhicules · `51-particles` · `52-animals`
  - `60-economy` argent, sauvegarde · `61-entities` · `62-shop` boutique · `63-gabriel` · `64-survival` vie, mort, réparation, moteur, blindage · `65-city`
  - `66-police` recherche, voitures et agents de police · `67-foot` marche à pied · `68-cannon` canon et Léviathan
  - `70-simulation` physique · `80-display` caméra, HUD · `81-menu` · `90-boot` boucle, pause
- `src/build.py` → `index.html` à la racine (tout inliné : three.js, polices, icône)
- `src/tools/make_icon.py` → `src/icon/RouteInfinie.icns`
- Console de debug : `window.__rd` (joueur, police, boutique, `step`, `frame`…)

## Optimisation (Mac M1)
Terrain en chunks + culling, végétation instanciée, meshes fusionnés, résolution adaptative (descend seulement), écritures DOM seulement si changement, pause complète (rendu + audio) quand l'onglet est caché ou sans focus. Les gyrophares sont de simples sprites (aucune lumière dynamique).

## Icône Mac
Finder : ouvre `src/icon/icon-1024.png` dans Aperçu, Cmd+A, Cmd+C ; Cmd+I sur le fichier HTML, clique la petite icône en haut à gauche, Cmd+V.

## Voitures plus réalistes (modèles libres à télécharger)
Kenney Car Kit, Quaternius, Poly Pizza, OpenGameArt (CC0), au format .glb.
