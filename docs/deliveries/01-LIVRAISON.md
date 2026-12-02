# Livraison — mission 1 · SOCLE

Contenu du zip : uniquement mes dossiers (`common/core/`, `tools/`, `assets/audio/`) + mes demandes au chef (`docs/requests/1-chef-*.md`, 11 fichiers) + ce fichier. `vendor/three/three.min.js` n'est pas modifié (donc pas redonné). Aucun fichier hors de mes dossiers n'a été modifié (vérifié par comparaison avec le dépôt d'origine).

## Fait
1. **Démarrage robuste** (`boot.js`, `debug.js`) : écran en français si WebGL manque ; perte et retour du contexte WebGL (bandeau, jeu figé, reprise seule) ; bandeau d'erreurs unique et dédoublonné ; `?debug`, `?quality=low|medium|high`, `?fps=1` ; pause quand la fenêtre perd le focus ; **rien n'est simulé ni dessiné onglet caché** ; chargement raté ou `game.js` mal formé = écran explicatif (`boot()` renvoie `null`).
2. **Couleurs décidées** : sortie sRGB + `color(hex)` (aussi `setColor`, `colorArray`, `toScreenHex`, `ctx.color`). Texte prêt pour `ARCHITECTURE.md` dans la demande.
3. **Boucle** (`loop.js`) : pas fixe 1/60, rattrapage borné à 5, `render(alpha)`, **plafond d'images** `settings.fpsCap` (30 / 60 par défaut / illimité), pause à 20 i/s. Une erreur dans le jeu ne fige plus l'image et ne bloque plus le temps.
4. **Origine flottante** : `ctx.origin` (`update`, `toScene`, `toWorld`, `shift`, `reset`), `world:rebase {dx,dz}` = vecteur à soustraire ; mode d'emploi dans `AGENT.md`.
5. **Entrées** : réassignation mémorisée et relue, AZERTY/QWERTY **y compris les chiffres sans Maj**, `lockPointer`, manette en lecture seule, `describe()`, `listen()` ; aucune allocation par image.
6. **Sauvegarde** : migrations, copie de secours, garde-fou de quota, une sauvegarde plus récente que le jeu n'est jamais rétrogradée, `export`/`import` validés (erreurs en français) ; réglages validés.
7. **Chargeur** : types `gltf` `texture` `json` `audio`, 4 en parallèle, progression, erreurs lisibles, **`warm()` réel** (mêmes shaders que l'écran, ombres comprises) + `warmMany()`, cache, `dispose`, textures partagées, halo radial.
8. **Performances** : paliers revus, palier de départ selon le GPU, résolution adaptative qui apprend son plafond puis descend d'un palier, `schedule()` annulable à budget, **F3** (FPS, ms, appels, triangles, géométries, textures, mémoire GPU estimée).
9. **Audio** : Web Audio procédural (clic, pièce, impact, moteur, bip, musique), bus liés aux réglages, **jamais de contexte avant le premier geste**, suspendu onglet caché.
10. **Outils** : `check-imports.mjs`, `check-licenses.mjs`, `tools/README.md` ; `serve.py` finalisé (plusieurs requêtes à la fois, port suivant si pris, types MIME explicites, arrêt propre, `--no-browser`).
11. **Documentation** : `common/core/AGENT.md` mis à jour, 11 demandes au chef (une par sujet, format de `docs/requests/README.md`).

## Pas fait
- **`vendor/three/GLTFLoader.js`** (et `SkeletonUtils.js`) : le réseau est coupé (test `curl` : « Could not resolve host »), aucune copie locale, et je n'ai pas voulu l'écrire de mémoire. Le chargeur le prendra tout seul dès qu'il sera déposé ; en attendant un chargement `gltf` échoue avec un message clair. **Donc « chargement GLB fonctionne » n'est pas atteint** : bloquant pour les missions 4 à 7 → `docs/requests/1-chef-gltfloader.md`.
- Aucune ressource audio en fichier (voulu : tout est procédural) : rien à ajouter à `SOURCES-ET-LICENCES.md`.

## Vérifié (Chromium sans carte graphique, rendu logiciel) — sans campagne de tests, comme demandé
- `games/_template/index.html` se charge **sans aucune erreur dans la console**, normalement et avec `?debug&fps=1`.
- Pause/reprise (22 pressions rapprochées : aucune bascule en trop), perte de focus, onglet caché (0 image dessinée), perte et retour du GPU, plafond à 30 i/s (30,0 mesurées).
- Sauvegarde : version plus récente conservée, copie de secours, migrations 1→3, export/import/mauvais jeu ; réglages abîmés nettoyés.
- Entrées : touche 1 sur AZERTY, manette simulée, réassignation mémorisée. Audio : aucun contexte avant le geste, `running` après un clic.
- Chargeur : messages d'erreur ; câblage GLB avec un faux chargeur jetable (supprimé) ; `warm` : après préchauffage, le premier vrai rendu ne crée **aucun** shader neuf (un objet témoin non préchauffé en crée un).
- Une erreur dans `update` ou dans un écouteur d'événement n'arrête ni l'image ni les autres écouteurs.
- Outils essayés sur des fichiers fautifs ; `serve.py` essayé avec un port déjà pris et un fichier absent.

## Non vérifié (à regarder en ligne)
Firefox / Zen et Safari (non installés ici : j'ai relu le code pour eux), vraie carte graphique (réglages des paliers à l'œil), vraie manette, son audible, Windows (`lancer.bat`), vrai décodage d'un `.glb`.

## Demandes ouvertes (dans `docs/requests/`, toutes à ton nom : `1-chef-*.md`)
`gltfloader` (**bloquant**) · `couleurs` · `origine-flottante` · `entrees` · `sauvegarde-reglages` · `chargeur` · `performances` · `audio` · `cycle-de-vie` · `version-contrat` (`API_VERSION` passé à **1.1.0**, à confirmer) · `lanceurs` (`LANCER.command` / `lancer.bat`, propriété du chef).

## Consommation attendue
Noyau seul : 0 appel de rendu, 0 triangle, aucune allocation par image (boucle, entrées, mesures). 60 i/s plafonnés (≈ moitié du rendu sur écran 120 Hz), 20 i/s en pause, 0 onglet caché. `warm` : une image de travail par objet, au chargement. Détails dans `common/core/AGENT.md`.
