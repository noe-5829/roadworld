# Revue de cohérence — 6 décembre 2026 (soir)
Relecteur : Agent 5 (ancienne mission 9). Version examinée : `main`, commit `2f12862` (fusion de la PR #19). Revue précédente : 5 décembre, commit `37a99cf`. Les numéros de ligne valent pour `2f12862` ; pour `docs/`, ils désignent la version d'avant les corrections de cette revue.

## Les règles, jeu par jeu
| Règle | Libre | Goofy | Arcade |
|---|---|---|---|
| Aucun son | oui | oui (`games/goofy/audio/41-audio.js` ne fait rien) | oui |
| Aucun CDN ni fichier distant | oui | oui | oui |
| Aucune triche (permise dans Goofy) | oui | sans objet | oui |
| Z Q S D + flèches | oui (`game.js:46`, à pied aussi) | **non** (B2) | oui (`game.js:34`, `onfoot/player.js:60, 65`) |
| Licence MIT (dépôt) | oui (`LICENSE`, `README.md:23`) | oui | oui |
| Une sauvegarde par jeu via `ctx.save` | oui | **écarts** (M2, C8, C9, N1) | une seule clé `p`, **écrite trop tard** (B3) |
| Licences à jour | **non** (T4, T6) | **non** (T6 : polices de `legacy/`) | **non** (T6 : Arcade charge 61 modèles Kenney, la table dit « Libre ») |
| Jouable hors connexion | oui (par le contenu de `precache.json`) | oui (idem) | oui (idem) |

Remarque sur le son : `legacy/route-infinie-v17.html` (l'ancienne v17) joue du son (`legacy/src/js/41-audio.js`). Elle n'est liée ni depuis le menu ni depuis `precache.json`, mais reste atteignable par son adresse (R1).

## Comment c'est vérifié
- Dépôt cloné à jour (`2f12862`), `AGENTS.md`, `OWNERS.md`, `docs/REVUE.md`, `docs/AGENTS-NOMS.md`, `docs/CONTRACT.md`, `docs/ARCHITECTURE.md`, `docs/DIRECTION.md`, `docs/STATUS.md`, `docs/ROADMAP.md`, `docs/QUESTIONS.md`, `docs/RETOURS-NOE-6DEC.md` relus en entier.
- `node tools/check-imports.mjs` : **2 erreurs**, les mêmes qu'avant (`games/goofy/save/v17-import.js:9, 11`). `node tools/check-licenses.mjs` : **1 échec**, le même (`assets/ui/LISEZ-MOI.md`, T4).
- `grep` sur le son, les adresses distantes, le stockage, les touches, les polices, la triche, `requestAnimationFrame`, `WebGLRenderer`, `ctx.origin`. Aucun fichier de plus de 600 lignes dans `common/`, `games/`, `menu/`, `tools/`.
- `python3 chef/build_root.py` lancé sur une copie : `precache.json` ressort **identique** (598 fichiers) ; il contient `games/arcade/missions/index.js` et `games/goofy/tools/31-tools.js`. Les 61 modèles d'Arcade et les 80 de `common/world/` existent dans `assets/models/` et dans `precache.json`.
- `common/world/index.js` importé sous Node : tous les noms promis par la proposition d'API existent ; 12 exports ne sont documentés nulle part (N3). `heightAt(0, 0)` et `biomeOf(0, 0)` répondent (5,4 m, « snow »).
- **Pas fait cette fois** : aucun lancement de navigateur. Le mode hors connexion est vérifié par le contenu de `precache.json`, pas réseau coupé ; l'absence d'erreur en console, M5, M7, M8 et les écrans ne sont pas revus. Goofy n'a pas changé depuis 37a99cf (aucun fichier de `games/goofy/` dans la différence), donc ce qui avait été reproduit à l'écran sur lui vaut toujours. La fluidité sur MacBook M1 n'est pas évaluée.

## Modèles et licences
- 365 fichiers GLB dans `assets/models/` (vehicles 50, vehicles-quaternius 7, roads 95, buildings 40, nature 173), inchangés.
- Chargés aujourd'hui : **Libre** (80 modèles, via `common/world/models/catalog.js`) et **Arcade** (61 modèles, `games/arcade/world/assets.js:5-15`). Goofy n'en charge aucun. `common/vehicles` n'en charge aucun (véhicules construits en code, `common/vehicles/manifest.js:5`).
- `assets/licenses/` : licences CC0 (Kenney, Quaternius), OFL des deux polices et MIT de Three.js présentes. La table et quelques notices sont à corriger (T6) ; les polices de `legacy/` n'y figurent pas.

## Monde commun (`common/world/`) : l'API est-elle documentée ?
**Oui pour l'essentiel, mais pas au bon endroit.** Avant cette revue, l'API n'existait que dans une demande restée « à valider » sans réponse (`docs/requests/5-monde-commun.md:4, 54`), dans `common/world/AGENT.md` et dans le JSDoc de `index.js` ; `CONTRACT.md` n'en disait rien. Contrôle contre le code :
- Tout ce que la proposition promet existe : `createWorld`, `load`, `prebuild`, `update`, `groundAt`, `push`, `heightAt`, `biomeOf`, `padAt`, `vehicleWorld`, `setThin`, `quality`, `config`, et les exports `SEA … shade`. Les six options `features` sont toutes lues (`common/world/cell.js:64-72`, `index.js:63, 82`).
- Écarts : la table des distances de vue dit ×1 pour `max`, le code donne 0,9 × le palier (`index.js:57`) ; 12 exports sans documentation (`QUALITY, WARP, biomeAt, fbm, halfWidth, hash2, noise2, normalAt, rng, roadFeatures, settlementWeight, template`) ; `surface` de `vehicleWorld` absent du contrat ; commentaires qui parlent encore de « Libre » (`common/world/models/catalog.js:1`).
- **Corrigé dans cette revue** : section `CONTRACT.md` § 10 ter (API, qualités, exports, limites), ligne `surface` au § 8, `common/world/` dans `ARCHITECTURE.md`. Reste à faire par les agents : N2, N3, C12.

## Les trois documents sont-ils d'accord ? (`CONTRACT.md`, `ARCHITECTURE.md`, `DIRECTION.md`)
| Point | Constat | Suite |
|---|---|---|
| Monde commun | `DIRECTION.md:33-38` le décide, `OWNERS.md:11` le range ; `CONTRACT.md` et `ARCHITECTURE.md` l'ignoraient | **corrigé** (`CONTRACT.md` § 10 ter, `ARCHITECTURE.md` arborescence et décisions) |
| Reprise de la v17 | `DIRECTION.md:23` : Goofy repart de zéro ; `CONTRACT.md:131` donnait la reprise de la v17 comme usage de Goofy, `ROADMAP.md` J5 « sauvegarde reprise », `STATUS.md:19`, et le code l'applique encore (`games/goofy/game.js:16`) | `CONTRACT.md` et `ROADMAP.md` **corrigés** ; code : N1 ; `STATUS.md` : [`9-chef-docs-perimes-6dec`](requests/9-chef-docs-perimes-6dec.md) |
| Vocabulaire « qualité » | monde : `max | standard | light` (`DIRECTION.md:36`) ; réglages et `ctx.perf` : `auto | low | medium | high` (`CONTRACT.md:50, 80`) | **précisé** dans `CONTRACT.md` § 10 ter |
| Origine flottante | `ARCHITECTURE.md:40` et `CONTRACT.md:124` l'exigent ; ni `common/world/` ni Arcade ne l'appliquent | **dit** dans les deux documents ; code : C12, C13 |
| Chargement en 10 s | décidé (`DIRECTION.md:24`), absent de `ARCHITECTURE.md` et de `PERFORMANCE.md` | `ARCHITECTURE.md` **corrigé** ; `PERFORMANCE.md` : T13 |
| Une sauvegarde par jeu | `DIRECTION.md:17`, `CONTRACT.md:50`, `ARCHITECTURE.md:37` d'accord ; le code les respecte sauf Goofy (M2, C8) et Arcade (B3) | rien à changer dans les documents |
| Touche d'interaction | `CONTRACT.md:47` : F dans Libre et Goofy, E dans Arcade ; le code le fait (`libre/game.js:47`, `goofy/player/30-state.js:119`, `arcade/game.js:35`) | cohérent (C4 clos) |
| Noms des agents | `DIRECTION.md:41-44` et `ROADMAP.md:10` disaient « agent 5/6/7/8/9 » (anciens numéros) alors que `AGENTS-NOMS.md` donne d'autres noms ; « Agent 5 » désigne maintenant le relecteur | `ROADMAP.md` **corrigé** ; `DIRECTION.md` : [`9-chef-docs-perimes-6dec`](requests/9-chef-docs-perimes-6dec.md) |
| Arcade et Smashy Road | `RETOURS-NOE-6DEC.md:48` : « copie la plus proche possible » ; `DIRECTION.md:11` : « inspiré de » ; `AGENTS.md:25` interdit tout fichier, nom, logo, code du jeu d'origine | pas de contradiction de fond ; `DIRECTION.md` à mettre à jour |
| Thème de Goofy | `RETOURS-NOE-6DEC.md:50` : l'orange devient violet ; `DESIGN.md:31` et `common/ui/tokens.css:74` : orange | `DESIGN.md` **corrigé** (note) ; code : retour de Noé déjà donné à l'agent |

## Corrigé depuis la revue du 5 décembre
- **B1 · hors connexion** : `chef/build_root.py:17` n'écarte plus `missions` et `tools` qu'à la racine ; `precache.json` contient les fichiers d'Arcade et de Goofy.
- **C4 · touche d'interaction** : tranchée (F dans Libre et Goofy, E dans Arcade) et écrite dans `CONTRACT.md:47`.
- **C11 · manifeste de Libre** : Libre ne charge plus rien lui-même (le monde est dans `common/world/`) : un `manifest.js` vide est normal. Le même défaut est passé dans le monde commun (N2).
- **T8 · précache superflu** : démos, galerie, aperçus et `legacy/` écartés. **T9** : `src/` supprimé. **T11** : statuts des demandes corrigés, dossier en double supprimé.
- **T7** : les modèles Quaternius et la galerie ont un propriétaire (`OWNERS.md:10, 17`). Les 7 modèles Quaternius ont toujours trop de matériaux, mais aucun n'est utilisé.
- **Arcade v2** : branché sur `common/vehicles`, `common/fx` et `common/people` (DB2 presque soldé), Z Q S D en place, modèles GLB de la ville.
- **DB3** : `games/libre/camera/cockpit.js` supprimé.

## Cassé — bloquant

### B2 · Goofy : Z Q S D + flèches non respecté
- **Où** : `games/goofy/player/70-simulation.js:104, 105, 106` · `games/goofy/foot/67-foot.js:177, 181` · `games/goofy/player/30-state.js:112, 115, 116, 117` · `games/goofy/game.js:13` · `games/goofy/index.html:29, 30, 31`
- **Constat** : ↑ et ↓ ne font rien ; Q passe en conduite normale et D lance le turbo (ni l'un ni l'autre ne tourne) ; seules ← et → tournent. `bindings` ne déclare que la pause : l'écran Commandes n'affiche rien d'autre et aucune touche n'est réassignable. Inchangé depuis 37a99cf.
- **Demande** : [`9-6-touches-zqsd`](requests/9-6-touches-zqsd.md) → mission 6 (Goofy)

### B3 · Arcade : la progression est perdue si on quitte en pleine partie
- **Où** : `games/arcade/economy/index.js:11` · `games/arcade/missions/index.js:22` · `games/arcade/game.js:175`
- **Constat** : `earn()` ajoute l'argent sans écrire ; la sauvegarde (`ctx.save.set('p', …)`) n'a lieu qu'à la fin d'une partie, à un achat (`economy/index.js:15`), au garage ou pour un secret. Gains et missions réussies sont perdus si on quitte avant. Le code concerné n'a pas changé avec la v2 ; reproduit le 5 décembre.
- **Demande** : [`9-7-sauvegarde-perdue`](requests/9-7-sauvegarde-perdue.md) → mission 7 (Arcade)

## Cassé — gênant

### M1 · « Effacer la partie » : une ancienne sauvegarde peut revenir
- **Où** : `common/core/save.js:54, 115`
- **Constat** : la reprise `legacySave` s'applique dès qu'aucune sauvegarde n'est stockée ; `clear()` n'efface que la clé et sa copie, jamais les anciennes clés, qui sont donc reprises au rechargement. Ignorée aussi si une autre page a écrit dans la sauvegarde avant.
- **Demande** : [`9-1-effacer-partie`](requests/9-1-effacer-partie.md) → mission 1 (Socle)

### M2 · Goofy : « Effacer la partie » ne l'efface pas ; accès direct à localStorage
- **Où** : `games/goofy/save/v17-import.js:9, 11` · `games/goofy/game.js:5, 16`
- **Constat** : effacer puis recharger rétablit la partie de la v17. Les deux lectures de `localStorage` sont les deux erreurs de `check-imports`. Voir N1 : la reprise elle-même n'est plus voulue.
- **Demande** : [`9-6-reprise-v17`](requests/9-6-reprise-v17.md) → mission 6 (Goofy)

### M3 · createSettings non exporté : les réglages du menu sont perdus
- **Où** : `common/core/index.js:3-9` · `menu/menu.js:26, 28`
- **Constat** : le menu retombe sur des réglages en mémoire ; son commentaire cite un fichier qui n'existe pas.
- **Demande** : [`9-1-createsettings`](requests/9-1-createsettings.md) → mission 1 (Socle)

### M4 · ctx.audio.beep annoncé mais absent
- **Où** : `common/core/audio.js:6, 11` · `common/core/index.js:139` · `docs/CONTRACT.md:22`
- **Constat** : le contrat et le typedef disent `beep` ; l'objet n'en a pas (un appel lèverait une erreur). Aucun jeu ne l'appelle.
- **Demande** : [`9-1-audio-beep`](requests/9-1-audio-beep.md) → mission 1 (Socle)

### M5 · Pixelify Sans : « fi » se lit comme un « A »
- **Où** : `common/ui/base.css:12` · `menu/index.html:37`
- **Constat** : la tuile Goofy affiche « Route InAnie ». Polices inchangées ; non revu à l'écran cette fois.
- **Demande** : [`9-2-ligature-fi`](requests/9-2-ligature-fi.md) → mission 2 (Interface)

### M6 · Libre : le HUD affiche « $ 0 » alors qu'il n'y a pas d'argent
- **Où** : `games/libre/hud/index.js:32` · `common/ui/hud.js:35, 56`
- **Constat** : `set('cash', null)` ne masque pas le compteur, que la mise en page `libre` crée toujours. (Noé veut un jour de l'argent dans Libre : `RETOURS-NOE-6DEC.md:8, 13` ; à régler en même temps.)
- **Demande** : [`9-5-argent-hud`](requests/9-5-argent-hud.md) → mission 5 (Libre)

### M7 · Goofy : la touche « Entrée » de l'écran d'accueil est illisible
- **Où** : `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`
- **Constat** : le `<kbd>` hérite du `text-shadow` noir de `#playhint`.
- **Demande** : [`9-6-entree-illisible`](requests/9-6-entree-illisible.md) → mission 6 (Goofy)

### M8 · Arcade : le sous-titre « ROAD WORLD » est dédoublé
- **Où** : `games/arcade/screens/arcade.css:4, 5`
- **Constat** : le `<small>` rouge hérite du gros contour noir du logo. CSS inchangé par la v2 ; non revu à l'écran.
- **Demande** : [`9-7-titre-illisible`](requests/9-7-titre-illisible.md) → mission 7 (Arcade)

## Design différent d'un jeu à l'autre

### D1 · Goofy : polices hors projet sur les canvas
- **Où** : `games/goofy/world/23-structures.js:60` · `games/goofy/police/66-police.js:72` · `games/goofy/bosses/61-entities.js:19`
- **Constat** : RI Num / RI Txt / Impact / Arial, Barlow Condensed, system-ui ; le design demande Silkscreen et Pixelify Sans.
- **Demande** : [`9-6-polices-canvas`](requests/9-6-polices-canvas.md) → mission 6 (Goofy)

### D2 · Libre : garage hors du design commun
- **Où** : `games/libre/hud/index.js:60, 61, 67, 74`
- **Constat** : styles écrits en ligne, émoji 🔒 illisible, couleurs `#111` et `#555` en dur.
- **Demande** : [`9-5-garage-style`](requests/9-5-garage-style.md) → mission 5 (Libre)

### D3 · Écrans d'erreur du noyau en polices système
- **Où** : `common/core/debug.js:17, 37, 39`
- **Constat** : mineur.
- **Demande** : [`9-1-polices-erreur`](requests/9-1-polices-erreur.md) → mission 1 (Socle)

## Incohérent avec le contrat ou les demandes

### C1 · Arcade : le bouton « Menu » du titre ne mène pas à la racine
- **Où** : `games/arcade/game.js:143` · `games/arcade/screens/index.js:22`
- **Constat** : il ouvre `../../menu/index.html` (la source) au lieu de la racine.
- **Demande** : [`9-7-bouton-menu`](requests/9-7-bouton-menu.md) → mission 7 (Arcade)

### C2 · Arcade : second WebGLRenderer et requestAnimationFrame
- **Où** : `games/arcade/garage/stage.js:10` · `games/arcade/garage/index.js:9, 10`
- **Constat** : contraire à `ARCHITECTURE.md:41` (un seul renderer, boucle du noyau) ; un second contexte GPU coûte cher sur le M1.
- **Demande** : [`9-7-second-renderer`](requests/9-7-second-renderer.md) → mission 7 (Arcade)

### C3 · Arcade : actions aux noms non standard
- **Où** : `games/arcade/game.js:35`
- **Constat** : `hand` au lieu de `handbrake` (pas de libellé français ni de manette) ; `slot2` et `missions` s'affichent bruts dans l'écran Commandes.
- **Demande** : [`9-7-action-frein-a-main`](requests/9-7-action-frein-a-main.md) → mission 7 (Arcade)

### C5 · Goofy : requestAnimationFrame dans un effet
- **Où** : `games/goofy/fx/goofy-stuff.js:103`
- **Constat** : la boucle tourne à part du noyau (pause comprise).
- **Demande** : [`9-6-raf`](requests/9-6-raf.md) → mission 6 (Goofy)

### C6 · Goofy : le screamer est toujours là
- **Où** : `games/goofy/fx/goofy-stuff.js:36, 116` · `games/goofy/cheats.html:66` · `games/goofy/ui/style.css:62` · `docs/BACKLOG.md:59`
- **Constat** : Noé a demandé de le retirer (les effets de couleurs restent).
- **Demande** : [`9-6-screamer`](requests/9-6-screamer.md) → mission 6 (Goofy)

### C7 · Goofy : entrée discrète des réglages jamais branchée
- **Où** : `common/ui/index.js:36` · `games/goofy/index.html:45` · `docs/requests/6-2-bouton-discret.md:18`
- **Constat** : la réponse à la demande 6-2 dit que Goofy appelle `addHiddenEntry` ; aucun appel dans `games/`.
- **Demande** : [`9-6-entree-reglages`](requests/9-6-entree-reglages.md) → mission 6 (Goofy)

### C8 · Goofy : cheats.html importe un fichier interne du noyau
- **Où** : `games/goofy/cheats.html:64`
- **Constat** : `common/core/save.js` au lieu de `index.js`.
- **Demande** : [`9-6-import-interne`](requests/9-6-import-interne.md) → mission 6 (Goofy)

### C9 · Exporter createSave et vérifier les scripts des pages HTML
- **Où** : `common/core/save.js:18` · `games/goofy/cheats.html:64` · `tools/check-imports.mjs`
- **Constat** : `createSave` n'est pas exporté par `index.js`, et `check-imports` ne lit pas les scripts des pages HTML : l'écart passe inaperçu.
- **Demande** : [`9-1-export-createsave`](requests/9-1-export-createsave.md) → mission 1 (Socle)

### C10 · Goofy : paliers de performance, manifest.js et START_MONEY
- **Où** : `games/goofy/manifest.js:2` · `games/goofy/engine/modules.js:13` · `games/goofy/config.js:8`
- **Constat** : Goofy ne lit jamais `ctx.perf.tier` ; `manifest.js` est une liste de scripts (le nom est réservé aux ressources) ; `START_MONEY` n'est pas utilisé.
- **Demande** : [`9-6-noyau-ignore`](requests/9-6-noyau-ignore.md) → mission 6 (Goofy)

### C12 · Monde commun : pas d'origine flottante
- **Où** : `common/world/index.js:55` (aucun appel à `ctx.origin` dans `common/world/` ni `games/libre/`) · `docs/ARCHITECTURE.md:40`
- **Constat** : loin du départ, la précision des positions se dégrade (tremblements). Le défaut était dans Libre ; il est maintenant dans le monde que Goofy va aussi utiliser.
- **Demande** : [`9-5-origine-flottante`](requests/9-5-origine-flottante.md) → mission 5 (Monde commun)

### C13 · Arcade : coordonnées absolues, sans origine flottante
- **Où** : `games/arcade/world/index.js:2`
- **Constat** : choix documenté (« le noyau ne reçoit jamais update() »), contraire à la règle commune.
- **Demande** : [`9-7-origine-flottante`](requests/9-7-origine-flottante.md) → mission 7 (Arcade)

### C14 · Libre : la pause n'est que sur Échap
- **Où** : `games/libre/game.js:48`
- **Constat** : les autres jeux proposent Échap et P ; ici P ouvre le mode photo (`game.js:48`). Avec la souris verrouillée, le premier Échap peut ne servir qu'à la libérer (non vérifié).
- **Demande** : [`9-5-pause-p`](requests/9-5-pause-p.md) → mission 5 (Libre)

### N1 · Goofy reprend encore la partie de la v17, contre la décision du 6 décembre
- **Où** : `games/goofy/game.js:5, 16` · `games/goofy/save/v17-import.js:1-12` · `docs/DIRECTION.md:23`
- **Constat** : Noé a décidé que Goofy repart de zéro. Le code lit encore les clés `route-infinie-v17` et `gabriel-img` dans `localStorage`. Il faut le retirer (et non le porter sur `legacySave`, ce que demandait la revue du 5 décembre), ce qui règle aussi M2.
- **Demande** : [`9-6-reprise-v17`](requests/9-6-reprise-v17.md) (mise à jour) → mission 6 (Goofy)

### N2 · Monde commun : ressources déclarées dans le code, pas dans `manifest.js`
- **Où** : `common/world/models/index.js:8, 17-19` · `common/world/models/catalog.js:1, 3` · `docs/CONTRACT.md:96`
- **Constat** : le contrat réserve `manifest.js` à la liste des fichiers chargés par un module ; `common/world/` n'en a pas et enregistre ses 80 modèles dans `models/index.js`. Les commentaires parlent encore de « Libre » et du « monde de Libre ».
- **Demande** : [`9-5-monde-manifest`](requests/9-5-monde-manifest.md) → mission 5 (Monde commun)

### N3 · Monde commun : documentation à resynchroniser
- **Où** : `common/world/AGENT.md:24` · `docs/requests/5-monde-commun.md:38-45, 54` · `common/world/index.js:18-23`
- **Constat** : 12 exports sans documentation ; table des distances de vue fausse pour `max` (×1 écrit, 0,9 réel) ; la demande d'origine n'a toujours pas de réponse du chef.
- **Demande** : [`9-5-monde-doc`](requests/9-5-monde-doc.md) → mission 5 (Monde commun) ; réponse du chef : [`9-chef-contrat-monde`](requests/9-chef-contrat-monde.md)

## En double

### DB1 · Goofy : véhicules, personnages et effets en double de common/
- **Où** : `games/goofy/player/40-player-car.js` · `games/goofy/player/42-damage.js` · `games/goofy/people/43-people.js` · `games/goofy/fx/51-particles.js` · `games/goofy/player/42-damage.js:11`
- **Constat** : Goofy n'importe rien de `common/vehicles`, `people`, `fx`, `world`. C'est l'étape suivante annoncée (`DIRECTION.md:42`).
- **Demande** : [`9-6-doublons-communs`](requests/9-6-doublons-communs.md) → mission 6 (Goofy)

### DB2 · Arcade : il reste deux doublons et un fichier mort
- **Où** : `games/arcade/gfx/models.js:1-4` (190 lignes, `buildModel` n'est appelé nulle part ; copié dans `precache.json:491`) · `games/arcade/gfx/people.js:6` et `games/arcade/people/ped.js:2` (géométrie des personnages à côté de `createPerson`)
- **Constat** : véhicules et effets passent maintenant par `common/` ; foule aussi (`game.js:14`).
- **Demande** : [`9-7-doublons-communs`](requests/9-7-doublons-communs.md) (mise à jour) → mission 7 (Arcade)

### DB3 · Libre : anciens feux toujours présents
- **Où** : `games/libre/drive/lights.js:4` · `precache.json:566`
- **Constat** : plus aucun fichier ne l'importe ; copié hors connexion. (L'ancien habitacle est supprimé.)
- **Demande** : [`9-5-fichiers-morts`](requests/9-5-fichiers-morts.md) (mise à jour) → mission 5 (Libre)

## Documentation, licences, rangement

### T1 · Interface : textes périmés (Fredoka, volumes, son)
- **Où** : `common/ui/tokens.css:43` · `common/ui/AGENT.md:46, 105, 119` · `common/ui/settings.js:49, 76` · `menu/jeux.json:2`
- **Constat** : repli `Fredoka` inutile, volumes et son mentionnés, commentaire du menu antérieur à la migration de Goofy.
- **Demande** : [`9-2-textes-perimes`](requests/9-2-textes-perimes.md) → mission 2 (Interface)

### T2 · Libellés des actions et touches personnalisées en double
- **Où** : `common/ui/settings.js:8, 115` · `common/core/input.js:5` · `common/core/boot.js:82`
- **Constat** : deux tables de libellés ; les touches sont enregistrées par l'interface et par le noyau.
- **Demande** : [`9-2-doublons-reglages`](requests/9-2-doublons-reglages.md) → mission 2 (Interface)

### T3 · common/vehicles : manifeste et doc périmés
- **Où** : `common/vehicles/manifest.js:1-5` · `common/vehicles/AGENT.md:87`
- **Constat** : ils disent les GLB absents ; ils sont dans `assets/models/vehicles*/`. Le format `{glb, textures, audio}` n'est pas celui du contrat § 9.
- **Demande** : [`9-4-manifeste-modeles`](requests/9-4-manifeste-modeles.md) → mission 4 (Véhicules)

### T4 · check-licenses échoue sur un fichier de notes
- **Où** : `assets/ui/LISEZ-MOI.md:1` · `tools/check-licenses.mjs`
- **Constat** : seul échec de l'outil.
- **Demande** : [`9-1-licences-lisez-moi`](requests/9-1-licences-lisez-moi.md) → mission 1 (Socle)

### T5 · common/core/AGENT.md dit que GLTFLoader manque
- **Où** : `common/core/AGENT.md:8, 84`
- **Constat** : le fichier est dans `vendor/three/`, et Libre et Arcade s'en servent.
- **Demande** : [`9-1-agent-gltfloader`](requests/9-1-agent-gltfloader.md) → mission 1 (Socle)

### T6 · assets/licenses : table incomplète
- **Où** : `assets/licenses/SOURCES-ET-LICENCES.md:8-12` · `vendor/three/GLTFLoader.js:1` · `legacy/src/fonts/` (`anton.woff`, `fira400/500/600/700.woff`)
- **Constat** : « Utilisée dans » dit Libre seul pour les routes, maisons et nature : Arcade les charge aussi (`games/arcade/world/assets.js:3-15`) et `common/world/` pour Goofy. Les véhicules Kenney et Quaternius sont « pas encore utilisés » : exact. Les polices Fira et Anton de `legacy/` n'ont ni ligne ni fichier de licence. `GLTFLoader.js` n'a pas d'en-tête de licence. Corrigé depuis : version de City Kit Roads, `three-LICENSE.txt`, « 173 sur 329 ».
- **Demande** : [`9-chef-licences-6dec`](requests/9-chef-licences-6dec.md) → chef

### T10 · Documents du chef encore périmés
- **Où** : `docs/STATUS.md:3, 9, 17, 19` · `docs/DIRECTION.md:11, 41-44, 46-49` · `docs/QUESTIONS.md:7, 27, 30, 31` · `docs/BACKLOG.md:1` · `docs/COLLAB.md:6` · `docs/CONTRACT-CHANGELOG.md:12` · `AGENTS.md:17` · `common/AGENT.md:5-13`
- **Constat** : `STATUS.md:3` attend la comparaison des cartes (tranchée : `DIRECTION.md:21`), `:9` dit que seul Libre charge des modèles (Arcade aussi), `:17` que seul Libre utilise les véhicules du module (Arcade aussi), `:19` parle d'une reprise v17. `QUESTIONS.md` pose encore la comparaison des cartes (`:27`), la durée de chargement (`:30`, tranchée : 10 s) et le train (`:31`, tranché : oui). `DIRECTION.md` appelle « agent 5 à 9 » les anciens numéros, garde en « à voir plus tard » des points décidés (`:46-49`) et ne reflète pas la décision « copie au plus près » d'Arcade. `BACKLOG.md` est daté du 2 décembre. `COLLAB.md:6` parle de stubs qui n'existent plus. Le journal du contrat n'a ni les ajouts de la mission 4 ni le monde commun. `AGENTS.md:17` et `common/AGENT.md:5-13` ne citent pas `world/`.
- **Demande** : [`9-chef-docs-perimes-6dec`](requests/9-chef-docs-perimes-6dec.md) et [`9-chef-contrat-monde`](requests/9-chef-contrat-monde.md) → chef

### T12 · OWNERS.md et AGENTS-NOMS.md ne se recoupent pas
- **Où** : `docs/AGENTS-NOMS.md:10, 12` · `OWNERS.md:7, 14, 15`
- **Constat** : « Agent 6 » est l'ancienne mission « 10 », qui n'existe pas dans `OWNERS.md` (les missions 1 et 2 sont séparées) ; `tools/results/` est cité chez l'Agent 4 mais n'a pas de propriétaire dans `OWNERS.md` (`tools/` va à la mission 1) ; la mission 3 (ciel, rendu, `PERFORMANCE.md`) n'a pas de nom d'agent.
- **Demande** : [`9-chef-owners-noms`](requests/9-chef-owners-noms.md) → chef

### T13 · Budget de chargement de 10 s absent de PERFORMANCE.md
- **Où** : `docs/PERFORMANCE.md:10` · `docs/DIRECTION.md:24`
- **Constat** : décidé le 6 décembre, non écrit là où les agents cherchent leurs budgets.
- **Demande** : [`9-3-budget-chargement`](requests/9-3-budget-chargement.md) → mission 3 (Ciel et rendu)

### R1 · Remarque : la v17 publiée joue du son
- **Où** : `legacy/route-infinie-v17.html` · `legacy/src/js/41-audio.js`
- **Constat** : hors menu, hors précache, mais accessible par son adresse. À trancher par le chef : garder en ligne, ou ne pas publier `legacy/`. Repris dans [`9-chef-docs-perimes-6dec`](requests/9-chef-docs-perimes-6dec.md).

## Bilan
**41 points ouverts** (2 bloquants, 8 gênants, 3 de design, 15 d'incohérence, 3 doublons, 9 de documentation, 1 remarque) ; **6 clos** depuis le 5 décembre (B1, C4, C11, T8, T9, T11) ; 3 en partie (DB2, DB3, T6). Les défauts nouveaux de cette revue : N1, N2, N3, T12, T13, R1.
Ordre conseillé pour Noé : B2 (Goofy est le jeu à finir en premier), N1 + M2 (même chantier), B3, M4 + M3 + M1 (noyau, petits), puis C12 avant que Goofy adopte le monde commun.
