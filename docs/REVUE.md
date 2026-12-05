# Revue de cohérence — 5 décembre 2026
Relecteur : mission 9. Version examinée : `main`, commit 37a99cf. Les numéros de ligne valent pour ce commit (pour `docs/`, après les corrections de cette revue).

## Les règles, jeu par jeu
| Règle | Libre | Goofy | Arcade |
|---|---|---|---|
| Aucun son | oui | oui | oui |
| Aucun CDN ni fichier distant | oui | oui | oui |
| Aucune triche (permise dans Goofy) | oui | sans objet | oui |
| Z Q S D + flèches | oui | **non** (B2) | oui |
| Licence MIT (dépôt) | oui | oui | oui |
| Une sauvegarde par jeu via `ctx.save` | oui | **écarts** (M2, C8) | une seule clé, **écrite trop tard** (B3) |
| Polices Silkscreen / Pixelify Sans | oui, sauf M5 et D2 | **écarts** (D1, M5, M7) | oui, sauf M5 et M8 |
| Jouable hors connexion | oui | **non** (B1) | **non** (B1) |

Le menu utilise aussi Z Q S D et les flèches, et les mêmes polices (défaut M5).

## Comment c'est vérifié
- `node tools/check-imports.mjs` : 2 erreurs (`games/goofy/save/v17-import.js:9, 11`). `node tools/check-licenses.mjs` : 1 échec (T4).
- `grep` sur le son, les adresses distantes, le stockage, les touches et les polices.
- Chargement du menu, des trois jeux et de la page de triche dans Chromium sans écran : aucune requête externe, aucune réponse 4xx, aucune erreur en console (avertissements graphiques seulement), aucun objet audio créé, les deux polices chargées.
- B1 et B2 reproduits sur 37a99cf ; B3, M2 et M5 reproduits sur cf74edf (fichiers concernés inchangés depuis).
- Pas de campagne de tests de jeu ; la fluidité sur MacBook M1 n'est pas évaluée.

## Modèles et licences
- 365 fichiers GLB dans `assets/models/` (vehicles 50, vehicles-quaternius 7, roads 95, buildings 40, nature 173), sans fichier ni texture référencé manquant (contrôle fait sur cf74edf, `assets/` inchangé depuis).
- Libre charge 80 modèles (`games/libre/models/catalog.js`) : **tous présents** dans `assets/models/` et dans `precache.json`. Goofy et Arcade n'en chargent aucun.
- `assets/licenses/` : licences CC0 et OFL présentes ; table et notices à corriger (T6).

## Corrigé depuis la version de la veille (cf74edf)
Libre : les feux arrière ne sont plus posés deux fois ; voitures, personnages et modèles communs sont branchés ; `AGENT.md` et `LIVRAISON.md` sont à jour (sauf DB3).

## Documents corrigés directement
`CONTRACT.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `ASSETS.md`, `DESIGN.md`.


## Cassé — bloquant

### B1 · Hors connexion : Goofy et Arcade ne démarrent pas
- **Où** : `chef/build_root.py:16` · `games/arcade/game.js:18` · `games/goofy/engine/modules.js:13`
- **Constat** : `SKIP_DIRS` écarte tout dossier nommé `tools` ou `missions`, à n'importe quelle profondeur. `precache.json` ne contient donc ni `games/arcade/missions/` ni `games/goofy/tools/31-tools.js`. Reproduit sur 37a99cf : « Prêt hors connexion », réseau coupé → Arcade affiche « Impossible de lancer le jeu », Goofy ne charge pas ses modules ; Libre démarre. `docs/STATUS.md` dit que tout se charge.
- **Demande** : [`9-chef-hors-connexion.md`](requests/9-chef-hors-connexion.md) → chef

### B2 · Goofy : Z Q S D + flèches non respecté
- **Où** : `games/goofy/player/70-simulation.js:104, 105, 106` · `games/goofy/foot/67-foot.js:177, 181` · `games/goofy/player/30-state.js:112, 115, 117` · `games/goofy/game.js:13` · `games/goofy/index.html:43`
- **Constat** : ↑ et ↓ ne font rien. Q repasse en conduite normale et D lance le turbo ; aucune des deux ne tourne. Vérifié dans le navigateur. `bindings` ne déclare que la pause : l'écran Commandes ne liste rien d'autre et aucune touche n'est réassignable.
- **Demande** : [`9-6-touches-zqsd.md`](requests/9-6-touches-zqsd.md) → mission 6 (Goofy)

### B3 · Arcade : la progression est perdue si on quitte en pleine partie
- **Où** : `games/arcade/game.js:38, 166` · `games/arcade/economy/index.js:8, 15` · `games/arcade/missions/index.js:22`
- **Constat** : `ctx.save.set('p', …)` n'est appelé qu'à la fin d'une partie, à un achat, au garage ou pour un secret. Les gains et les missions ne sont pas écrits. Reproduit : mission réussie (+400 $), pause → `roadworld.arcade` = `{"v":1,"data":{}}` ; au retour : 0 $, 0 mission sur 87.
- **Demande** : [`9-7-sauvegarde-perdue.md`](requests/9-7-sauvegarde-perdue.md) → mission 7 (Arcade)


## Cassé — gênant

### M1 · « Effacer la partie » : une ancienne sauvegarde peut revenir
- **Où** : `common/core/save.js:54, 115`
- **Constat** : La reprise `legacySave` s'applique dès qu'aucune sauvegarde n'est stockée. Après `clear()`, les anciennes clés (jamais effacées) seraient donc reprises au rechargement. Goofy a déjà ce défaut avec sa reprise maison (voir `9-6-reprise-v17.md`). De plus, la reprise est ignorée si une autre page (`cheats.html`) a écrit dans la sauvegarde avant le premier lancement.
- **Demande** : [`9-1-effacer-partie.md`](requests/9-1-effacer-partie.md) → mission 1 (Socle)

### M2 · Goofy : « Effacer la partie » ne l'efface pas ; accès direct à localStorage
- **Où** : `games/goofy/save/v17-import.js:6, 9, 11`
- **Constat** : Avec une clé v17 présente (testé avec 5555 $), effacer puis recharger rétablit l'ancienne partie. Les deux lectures de `localStorage` sont les deux seules erreurs de `node tools/check-imports.mjs`. La demande `6-chef-import-sauvegarde-v17.md` est faite : le noyau offre `legacySave`.
- **Demande** : [`9-6-reprise-v17.md`](requests/9-6-reprise-v17.md) → mission 6 (Goofy)

### M3 · createSettings non exporté : les réglages du menu sont perdus
- **Où** : `common/core/index.js` · `menu/menu.js:26, 28`
- **Constat** : Le menu retombe sur des réglages en mémoire. La demande `2-1-core-reglages-et-commandes.md` est toujours ouverte (le reste de cette demande est fait) ; le commentaire du menu cite un fichier `02-core-export-createsettings.md` qui n'existe pas.
- **Demande** : [`9-1-createsettings.md`](requests/9-1-createsettings.md) → mission 1 (Socle)

### M4 · ctx.audio.beep annoncé mais absent
- **Où** : `common/core/audio.js:6, 11` · `common/core/index.js:139`
- **Constat** : Le typedef, le contrat 1.0.0 et le journal disent que l'API audio est conservée ; `beep` n'existe pas, un appel lèverait une erreur. Aucun jeu ne l'appelle aujourd'hui.
- **Demande** : [`9-1-audio-beep.md`](requests/9-1-audio-beep.md) → mission 1 (Socle)

### M5 · Pixelify Sans : « fi » se lit comme un « A »
- **Où** : `common/ui/base.css:12` · `menu/index.html:37`
- **Constat** : La tuile Goofy du menu affiche « Route InAnie ». Touche tous les textes longs du menu et des jeux.
- **Demande** : [`9-2-ligature-fi.md`](requests/9-2-ligature-fi.md) → mission 2 (Interface)

### M6 · Libre : le HUD affiche « $ 0 » alors qu'il n'y a pas d'argent
- **Où** : `games/libre/hud/index.js:34` · `common/ui/hud.js:56, 89`
- **Constat** : `set('cash', null)` ne masque pas le compteur : la mise en page `libre` le crée toujours.
- **Demande** : [`9-5-argent-hud.md`](requests/9-5-argent-hud.md) → mission 5 (Libre)

### M7 · Goofy : la touche « Entrée » de l'écran d'accueil est illisible
- **Où** : `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`
- **Constat** : Le `<kbd>` hérite du `text-shadow` noir de `#playhint` : texte noir sur contour noir.
- **Demande** : [`9-6-entree-illisible.md`](requests/9-6-entree-illisible.md) → mission 6 (Goofy)

### M8 · Arcade : le sous-titre « ROAD WORLD » est dédoublé
- **Où** : `games/arcade/screens/arcade.css:4, 5`
- **Constat** : Le `<small>` rouge hérite du gros contour noir du logo, à une taille bien plus petite.
- **Demande** : [`9-7-titre-illisible.md`](requests/9-7-titre-illisible.md) → mission 7 (Arcade)


## Design différent d'un jeu à l'autre

### D1 · Goofy : polices hors projet sur les canvas
- **Où** : `games/goofy/world/23-structures.js:60` · `games/goofy/police/66-police.js:72` · `games/goofy/bosses/61-entities.js:19`
- **Constat** : Panneaux, police et boss utilisent RI Num/RI Txt/Impact/Arial, Barlow Condensed/Arial et system-ui. Le design demande Silkscreen et Pixelify Sans partout.
- **Demande** : [`9-6-polices-canvas.md`](requests/9-6-polices-canvas.md) → mission 6 (Goofy)

### D2 · Libre : garage hors du design commun
- **Où** : `games/libre/hud/index.js:60, 62, 69, 76`
- **Constat** : Styles écrits en ligne et émoji 🔒, rendu comme un glyphe illisible.
- **Demande** : [`9-5-garage-style.md`](requests/9-5-garage-style.md) → mission 5 (Libre)

### D3 · Écrans d'erreur du noyau en polices système
- **Où** : `common/core/debug.js:17, 37`
- **Constat** : Mineur : ces écrans ne suivent pas les polices du projet.
- **Demande** : [`9-1-polices-erreur.md`](requests/9-1-polices-erreur.md) → mission 1 (Socle)


## Incohérent avec le contrat ou les demandes

### C1 · Arcade : le bouton « Menu » du titre ne mène pas à la racine
- **Où** : `games/arcade/game.js:134` · `games/arcade/screens/index.js:22`
- **Constat** : Il ouvre `menu/index.html` (la source) au lieu de la racine.
- **Demande** : [`9-7-bouton-menu.md`](requests/9-7-bouton-menu.md) → mission 7 (Arcade)

### C2 · Arcade : second WebGLRenderer et requestAnimationFrame
- **Où** : `games/arcade/garage/stage.js:10` · `games/arcade/garage/index.js:9`
- **Constat** : Contraire à `ARCHITECTURE.md` (un seul renderer, boucle du noyau) ; un second contexte GPU coûte cher sur le M1.
- **Demande** : [`9-7-second-renderer.md`](requests/9-7-second-renderer.md) → mission 7 (Arcade)

### C3 · Arcade : actions aux noms non standard
- **Où** : `games/arcade/game.js:33`
- **Constat** : `hand` au lieu de `handbrake` : pas de libellé français ni de manette. `slot2` et `missions` s'affichent bruts dans l'écran Commandes.
- **Demande** : [`9-7-action-frein-a-main.md`](requests/9-7-action-frein-a-main.md) → mission 7 (Arcade)

### C4 · Touche « interagir / descendre » différente selon le jeu
- **Où** : `games/arcade/game.js:33` · `games/libre/game.js:49` · `games/goofy/player/30-state.js:119`
- **Constat** : Arcade : E (et F tire). Libre et Goofy : F.
- **Demande** : [`9-chef-touche-interagir.md`](requests/9-chef-touche-interagir.md) → chef

### C5 · Goofy : requestAnimationFrame dans un effet
- **Où** : `games/goofy/fx/goofy-stuff.js:103`
- **Constat** : La boucle tourne à part du noyau (pause comprise).
- **Demande** : [`9-6-raf.md`](requests/9-6-raf.md) → mission 6 (Goofy)

### C6 · Goofy : le screamer est toujours là
- **Où** : `games/goofy/fx/goofy-stuff.js:36, 116` · `games/goofy/cheats.html:66` · `games/goofy/ui/style.css:62` · `docs/BACKLOG.md:59`
- **Constat** : Noé a demandé de le retirer (les effets de couleurs restent).
- **Demande** : [`9-6-screamer.md`](requests/9-6-screamer.md) → mission 6 (Goofy)

### C7 · Goofy : entrée discrète des réglages jamais branchée
- **Où** : `common/ui/index.js:36` · `games/goofy/ui/style.css:56` · `games/goofy/index.html:45` · `docs/requests/6-2-bouton-discret.md:18`
- **Constat** : La réponse à la demande 6-2 dit que Goofy appelle `addHiddenEntry` ; aucun appel n'existe. Seul le carré de l'écran d'accueil mène à la triche.
- **Demande** : [`9-6-entree-reglages.md`](requests/9-6-entree-reglages.md) → mission 6 (Goofy)

### C8 · Goofy : cheats.html importe un fichier interne du noyau
- **Où** : `games/goofy/cheats.html:64`
- **Constat** : Un autre dossier ne s'importe que par son `index.js`.
- **Demande** : [`9-6-import-interne.md`](requests/9-6-import-interne.md) → mission 6 (Goofy)

### C9 · Exporter createSave et vérifier les scripts des pages HTML
- **Où** : `common/core/save.js:18` · `games/goofy/cheats.html:64` · `tools/check-imports.mjs`
- **Constat** : `createSave` n'est pas exporté par `index.js`, et `check-imports` ne lit pas les scripts écrits dans les pages HTML : l'écart passe inaperçu.
- **Demande** : [`9-1-export-createsave.md`](requests/9-1-export-createsave.md) → mission 1 (Socle)

### C10 · Goofy : paliers de performance, manifest.js et START_MONEY
- **Où** : `games/goofy/manifest.js:2` · `games/goofy/engine/modules.js:13` · `games/goofy/config.js:8`
- **Constat** : Goofy ne lit jamais `ctx.perf.tier` ; `manifest.js` est une liste de scripts qui double `engine/modules.js` (le nom est réservé aux ressources) ; `START_MONEY` n'est pas utilisé.
- **Demande** : [`9-6-noyau-ignore.md`](requests/9-6-noyau-ignore.md) → mission 6 (Goofy)

### C11 · Libre : manifest.js vide, ressources déclarées ailleurs
- **Où** : `games/libre/manifest.js:3` · `games/libre/models/index.js:19`
- **Constat** : Les 80 modèles sont déclarés dans `models/index.js` ; `manifest.js` reste vide (contrat §9).
- **Demande** : [`9-5-manifest.md`](requests/9-5-manifest.md) → mission 5 (Libre)

### C12 · Libre : monde infini sans origine flottante
- **Où** : `games/libre/world/index.js:28` · `docs/ARCHITECTURE.md:41`
- **Constat** : Aucun usage de `ctx.origin` ni de `world:rebase` : loin du départ, la précision des positions se dégrade (tremblements).
- **Demande** : [`9-5-origine-flottante.md`](requests/9-5-origine-flottante.md) → mission 5 (Libre)

### C13 · Arcade : coordonnées absolues, sans origine flottante
- **Où** : `games/arcade/AGENT.md:38` · `docs/ARCHITECTURE.md:41`
- **Constat** : Choix documenté (précision d'environ 1 mm jusqu'à 10 km), mais contraire à la règle commune.
- **Demande** : [`9-7-origine-flottante.md`](requests/9-7-origine-flottante.md) → mission 7 (Arcade)

### C14 · Libre : la pause n'est que sur Échap
- **Où** : `games/libre/game.js:50`
- **Constat** : Le contrat et les autres jeux proposent Échap et P ; ici P ouvre le mode photo. Avec la souris verrouillée, le premier Échap peut ne servir qu'à la libérer (non vérifié).
- **Demande** : [`9-5-pause-p.md`](requests/9-5-pause-p.md) → mission 5 (Libre)


## En double

### DB1 · Goofy : véhicules, personnages et effets en double de common/
- **Où** : `games/goofy/player/40-player-car.js` · `games/goofy/player/42-damage.js` · `games/goofy/people/43-people.js` · `games/goofy/fx/51-particles.js` · `docs/requests/4-jeux-integration-vehicules.md`
- **Constat** : Voitures (`player/40`, `42`), passants (`people/43`) et effets (`fx/51`) refont ce que fournit la mission 4.
- **Demande** : [`9-6-doublons-communs.md`](requests/9-6-doublons-communs.md) → mission 6 (Goofy)

### DB2 · Arcade : véhicules, personnages et effets en double de common/
- **Où** : `games/arcade/cars` · `games/arcade/people` · `games/arcade/gfx/fx.js` · `games/arcade/AGENT.md:41`
- **Constat** : Le dossier garde ses propres modèles parce que `common/` n'était qu'une ébauche ; les versions finales sont livrées.
- **Demande** : [`9-7-doublons-communs.md`](requests/9-7-doublons-communs.md) → mission 7 (Arcade)

### DB3 · Libre : ancien habitacle et anciens feux toujours présents
- **Où** : `games/libre/camera/cockpit.js:9` · `games/libre/drive/lights.js:4` · `games/libre/LIVRAISON.md:7` · `precache.json:537, 543`
- **Constat** : Plus aucun fichier ne les importe, alors que la livraison les dit supprimés. Ils sont copiés hors connexion.
- **Demande** : [`9-5-fichiers-morts.md`](requests/9-5-fichiers-morts.md) → mission 5 (Libre)


## Documentation, licences, rangement

### T1 · Interface : textes périmés (Fredoka, volumes, son)
- **Où** : `common/ui/tokens.css:43` · `common/ui/AGENT.md:46, 119` · `common/ui/settings.js:49, 76` · `menu/jeux.json:2`
- **Constat** : Repli `Fredoka` inutile, volumes et son encore mentionnés, commentaire du menu antérieur à la migration de Goofy.
- **Demande** : [`9-2-textes-perimes.md`](requests/9-2-textes-perimes.md) → mission 2 (Interface)

### T2 · Libellés des actions et touches personnalisées en double
- **Où** : `common/ui/settings.js:8, 103` · `common/core/input.js:20` · `common/core/boot.js:80`
- **Constat** : Deux tables de libellés ; les touches sont enregistrées par l'interface et par le noyau.
- **Demande** : [`9-2-doublons-reglages.md`](requests/9-2-doublons-reglages.md) → mission 2 (Interface)

### T3 · common/vehicles : manifeste et doc périmés, modèles GLB inutilisés
- **Où** : `common/vehicles/manifest.js:4` · `common/vehicles/AGENT.md:87`
- **Constat** : Les deux disent les GLB absents ; ils sont dans `assets/models/vehicles*/`. Le format `{glb,textures,audio}` n'est pas celui du contrat §9.
- **Demande** : [`9-4-manifeste-modeles.md`](requests/9-4-manifeste-modeles.md) → mission 4 (Véhicules)

### T4 · check-licenses échoue sur un fichier de notes
- **Où** : `assets/ui/LISEZ-MOI.md:1` · `tools/check-licenses.mjs`
- **Constat** : Seul échec de l'outil : `assets/ui/LISEZ-MOI.md` est compté comme une ressource.
- **Demande** : [`9-1-licences-lisez-moi.md`](requests/9-1-licences-lisez-moi.md) → mission 1 (Socle)

### T5 · common/core/AGENT.md dit que GLTFLoader manque
- **Où** : `common/core/AGENT.md:8, 84`
- **Constat** : Le fichier est dans `vendor/three/` et Libre l'utilise.
- **Demande** : [`9-1-agent-gltfloader.md`](requests/9-1-agent-gltfloader.md) → mission 1 (Socle)

### T6 · assets/licenses : table et notices inexactes
- **Où** : `assets/licenses/SOURCES-ET-LICENCES.md:8, 9, 10, 11, 12, 16` · `assets/models/README.md:9` · `vendor/three/GLTFLoader.js`
- **Constat** : « Utilisée dans » : seul Libre charge des modèles (routes, maisons, nature) ; Arcade, Goofy et le trafic/police n'en chargent aucun. La ligne GLTFLoader a une colonne en trop. Version de City Kit Roads (2.2) absente. Pas de fichier de licence MIT de Three.js dans `assets/licenses/`, et `GLTFLoader.js` n'a pas d'en-tête. README : « 165 sur 329 » pour 173 GLB. Les licences CC0 et OFL sont présentes.
- **Demande** : [`9-chef-licences.md`](requests/9-chef-licences.md) → chef

### T7 · Modèles Quaternius et galerie : sans propriétaire, matériaux hors budget
- **Où** : `OWNERS.md:10` · `assets/models/galerie.html` · `docs/CONTRACT.md:95`
- **Constat** : `assets/models/vehicles-quaternius/` et `galerie.html` ne sont attribués à personne. Les 7 modèles ont 6 à 8 matériaux (limite : 2) ; les triangles (environ 3 000) conviennent.
- **Demande** : [`9-chef-modeles-quaternius.md`](requests/9-chef-modeles-quaternius.md) → chef

### T8 · precache.json embarque des fichiers inutiles et oublie les licences
- **Où** : `chef/build_root.py:16` · `precache.json:49, 570`
- **Constat** : Sont copiés : modèles inutilisés, démos du ciel et des véhicules, galerie, aperçus PNG, v17 (qui contient de l'audio, sans lien depuis le menu). Les licences `.txt` sont exclues de la copie hors connexion.
- **Demande** : [`9-chef-precache-superflu.md`](requests/9-chef-precache-superflu.md) → chef

### T9 · src/ est une copie de legacy/src
- **Où** : `src` · `legacy/src` · `chef/assemble_missions.py:10`
- **Constat** : `diff -rq src legacy/src` ne montre aucune différence (environ 1,7 Mo). `chef/assemble_missions.py` cite encore `src/`.
- **Demande** : [`9-chef-dossier-src.md`](requests/9-chef-dossier-src.md) → chef

### T10 · Documents du chef périmés ou contradictoires
- **Où** : `docs/STATUS.md:9, 17, 19, 20` · `docs/DIRECTION.md:6, 7` · `docs/QUESTIONS.md:7` · `docs/BACKLOG.md:1` · `docs/COLLAB.md:6` · `docs/CONTRACT-CHANGELOG.md:11` · `OWNERS.md:15`
- **Constat** : STATUS dit que les jeux n'utilisent pas les modèles et que la mission 4 n'est branchée nulle part (faux pour Libre) ; Arcade « en cours » alors qu'une version est fusionnée. DIRECTION présente comme acquis des véhicules, modèles et touches communs : seul Libre utilise les premiers, Goofy n'a pas les touches. QUESTIONS demande encore la mise en ligne de `next`, déjà faite. Date de BACKLOG dépassée, COLLAB parle des ébauches, le journal du contrat n'a pas les ajouts de la mission 4.
- **Demande** : [`9-chef-docs-perimes.md`](requests/9-chef-docs-perimes.md) → chef

### T11 · docs/requests : statuts faux, dossier en trop
- **Où** : `docs/requests/1-chef-entrees.md:4` · `docs/requests/2-chef-police-fredoka.md:4` · `docs/requests/3-chef-template-ciel` · `docs/requests/5-chef-train.md:1`
- **Constat** : Restent « ouvertes » alors que traitées : `1-chef-audio`, `-chargeur`, `-couleurs`, `-cycle-de-vie`, `-entrees`, `-origine-flottante`, `-performances`, `-sauvegarde-reglages`, `2-chef-integration-ui`, `2-chef-police-fredoka` (tranché : Pixelify Sans), `3-1-couleurs-origine`. Le dossier `3-chef-template-ciel/` double la demande du même nom. `5-chef-train.md` n'a ni en-tête ni état.
- **Demande** : [`9-chef-statut-demandes.md`](requests/9-chef-statut-demandes.md) → chef
