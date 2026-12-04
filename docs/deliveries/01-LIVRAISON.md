# Livraison — mission 1 · SOCLE

Contenu du zip : uniquement mes dossiers (`common/core/`, `tools/`, `assets/audio/`) + mes demandes au chef (`docs/requests/1-chef-*.md`, 11 fichiers) + ce fichier. `vendor/three/three.min.js` n'est pas modifié (donc pas redonné). Aucun fichier hors de mes dossiers n'a été modifié (vérifié par comparaison avec le dépôt d'origine).

## Fait
1. **Démarrage robuste** (`boot.js`, `debug.js`) : écran en français si WebGL manque ; perte et retour du contexte WebGL (bandeau, jeu figé, reprise seule) ; bandeau d'erreurs unique et dédoublonné ; `?debug`, `?quality=low|medium|high`, `?fps=1` ; pause quand la fenêtre perd le focus ; **rien n'est simulé ni dessiné onglet caché** ; chargement raté ou `game.js` mal formé = écran explicatif (`boot()` renvoie `null`).
2. **Couleurs décidées** : sortie sRGB + `color(hex)` (aussi `setColor`, `colorArray`, `toScreenHex`, `ctx.color`). Texte prêt pour `ARCHITECTURE.md` dans la demande.
3. **Boucle** (`loop.js`) : pas fixe 1/60, rattrapage borné à 5, `render(alpha)`, **plafond d'images** `settings.fpsCap` (30 / 60 par défaut / illimité). **En pause le décor n'est redessiné que s'il change** (redimensionnement, réglage, tâche planifiée, `ctx.requestRender()`), sinon une fois par seconde : 3 dessins en 3 s mesurés, au lieu de 60. Le redimensionnement est appliqué juste avant le dessin (pas de clignotement). Une erreur dans le jeu ne fige plus l'image et ne bloque plus le temps.
4. **Origine flottante** : `ctx.origin` (`update`, `toScene`, `toWorld`, `shift`, `reset`), `world:rebase {dx,dz}` = vecteur à soustraire ; mode d'emploi dans `AGENT.md`.
5. **Entrées** : réassignation mémorisée et relue, AZERTY/QWERTY **y compris les chiffres sans Maj**, `lockPointer`, manette en lecture seule, `describe()`, `listen()` ; aucune allocation par image.
6. **Sauvegarde** : migrations, copie de secours, garde-fou de quota, une sauvegarde plus récente que le jeu n'est jamais rétrogradée, `export`/`import` validés (erreurs en français) ; réglages validés.
7. **Chargeur** : types `gltf` `texture` `json` `audio`, 4 en parallèle, progression, erreurs lisibles, **crochet `register(ctx)` appelé avant les `assets`** (le contrat laissait un trou : un jeu n'avait aucun moyen d'enregistrer les manifestes avant leur chargement), **`warm()` réel** (mêmes shaders que l'écran, ombres comprises) + `warmMany()`, cache, `dispose`, textures partagées, halo radial.
8. **Performances** : paliers revus, palier de départ selon le GPU, résolution adaptative qui apprend son plafond puis descend d'un palier, `schedule()` annulable à budget, **F3** (FPS, ms, appels, triangles, géométries, textures, mémoire GPU estimée).
9. **Audio** : Web Audio procédural (clic, pièce, impact, moteur, bip, musique), bus liés aux réglages, **jamais de contexte avant le premier geste**, suspendu onglet caché.
10. **Outils** : `check-imports.mjs`, `check-licenses.mjs`, `tools/README.md` ; `serve.py` finalisé (plusieurs requêtes à la fois, port suivant si pris, types MIME explicites, arrêt propre, `--no-browser`).
11. **Documentation** : `common/core/AGENT.md` mis à jour, **types JSDoc (`@typedef Ctx`, `Settings`, `Save`, `Input`, `Loader`, `Perf`, `Audio`, `Origin`, `Gpu`) dans `common/core/index.js`** comme l'exige `ARCHITECTURE.md`, 11 demandes au chef (une par sujet, format de `docs/requests/README.md`).
12. **Petits plus** : Échap et P font pause par défaut si le jeu ne déclare pas d'action `pause` ; `reducedMotion` démarre selon la préférence du système ; le bandeau « GPU interrompu » ne masque plus l'incrustation F3 ; écran d'erreur WebGL aux guillemets insécables.

## Pas fait
- **`vendor/three/GLTFLoader.js`** (et `SkeletonUtils.js`) : le réseau est coupé (test `curl` : « Could not resolve host »), aucune copie locale, et je n'ai pas voulu l'écrire de mémoire. Le chargeur le prendra tout seul dès qu'il sera déposé ; en attendant un chargement `gltf` échoue avec un message clair. **Deux façons de le résoudre** : le déposer (adresses dans la demande), ou activer l'accès réseau de la session dans les paramètres et me relancer : je le télécharge alors moi-même. **Donc « chargement GLB fonctionne » n'est pas atteint** : bloquant pour les missions 4 à 7 → `docs/requests/1-chef-gltfloader.md`.
- Aucune ressource audio en fichier (voulu : tout est procédural) : rien à ajouter à `SOURCES-ET-LICENCES.md`.

## Vérifié (Chromium sans carte graphique, rendu logiciel) — sans campagne de tests, comme demandé
- `games/_template/index.html` se charge **sans aucune erreur dans la console**, normalement et avec `?debug&fps=1`.
- **Écran « WebGL indisponible »** (navigateur lancé sans WebGL) : le message en français s'affiche. J'ai regardé des captures de l'incrustation F3, du bandeau d'erreur, du bandeau de perte du GPU et de cet écran : un défaut corrigé (bandeau jaune sur l'incrustation).
- Pause/reprise (22 pressions rapprochées : aucune bascule en trop), perte de focus, onglet caché (0 image dessinée), perte et retour du GPU, plafond à 30 i/s (30,0 mesurées), redimensionnement (un seul `core:resize`, canvas à la bonne taille), réglages et `?quality=` qui suivent.
- Sauvegarde : version plus récente conservée, copie de secours, migrations 1→3, export/import/mauvais jeu ; réglages abîmés nettoyés.
- Entrées : touche 1 sur AZERTY, manette simulée, réassignation mémorisée. Audio : aucun contexte (et aucun avertissement) avant un vrai geste, même si la première touche pressée est Échap ; `running` après une touche ou un clic.
- **Chargeur avec de vrais fichiers** : texture (sRGB, et linéaire avec `data:true`), json, audio décodé sans geste, image illisible ou absente (messages en français), `warmMany` (4 objets préchauffés, 0 shader neuf ensuite), ordre `register` → `assets` → `init` → `start`. Cet essai a fait trouver un **bug grave** (le chargement de toute texture restait bloqué : `Texture.userData` n'existe pas dans r128 et l'erreur était muette), corrigé et protégé : une exception dans un callback fait maintenant échouer le chargement au lieu de le figer. Câblage GLB avec un faux chargeur jetable (supprimé) ; `warm` : après préchauffage, le premier vrai rendu ne crée **aucun** shader neuf (un objet témoin non préchauffé en crée un).
- Une erreur dans `update` ou dans un écouteur d'événement n'arrête ni l'image ni les autres écouteurs.
- Tous les chemins d'échec de `boot()` (pas de WebGL, `game.js` mal formé, module introuvable, ressource inconnue) : `null` + écran en français. Aussi exécutés une fois : `input.listen`, `time.scale`, `setCamera`, sons moteur/pièce/impact, `save.update/clear`, `settings.reset`, fermeture du bandeau d'erreur, `quitToMenu` (navigue vers `menuUrl`).
- **Logique essayée hors navigateur** (Node, avec de faux objets) : résolution adaptative (cadence tenue, à-coup ignoré, baisse puis descente de palier, plafond appris, plafond 30 i/s, qualité imposée), origine flottante (5 km en ligne droite, bords, négatifs), couleurs (aller-retour exact sur 3 × 256 niveaux), classement de 17 noms de GPU réels. Elle a fait trouver et corriger `toScreenHex` (le convertisseur de Three r128 se trompait d'un niveau sur 4 % des valeurs).
- **Mémoire** (profileur de tas de Chrome, dessin de Three neutralisé pour ne mesurer que le noyau) : ≈ 4 octets par image pour toute la boucle, les entrées et les mesures ; le dessin de Three r128 en alloue à lui seul 9 à 18 Ko par image.
- Souris verrouillée : verrouillage, mouvement relatif cumulé puis remis à zéro à chaque étape, Échap = pause.
- Outils essayés sur des fichiers fautifs ; `serve.py` essayé avec un port déjà pris et un fichier absent.

## Non vérifié (à regarder en ligne)
Firefox / Zen et Safari (non installés ici : j'ai relu le code pour eux), vraie carte graphique (réglages des paliers à l'œil), vraie manette, son audible, Windows (`lancer.bat`), vrai décodage d'un `.glb`.

## À savoir à la fusion
Le jeu modèle (`games/_template`) et les stubs des autres missions utilisent des couleurs hex brutes : avec la sortie sRGB ils paraissent **délavés** (ciel et sol très clairs) tant que leurs missions ne les ont pas passés par `color()`. C'est attendu et décrit dans `1-chef-couleurs.md`. Les captures d'un navigateur sans carte graphique montrent aussi un rectangle fantôme en bas à gauche sous toute incrustation fixe : c'est un artefact de capture (reproduit dans une page de test sans code Road World), pas un défaut du jeu.

## Demandes ouvertes (dans `docs/requests/`, toutes à ton nom : `1-chef-*.md`)
`gltfloader` (**bloquant**) · `couleurs` · `origine-flottante` · `entrees` · `sauvegarde-reglages` · `chargeur` · `performances` · `audio` · `cycle-de-vie` · `version-contrat` (`API_VERSION` passé à **1.1.0**, à confirmer) · `lanceurs` (`LANCER.command` / `lancer.bat`, propriété du chef).

## Consommation attendue
Noyau seul : 0 appel de rendu, 0 triangle, aucune allocation par image (boucle, entrées, mesures). 60 i/s plafonnés (≈ moitié du rendu sur écran 120 Hz), 1 dessin par seconde en pause, 0 onglet caché. `warm` : une image de travail par objet, au chargement. Détails dans `common/core/AGENT.md`.
