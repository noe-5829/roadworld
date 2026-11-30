# Route Infinie

Jeu de conduite 3D (Three.js r128) en un seul fichier HTML. Pensé pour Mac M1 + Zen / Helium.

## Jouer
Ouvre `index.html` (autonome, fonctionne hors ligne). Entrée = Jouer. Les sources sont dans `src/` ; `python3 src/build.py` régénère `index.html`.

## Touches
A croisière · Z avancer · E voler · D turbo · Q normal · S freiner / descendre (jamais de marche arrière)
Espace : monter (vol) / drift (sol) · Tab : nitro · ←/→ : tourner · V : vue
G : choisir l'image de Gabriel (Maj+G la retire) · 1-6 : boutique · A+Z+E (à peu près ensemble) ou H : masquer / réafficher le panneau

## Ajouts de la v13
- Toujours visibles : argent (haut droite), vitesse + nitro (bas gauche). Le panneau de gauche (compteurs de kills, boutique, touches) se masque / réaffiche avec A+Z+E ou H.
- Une explosion de voiture te propulse vers l'avant. Des ailes sortent et se déplient en mode vol (E).
- Biome « Forêt de bouleaux » ; plus aucun arbre rose.
- Image de Gabriel Vatal (sur sa tête, taille adaptée au format) : touche G ou glisser-déposer sur la fenêtre (mémorisé par le navigateur), ou une image dans `gabriel/` puis `python3 build.py`. Détails dans `gabriel/LISEZ-MOI.txt`.

## Ajouts de la v14
- **Carrosserie qui s'abîme** : chaque choc (arbre, rocher, voiture) enfonce la tôle à l'endroit touché, arrache la peinture (tôle claire et suie), brise la vitre, et un capot très abîmé fume. 100 % visuel : la voiture va aussi vite et réagit pareil. Code : `js/42-damage.js` (+ `refineGeo` / `makeDentable` dans `js/31-tools.js`).
- **Arbres solides en vol** : le tronc compte au sol ; en vol (E), le houppier aussi (on passe dessous ou dessus). Le turbo (D) saute par-dessus les arbres, rochers et bâtiments tout seul. Le déplacement se fait par pas de 2 m max : rien n'est traversé même à grande vitesse.
- **Nuit lente** : cycle de 16 min 40 réglable dans `DAY_PLAN` (`js/00-core.js`) : plein jour 5 min, tombée de la nuit 4 min, nuit noire 6 min, aube 1 min 40. La partie démarre en matinée.

## Ajouts de la v15 : le monde se peuple
- **Villages et bâtiments** (`js/23-structures.js`, `js/24-sites.js`) : maisons (plaines, forêts), bâtiments à étages, églises, granges et silos, moulins à vent (pales animées), cabanes de taïga, igloos et bonshommes de neige, maisons d'adobe (désert), ville western (saloon, shérif, banque), cases de savane, château d'eau, temples de jungle moussus, cabane de sorcière (marais). Chaque genre apparaît dans les biomes qui lui vont ; les villages se forment le long des routes, les trouvailles isolées sont à 60 m au moins d'une route. Tout est fabriqué une seule fois (gabarits), fusionné par chunk (3 meshes) : coût minime. De nuit, les fenêtres s'allument (une partie seulement), les enseignes et les lampes aussi.
- **Station-service** (rare, sur les routes) : auvent, pompes, garage, grande enseigne. S'y arrêter (< 9 m/s, au sol) remet la carrosserie à neuf et recharge le nitro (`updateRepair`, `js/42-damage.js`).
- **Bord de route** : balises tous les 24 m, bornes rouge et blanc, poteaux téléphoniques avec fils qui pendent. Tout ce qui est construit est solide (on rebondit dessus, la tôle se froisse).
- Pas de maison, poteau ni balise dans une ville (voir plus bas).

## Ajouts de la v16 : biome Ville
- `js/65-city.js` (fichier fourni, intégré par 8 crochets : voir `BIOME-VILLE.txt`) : une ville environ tous les 3,6 km de route (grille de blocs, tours vitrées au centre, immeubles, commerces à néons, parcs, lampadaires, passages piétons). L'autoroute devient l'avenue centrale ; le relief est aplati, plus d'arbres sauvages dedans.
- **Passants** (jusqu'à 34) : marchent de trottoir en trottoir, traversent aux passages piétons, fuient la voiture rapide. Les écraser rapporte 12 $ (×3 rare, ×10 légendaire, comme les animaux), combo jusqu'à ×5 si on enchaîne (4 s). Compteur « passants » dans le panneau, même taille que les autres.
- **Voitures de ville** (jusqu'à 22) : roulent à droite, tournent aux carrefours, certaines sont garées. Elles explosent comme le trafic (mêmes gains, épave projetée, bosse sur ta carrosserie).
- **En ville : conduite normale seulement** (vol E et turbo D refusés ; si on arrive en volant, retour au sol). Le nitro (Tab) marche toujours.
- Immeubles, lampadaires et arbres des parcs sont solides ; la tôle se froisse (visuel seulement).
- **Panneau** : étiquette et teinte « Ville » (béton et bitume) tant qu'on est dedans.
- **Nuit** : fenêtres allumées, flaques de lumière chaude sous les lampadaires (disques additifs, pas de vraies lumières : aucun coût).
- Adaptations par rapport au fichier d'origine : bosses de carrosserie sur chocs, épaves qui volent, béton plus sombre et grain du sol atténué, lampadaires qui éclairent le sol, panneau (thème n°10), compteur ajouté dans `index.html` plutôt qu'injecté par script.
- Options d'URL : `?city` démarre 560 m avant la première ville ; `?nocity` désactive toutes les villes (comparer ou isoler un bug). Console : `window.__city`.

### Compteurs et mise en page du panneau
Argent et compteurs de kills (animaux, voitures, passants) ont **exactement** la même taille (variable CSS `--cnt` : 52 / 44 / 38 px selon la hauteur de la fenêtre). Les seuils de hauteur (960 / 775 / 705 px) ont été balayés de 600 à 1080 px : le panneau ne chevauche jamais le bloc vitesse/nitro ; sous 705 px de haut les touches ne sont plus listées (elles restent sur l'écran d'accueil).

## Architecture
- `src/index.html` : page de dev (balises ui: / js: lues par build.py)
- `css/style.css` · `js/00-core` (monde, biomes) … `js/23-structures` + `js/24-sites` (bâtiments, villages, bord de route) … `js/63-gabriel` (image de Gabriel) … `js/65-city` (villes) … `js/90-boot` (boucle, pause)
- `src/build.py` → `index.html` à la racine (tout inliné : three.js, polices, icône)
- `tools/make_icon.py` → `icon/RouteInfinie.icns`

## Optimisation (Mac M1)
Terrain en chunks + culling, végétation instanciée, meshes fusionnés, résolution adaptative (descend seulement),
écritures DOM seulement si changement, pause complète (rendu + audio) quand l'onglet est caché ou sans focus.

## Icône Mac
Finder : ouvre `icon/icon-1024.png` dans Aperçu, Cmd+A, Cmd+C ; Cmd+I sur le fichier HTML, clique la petite icône en haut à gauche, Cmd+V.

## Voitures plus réalistes (modèles libres à télécharger)
Kenney Car Kit, Quaternius, Poly Pizza, OpenGameArt (CC0), au format .glb.
