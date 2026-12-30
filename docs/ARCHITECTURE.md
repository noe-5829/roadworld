# Architecture et travail à plusieurs

## Arborescence
```
index.html                 menu à la racine (fabriqué par chef/build_root.py à partir de menu/)
sw.js offline.js precache.json manifest.webmanifest      hors connexion (chef)
common/
  core/       boucle, entrées, sauvegarde, réglages, chargeur, performances
  ui/         jetons, HUD, pause, réglages, chargement, garage, boutique, étoiles
  sky/        ciel, soleil, jour/nuit, météo, phares, lampadaires
  render/     chargement par zones, visibilité, instanciation, LOD
  world/      monde partagé (utilisé par Libre ; Chaos Road l'adoptera plus tard)
  vehicles/ people/ fx/    voitures et dégâts, personnages, particules
  creatures/  animaux et monstres par biome
  stunts/     sauts, figures, argent des cascades
games/        _template/ (à copier) · libre/ · goofy/ (« Chaos Road ») · arcade/
menu/         source du menu et icône
assets/       bibliotheque/ · models/ · textures/ · fonts/ · ui/ · audio/ (vide) · licenses/
assets-a-trier/   packs reçus, pas encore rangés
admin/        page d'administration de Noé (chef)
chef/ tools/  outils de fabrication, de fusion, de vérification et de publication
.github/     vérification automatique sur GitHub
portable/     version sans serveur (fabriquée par chef/build_portable.mjs)
vendor/three/ Three.js r128 + GLTFLoader
docs/         références · NOE/ (mots de Noé) · CONSIGNES/ (listes des agents) · requests/
```

## Décisions techniques (prises par le chef : pas de débat sans demande)
- **Site statique, aucune compilation pour jouer.** GitHub Pages sert les fichiers tels quels. Avant un push, `python3 chef/build_root.py` régénère `index.html` et `precache.json`.
- **Hors connexion** : un jeu ne charge que des fichiers du dépôt (aucun CDN) et tout fichier nécessaire figure dans `precache.json`.
- **Aucun son**, dans aucun jeu. **Triche seulement dans Chaos Road.**
- **Modules ES**, JavaScript avec types JSDoc. En local, il faut un serveur : `python3 tools/serve.py`.
- **Three.js r128** en global (`window.THREE`). Une mise à jour est une décision du chef.
- **Un jeu = une page** qui appelle `boot()`. Réglages communs (`roadworld.settings.v1`), une sauvegarde par jeu (`roadworld.<id>` et sa copie `.bak`).
- **Imports** : un autre dossier uniquement par son `index.js`. Personne n'importe un dossier de jeu.
- **Unités** : mètres, secondes, radians. Y vers le haut, avant = −Z, repère main droite.
- **Monde** : Libre et Chaos Road partagent la carte (`common/world/`), pas la progression. Arcade a son propre monde (`games/arcade/world/`).
- **Chargement** : 10 s au plus avant de jouer.
- **Rendu** : le renderer est créé par le noyau ; pas de `requestAnimationFrame` dans un jeu.
- **Couleurs** : sortie sRGB ; toute couleur hexadécimale voulue à l'écran passe par `color(hex)` (ou `ctx.color`). Textures de couleur en sRGB, textures de données en `data:true`.

## De la modification au site
```
modification ──> python3 chef/verifier.py ──> branche + pull request ──> main ──> GitHub Pages
                 (refabrique index.html,      (GitHub rejoue
                  precache.json, portable/)    verifier.py --controle)
```
Les fichiers fabriqués sont commités (le site n'a aucune étape de fabrication). Détail : `GUIDE-CHEF.md`.

## Cycle de vie d'une page de jeu
`index.html` (CSS `common/ui/base.css`, `three.min.js`) → `boot(() => import('./game.js'))` → le noyau crée renderer, scène, caméra et `ctx` → écran de chargement → `register` → `assets` → `init` → `start` → boucle : `update(1/60)` à pas fixe, `render(alpha)`.

Dossier de jeu type : `index.html`, `game.js`, `AGENT.md`, `manifest.js`, un sous-dossier par système. Chaos Road, porté de l'ancien jeu, garde son propre ordre de chargement (`games/goofy/AGENT.md`).

## Travailler à plusieurs
- Un dossier, un propriétaire (`OWNERS.md`). Besoin ailleurs : une demande dans `docs/requests/`.
- On code contre `CONTRACT.md`, pas contre le code interne des autres.
- La liste de tâches de chaque agent est `docs/CONSIGNES/agent-N.md`. Le chef fusionne.
- **Terminé** = page chargée sans erreur dans la console, vraies captures, rien modifié hors de son dossier, ressources inscrites dans `assets/licenses/SOURCES-ET-LICENCES.md`, `AGENT.md` à jour. Livraison : voir `CONSIGNES/LIRE-EN-PREMIER.md`.
- **Amis avec leur propre IA** : une branche `agent/<mission>-<sujet>`, un seul dossier propriétaire par *pull request* vers `main`, message de commit `<dossier> : ce qui change`.

## Écarts connus entre ces règles et le code (vérifiés le 23 déc.)
- Origine flottante (`ctx.origin`) : aucun jeu ne l'applique ; `common/world` et Arcade travaillent en coordonnées absolues.
- Le garage d'Arcade crée un second `WebGLRenderer` (`games/arcade/garage/stage.js`).
