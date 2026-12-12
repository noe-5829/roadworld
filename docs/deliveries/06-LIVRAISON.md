# Livraison — Agent 9, lot 4 (chargement de Goofy)

Base : `main` au commit `309f077`. Écrit : `games/goofy/make-bundle.mjs` (nouveau) et `docs/PERFORMANCE.md`. Aucun autre fichier modifié ; rien de Goofy, du noyau ou des autres agents n'est touché.

## MESSAGE POUR LE CHEF

**Fait**
- **Chargement de Goofy ≤ 10 s : tenu en HTTP/2, pas en HTTP/1.1, et j'ai un outil qui le tient dans les deux cas.** Mesuré (3G rapide : 1,6 Mbit/s, 562 ms d'aller-retour, cache vide) : `index.html` actuel = 157 requêtes avant « Jouer », **« Jouer » à 7,5 s en HTTP/2 et 19,4 s en HTTP/1.1**. Avec `node games/goofy/make-bundle.mjs` (les 137 modules assemblés en un fichier) : **21 requêtes, « Jouer » à 6,2 s en HTTP/1.1 et 5,8 s en HTTP/2**.
- **L'outil est vérifié, pas seulement chronométré** : `smoke.py` sur le jeu assemblé = 0 erreur, 85 appels / 76 k triangles (82 / 77 k sans assemblage) ; les 80 modèles GLB se chargent bien après le clic ; capture de Goofy en jeu **vue** (`capture-goofy-assemble.png` : biome Taïga, voiture, HUD, boutique). Un piège a été trouvé et traité : après assemblage, `import.meta.url` désignerait le fichier assemblé et les URL relatives (modèles GLB, feuille de style des cascades) partiraient du mauvais dossier, **sans erreur visible pour les modèles** dans une version naïve ; l'outil réécrit chaque occurrence.
- **Sur l'état livré** : `check-imports` OK, `check-licenses` OK (694 fichiers), `smoke.py` Goofy 0 erreur, 83 appels de rendu (budget 350) / 80 k triangles.

**Pas fait**
- **L'assemblage n'est pas activé** : `index.html` est inchangé et `bundle.js` n'est pas dans le dépôt. L'outil écrit `games/goofy/bundle.js` + `games/goofy/index.bundle.html` quand on le lance.
- **GRAVITY de Libre** : je n'ai pas touché `ramps.js` (valeur 16) ni le tableau de `AGENT.md` : `physics.js` a toujours `realistic.gravity = 24` et l'ancienne loi de décollage, donc l'Agent 8 n'a pas encore livré. À passer à 14 après sa livraison, comme demandé.
- Pop-in, z-fighting, moto, backflips, touches (ma fiche) : non commencés ; mesure M1 : à faire par Noé avec `common/render/demo/mesure-m1.html`.
- La demande à l'Agent 1 sur `22-chunks.js` n'a plus d'objet : le fichier n'existe plus (Goofy utilise le monde commun).

**Décisions qui vous reviennent (rien n'est bloqué)**
1. **Adopter l'assemblage ?** Pour : « Jouer » passe de 19,4 s à 6,2 s sur un hébergement HTTP/1.1 (21 requêtes au lieu de 157). Contre : un outil de développement (`esbuild`, `npm i --no-save esbuild` ; ce n'est pas une dépendance du jeu), un fichier généré à refaire à chaque modification d'un module (comme `make-preload.py`), des erreurs qui pointent dans du code minifié (`--debug` donne une version lisible). Intégration possible dans `chef/build_root.py` (servir `index.bundle.html` à la place de `index.html` dans la racine fabriquée). Si l'hébergement est HTTP/2 (GitHub Pages), le gain est faible (7,5 → 5,8 s).
2. **Compression des `.glb` sur l'hébergement** : les 366 fichiers GLB sous `assets/models/` se compressent à 18 % (bâtiments : 2,5 Mo → 451 Ko). Beaucoup d'hébergements ne compressent que le texte.
3. **Précache** : rien à régénérer pour ce lot (`.mjs` exclu du précache).

**Bloquant** : rien.

## Vérifications
`node tools/check-imports.mjs` OK · `node tools/check-licenses.mjs` OK · `python3 tools/smoke.py pages --only goofy` (état livré : 0 erreur, 83 appels ; jeu assemblé : 0 erreur, 85 appels) · banc de chargement (`common/render/demo/banc-chargement.py`, HTTP/1.1 et HTTP/2) · capture d'écran du jeu assemblé vue.
Pas vérifié : toute mesure de temps ou de batterie sur M1 (aucun GPU ici) ; le chargement en « 4G lente » ; l'assemblage sur un hébergement réel.
