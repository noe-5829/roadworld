# Architecture

## Arborescence cible
```
roadworld/
├─ index.html                 Menu principal / sélecteur (mission 2). Provisoire : le jeu v17 actuel (voir « Transition »)
├─ AGENTS.md  CLAUDE.md  OWNERS.md  README.md  .nojekyll  .gitignore
├─ LANCER.command  lancer.bat  tools/          serveur local, outils (mission 1)
├─ docs/                      ARCHITECTURE CONTRACT DESIGN PERFORMANCE COLLAB ASSETS LEGACY-V17 BACKLOG · requests/ · reference/ (jamais publié)
├─ vendor/three/              three.min.js (r128, global THREE) + GLTFLoader.js (mission 1)
├─ assets/                    models/{vehicles,roads,buildings,nature} · textures · fonts · ui · audio · licenses/
├─ common/
│  ├─ core/        mission 1   boucle, entrées, sauvegarde, réglages, chargeur, performances
│  ├─ ui/          mission 2   jetons, composants, HUD, pause, réglages, chargement
│  ├─ sky/         mission 3   ciel, soleil, nuages, jour/nuit
│  ├─ render/      mission 3   chargement par zones, visibilité, pools, préchauffage
│  ├─ vehicles/    mission 4   voitures, physique, dégâts
│  ├─ people/      mission 4   personnages
│  └─ fx/          mission 4   particules : flammes, explosions, débris
├─ menu/                      mission 2   écran de sélection des jeux, icône
├─ games/
│  ├─ _template/              jeu d'exemple (copie-le)
│  ├─ libre/  goofy/  arcade/ missions 5, 6, 7 — chacun : index.html, game.js, AGENT.md, modules du jeu
└─ legacy/                    v17 (Route Infinie en un fichier) : référence figée, puis archive
```

## Décisions techniques (prises par le chef — pas de débat sans demande)
- **Site statique, aucune étape de fabrication.** GitHub Pages sert les fichiers tels quels. Pas de bundler, pas de npm obligatoire pour jouer.
- **Modules ES** (`<script type="module">`) pour notre code. Donc un serveur local est nécessaire hors ligne (`tools/serve.py`). Le fichier unique de la v17 était un prototype : c'est fini.
- **Three.js r128**, version du jeu v17, chargée en global (`window.THREE`) depuis `vendor/three/three.min.js`. Mise à jour de version = décision du chef + mission 1 (tout le monde doit suivre).
- **JavaScript sans TypeScript**, types documentés en JSDoc (`@typedef`) dans les `index.js`.
- **Un jeu = une page.** `games/<id>/index.html` appelle `boot()` du noyau. Retour au menu = navigation vers `../../index.html`. Aucune variable partagée entre jeux ; seules les **réglages** (`roadworld.settings.v1`) sont communs, chaque jeu a sa propre sauvegarde (`roadworld.<id>`).
- **Imports** : on importe un autre dossier uniquement par son `index.js` (`../../common/core/index.js`). Jamais `../../common/vehicles/damage/mesh.js`. Les dossiers de jeux ne sont importés par personne.
- **Unités** : mètres, secondes, radians. Y vers le haut. Une voiture avance vers **−Z** (yaw 0). Repère main droite.
- **Grands mondes** : origine flottante (la scène est recentrée tous les 1000 m) — fournie par le noyau (`ctx.origin`, mission 1) ; événement `world:rebase`.
- **Rendu** : un seul `WebGLRenderer`, créé par le noyau. Les modules ajoutent des objets à `ctx.scene`, jamais un second renderer.
- **Couleurs** : sortie sRGB (`outputEncoding = sRGBEncoding`, fixée par le noyau). Toute couleur hexadécimale d'écran passe par `color(hex)` (exporté par `common/core`, aussi `ctx.color`) ; ne jamais écrire `new THREE.Color(0x…)` pour une teinte voulue. Textures de couleur en sRGB, textures de données `data:true`. Aucun tone mapping par défaut (aplats exacts) ; Libre et Goofy peuvent en choisir un dans `init`.

## Transition depuis la v17 (en ligne aujourd'hui)
1. Aujourd'hui, `index.html` à la racine = le jeu v17 en un seul fichier (fabriqué par `src/build.py`). Le site en ligne le sert.
2. Le menu (mission 2) vit d'abord dans `menu/` (page de test `menu/index.html`). **Le chef** remplace `index.html` à la racine seulement quand le menu et au moins un jeu sont prêts, et déplace alors la v17 dans `legacy/route-infinie-v17.html` (le menu y renvoie tant que Goofy n'est pas migré).
3. `src/` (sources v17 + `build.py`) reste tel quel jusqu'à la fin de la migration de Goofy, puis passe dans `legacy/`.

## Cycle de vie d'une page de jeu
`index.html` → charge CSS (`tokens.css`, `base.css`), `three.min.js`, puis `boot(() => import('./game.js'))` → le noyau crée renderer/scène/caméra/services (`ctx`) → affiche l'écran de chargement → `game.assets` chargés → `game.init(ctx)` → `game.start()` → boucle : `update(1/60)` à pas fixe (0 à 5 fois par image), `render(alpha)`, puis rendu.

## Dossier de jeu type (`games/<id>/`)
`index.html` (10 lignes, copie du modèle) · `game.js` (défini avec `defineGame`) · `AGENT.md` · sous-dossiers par système (`world/`, `economy/`, `ui/`…) · `manifest.js` (ressources). Un système = un dossier avec son `index.js`.
