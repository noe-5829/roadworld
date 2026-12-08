# Architecture

## Arborescence
```
roadworld/
├─ index.html                 Menu principal à la racine (fabriqué par chef/build_root.py à partir de menu/)
├─ sw.js  offline.js  precache.json  manifest.webmanifest      jouer hors connexion (chef)
├─ AGENTS.md  CLAUDE.md  OWNERS.md  README.md  LICENSE (MIT)  .nojekyll  .gitignore
├─ LANCER.command  lancer.bat  tools/          serveur local et vérifications (mission 1)
├─ chef/                      outils du chef : fabrication de la racine, fusion des livraisons, conversion OBJ→GLB
├─ docs/                      documentation · requests/ · deliveries/ · ASSETS/ (bibliothèque d'idées) · reference/ (ignoré par git, jamais publié)
├─ vendor/three/              three.min.js (r128, global THREE) + GLTFLoader.js
├─ assets/                    models/{vehicles,vehicles-quaternius,roads,buildings,nature} · models/galerie.html · fonts · ui · audio (vide) · licenses/
├─ common/
│  ├─ core/        mission 1   boucle, entrées, sauvegarde, réglages, chargeur, performances
│  ├─ ui/          mission 2   jetons, composants, HUD, pause, réglages, chargement, garage
│  ├─ sky/         mission 3   ciel, soleil, nuages, jour/nuit, météo
│  ├─ render/      mission 3   chargement par zones, visibilité, pools, préchauffage
│  ├─ world/       mission 5   monde commun Libre/Goofy : relief, eau, routes, villages, végétation, collisions, chargement par morceaux
│  ├─ vehicles/    mission 4   voitures, physique, dégâts
│  ├─ people/      mission 4   personnages
│  ├─ fx/          mission 4   particules : flammes, explosions, débris
│  ├─ creatures/   mission 11   animaux, monstres et araignée géante par biome (modèles en code, `demo/` non précachée)
│  └─ stunts/      mission 12   cascades : sauts, tricks, argent (branchées dans Libre ; Goofy et Arcade à venir ; `CONTRACT.md` § 10 quinquies)
├─ menu/                      mission 2   source du menu, icône
├─ games/
│  ├─ _template/              jeu d'exemple (copie-le)
│  └─ libre/  goofy/  arcade/ missions 5, 6, 7
├─ legacy/                    v17 « Route Infinie » (figée)
```

## Décisions techniques (prises par le chef — pas de débat sans demande)
- **Site statique, aucune étape de fabrication pour jouer.** GitHub Pages sert les fichiers tels quels. Seule la racine (`index.html`, `precache.json`) est régénérée avant un push par `python3 chef/build_root.py`.
- **Hors connexion** : un jeu ne charge que des fichiers du dépôt (aucun CDN). `sw.js` copie la liste de `precache.json` : tout fichier nécessaire à un jeu doit y figurer.
- **Aucun son** pour l'instant, dans aucun jeu.
- **Triche seulement dans Goofy.**
- **Modules ES** (`<script type="module">`). Un serveur local est donc nécessaire sur le disque (`tools/serve.py`).
- **Three.js r128**, chargé en global (`window.THREE`) depuis `vendor/three/three.min.js`. Mise à jour = décision du chef + mission 1.
- **JavaScript sans TypeScript**, types en JSDoc (`@typedef`) dans les `index.js`.
- **Un jeu = une page.** `games/<id>/index.html` appelle `boot()`. Retour au menu = `ctx.quitToMenu()` (vers `../../index.html`). Les **réglages** (`roadworld.settings.v1`) sont communs, chaque jeu a **une** sauvegarde (`roadworld.<id>`, plus sa copie `.bak`).
- **Imports** : un autre dossier uniquement par son `index.js`. Les dossiers de jeux ne sont importés par personne.
- **Unités** : mètres, secondes, radians. Y vers le haut. Une voiture avance vers **−Z** (yaw 0). Repère main droite.
- **Grands mondes** : origine flottante `ctx.origin` (recentrage tous les 1000 m, événement `world:rebase`). *Pas encore appliquée par `common/world/` ni par Arcade (REVUE C12, C13).*
- **Monde commun** (décision de Noé, 5-6 décembre) : Libre et Goofy partagent la carte, donc `common/world/` (API : `CONTRACT.md` §10 ter) ; chacun garde sa progression et **sa** sauvegarde. Arcade a son propre monde (`games/arcade/world/`). Qualités du monde : `max | standard | light`.
- **Chargement** : 10 s au plus avant de jouer ; on voit loin sans tout charger (par morceaux, derrière l'écran de chargement).
- **Rendu** : un seul `WebGLRenderer`, créé par le noyau ; pas de `requestAnimationFrame` dans un jeu.
- **Couleurs** : sortie sRGB (fixée par le noyau). Toute couleur hexadécimale voulue à l'écran passe par `color(hex)` (aussi `ctx.color`). Textures de couleur en sRGB, textures de données `data:true`. Aucun tone mapping par défaut ; Libre et Goofy peuvent en choisir un dans `init`.

Les écarts constatés entre le code et ces règles sont listés dans `docs/REVUE.md`.

## Transition depuis la v17 (terminée)
La racine est le menu Road World. La v17 est conservée dans `legacy/route-infinie-v17.html` (le menu n'y renvoie plus : Goofy la remplace).

## Cycle de vie d'une page de jeu
`index.html` → CSS (`common/ui/base.css`), `three.min.js`, puis `boot(() => import('./game.js'))` → le noyau crée renderer, scène, caméra et services (`ctx`) → écran de chargement → `game.register(ctx)` → `game.assets` → `game.init(ctx)` → `game.start()` → boucle : `update(1/60)` à pas fixe (0 à 5 fois par image), `render(alpha)`, rendu.

## Dossier de jeu type (`games/<id>/`)
`index.html` (copie du modèle) · `game.js` (`defineGame`) · `AGENT.md` · un sous-dossier par système · `manifest.js` (ressources, vide s'il n'y en a pas). Goofy, porté de la v17, garde un ordre de chargement et un état partagé qui lui sont propres (`games/goofy/AGENT.md`).
