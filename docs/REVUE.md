# Revue de cohérence — 7 décembre 2026
Relecteur : Agent 5 (ancienne mission 9). Version examinée : `main`, commit `4012f4c` (fusion de la PR #25). Revue précédente : commit `2f12862` (6 décembre). Les numéros de ligne valent pour `4012f4c` ; pour `docs/`, ils désignent la version d'avant les corrections de cette revue.

## Les règles, jeu par jeu
| Règle | Libre | Goofy | Arcade |
|---|---|---|---|
| Aucun son | oui | oui (`games/goofy/audio/41-audio.js` ne fait rien) | oui |
| Aucun CDN ni fichier distant | oui | oui | oui |
| Aucune triche (permise dans Goofy) | oui | sans objet | oui |
| Z Q S D + flèches | oui (`game.js:73`, à pied aussi : `game.js:166, 170`) | **non** (B2) | oui (`game.js:34`, `onfoot/player.js:60, 65`) |
| Licence MIT (dépôt) | oui (`LICENSE`, `README.md:23`) | oui | oui |
| Une sauvegarde par jeu via `ctx.save` | oui (`game.js:58, 105`) | **écarts** (M2, C8, N1) | une seule clé `p`, **écrite trop tard** (B3) |
| Licences à jour | oui | oui | oui |
| Jouable hors connexion | oui (par `precache.json`) | oui (idem) | oui (idem) |

Licences : `node tools/check-licenses.mjs` répond « OK (374 fichiers) » ; la table couvre maintenant Arcade, le monde commun et les polices de `legacy/` (`assets/licenses/SOURCES-ET-LICENCES.md:10-12, 17-18`, `legacy-fonts-OFL.txt`).

## Comment c'est vérifié
- Dépôt cloné à jour (`4012f4c`, 12 commits depuis `2f12862`). Relus : `AGENTS.md`, `OWNERS.md`, `docs/REVUE.md`, `docs/AGENTS-NOMS.md`, `docs/DIRECTION.md`, `docs/PLAN.md`, `docs/STATUS.md`, `docs/QUESTIONS.md`, `docs/CONTRACT-CHANGELOG.md`, `common/world/AGENT.md`, et les différences de `CONTRACT.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `DESIGN.md`, `OWNERS.md` depuis `2f12862`.
- `node tools/check-imports.mjs` (qui lit maintenant les pages HTML) : **3 erreurs**, toutes dans Goofy : `games/goofy/cheats.html:64` (C8), `games/goofy/save/v17-import.js:9, 11` (M2).
- `grep` sur le son, les adresses distantes, le stockage, les touches, les polices, la triche, `requestAnimationFrame`, `WebGLRenderer`, `ctx.origin`. Aucun fichier de plus de 600 lignes dans `common/`, `games/`, `menu/` ; `tools/smoke.py` en a 611 (R1).
- `python3 chef/build_root.py` sur une copie : `precache.json` ressort **identique** (603 fichiers). Il contient les nouveaux fichiers (`common/world/relief.js`, `common/world/vegetation/goofy.js`, `games/libre/trains/index.js`, `common/ui/panels.js`) et aucun fichier importé par le code n'en est absent.
- `common/world/index.js` importé sous Node : tous les exports sont décrits dans `CONTRACT.md` § 10 ter.
- **Navigateur** : pas de lancement de mon côté (Chromium n'est pas installé ici). Le testeur (Agent 4) a fait sa passe sur `2f12862` : zéro erreur, chargement sous 4 s, hors connexion complet (`tools/results/notes.md`). **Aucune passe navigateur n'existe encore sur `4012f4c`** : le monde v2 (relief de Goofy, vue lointaine), le train de Libre et la reprise de la sauvegarde dans le noyau n'ont été vus que par leurs auteurs. M7, M8 et D1 : constats de code, pas revus à l'écran.

## Monde commun (`common/world/`) : l'API est-elle documentée ?
**Oui.** `CONTRACT.md` § 10 ter (écrit à la revue précédente, mis à jour dans celle-ci pour la v2 : relief 32×32, deux anneaux de cellules, budget de temps de `prebuild`, graine) décrit tout ce que le code exporte (contrôle sous Node : aucun export manquant). Reste dans `common/world/AGENT.md` (N3) : la liste des exports et la mention « Propriétaire : agent 5 », qui désigne maintenant le relecteur. Ce que le monde ne respecte toujours pas : l'origine flottante (C12) et le `manifest.js` (N2).

## Les trois documents sont-ils d'accord ? (`CONTRACT.md`, `ARCHITECTURE.md`, `DIRECTION.md`)
| Point | Constat | Suite |
|---|---|---|
| Monde commun | décrit dans les trois (`DIRECTION.md:33-38`, `ARCHITECTURE.md` arborescence et décisions, `CONTRACT.md` § 10 ter) | cohérent |
| Version du contrat | `common/core/api-version.js:4` dit 1.2.0, `CONTRACT-CHANGELOG.md:14-15` aussi ; mais `CONTRACT.md` ne décrivait ni `createSave`/`createSettings` exportés, ni `beep`, ni `createPanelCycle`, et disait encore que `beep` manque (`CONTRACT.md:22`) | **corrigé** (`CONTRACT.md` § 10 ter, § 10 quater, ligne 22) |
| Reprise d'anciennes clés | le noyau reprend maintenant clé par clé, une fois, et `clear()` efface les anciennes clés (`common/core/save.js:19-22, 58-71, 123-131`) ; `CONTRACT.md:153` disait le contraire (« sans jamais effacer l'ancienne clé ») | **corrigé** |
| Reprise de la v17 par Goofy | `DIRECTION.md:23` : Goofy repart de zéro ; le code la reprend encore, et après « Effacer la partie » elle revient (`games/goofy/game.js:16`, `save/v17-import.js:6-10` ; `DIRECTION.md:25`) | code : N1, M2 |
| Monde de départ | `DIRECTION.md:21` : la carte de Goofy ; le code l'a fait (`common/world/AGENT.md:14`) ; `DIRECTION.md:22` annonce encore ce portage comme « prochaine étape » | demande [`9-chef-docs-perimes-7dec`](requests/9-chef-docs-perimes-7dec.md) |
| Vocabulaire « qualité » | monde : `max | standard | light` ; réglages : `auto | low | medium | high` | précisé dans `CONTRACT.md` § 10 ter |
| Origine flottante | `ARCHITECTURE.md:42` et `CONTRACT.md:146` l'exigent ; ni le monde commun ni Arcade ne l'appliquent | dit dans les deux ; code : C12, C13 |
| Chargement en 10 s | `DIRECTION.md:24` ; maintenant dans `ARCHITECTURE.md` et `PERFORMANCE.md:10` ; code : budget de 8 s dans `world.prebuild` (`common/world/index.js`) | **cohérent** (`PERFORMANCE.md` corrigé) |
| Touche d'interaction | `CONTRACT.md:47` : F dans Libre et Goofy, E dans Arcade ; le code le fait | cohérent |
| Noms des agents | `DIRECTION.md:41-44` et `ROADMAP.md:10` emploient les noms d'`AGENTS-NOMS.md` | cohérent |
| Thème de Goofy | `DESIGN.md:31` disait l'orange ; `common/ui/tokens.css:74` est violet (`#a777ff`) | **corrigé** (`DESIGN.md`) |

## Corrigé depuis la revue précédente (15 points)
- **M1** : `common/core/save.js:19-22, 58-71, 123-131` : marqueur « legacy » conservé, `clear()` efface les anciennes clés déclarées. (Goofy n'en déclare aucune : voir M2.)
- **M3** : `common/core/index.js:6` exporte `createSettings` (le menu s'en sert : `menu/menu.js:26`). **C9** : `common/core/index.js:7` exporte `createSave`, et `tools/check-imports.mjs` lit les pages HTML (il voit maintenant `cheats.html:64`).
- **M4** : `common/core/audio.js:13` : `beep()` muet.
- **M5** : `common/ui/base.css:14-16` : `font-variant-ligatures: none`.
- **M6** : Libre a de l'argent (distance et sauts : `games/libre/game.js:43, 53, 58, 130` ; `DIRECTION.md:53`) ; le compteur n'est plus un « $ 0 » sans cause.
- **D3** : `common/core/debug.js:37, 39` utilisent les polices du projet.
- **T1** : plus de Fredoka dans `common/ui/tokens.css`, plus de volume dans `common/ui/settings.js` (`common/ui/AGENT.md:46` : « pas de réglage de volume »), `menu/jeux.json` à jour. **T2** : plus de table `ACTION_LABELS` dans `common/ui/settings.js`.
- **T4** : `check-licenses` OK. **T5** : `common/core/AGENT.md:84`. **T6** : voir plus haut.
- **T12** : `AGENTS-NOMS.md` dit que l'Agent 6 reprend les missions 1 et 2 ; `OWNERS.md` donne `tools/results/` au testeur ; `DIRECTION.md:56` dit que la mission 3 n'a pas d'agent.
- **T13** : budget de 10 s écrit dans `PERFORMANCE.md:10` (par moi : la mission 3 n'a pas d'agent). **R1 (ancien)** : la v17 est supprimée (`DIRECTION.md:57`) ; `legacy/` ne contient plus que `README.md` et `src/`.
- Aussi : `STATUS.md`, `QUESTIONS.md`, `AGENTS.md:17`, `common/AGENT.md:14` et le journal du contrat sont à jour.

## Cassé — bloquant

### B2 · Goofy : Z Q S D + flèches non respecté
- **Où** : `games/goofy/player/70-simulation.js:104, 105, 106` · `games/goofy/foot/67-foot.js:177, 181` · `games/goofy/player/30-state.js:112, 115, 116, 117` · `games/goofy/game.js:13` · `games/goofy/index.html:29, 30, 31`
- **Constat** : ↑ et ↓ ne font rien ; Q passe en conduite normale et D lance le turbo (ni l'un ni l'autre ne tourne) ; seules ← et → tournent. `bindings` ne déclare que la pause : l'écran Commandes n'affiche rien d'autre. Le testeur le signale aussi (`8-6-goofy-touches-qd`). Goofy n'a presque pas changé depuis le 5 décembre (seuls `config.js` et `index.html` : Léviathan à acheter).
- **Demande** : [`9-6-touches-zqsd`](requests/9-6-touches-zqsd.md) → mission 6 (Goofy, Agent 2)

### B3 · Arcade : la progression est perdue si on quitte en pleine partie
- **Où** : `games/arcade/economy/index.js:11` · `games/arcade/missions/index.js:22` · `games/arcade/game.js:175`
- **Constat** : `earn()` ajoute l'argent sans écrire ; la sauvegarde n'a lieu qu'à la fin d'une partie, à un achat (`economy/index.js:15`), au garage ou pour un secret. Arcade n'a pas changé depuis le 5 décembre.
- **Demande** : [`9-7-sauvegarde-perdue`](requests/9-7-sauvegarde-perdue.md) → mission 7 (Arcade, Agent 3)

## Cassé — gênant

### M2 · Goofy : accès direct à localStorage, reprise de la v17
- **Où** : `games/goofy/save/v17-import.js:9, 11` · `games/goofy/game.js:5, 16`
- **Constat** : les deux lectures de `localStorage` sont deux des erreurs de `check-imports`. Et « Effacer la partie » ne règle rien pour Goofy : le noyau n'efface que les clés déclarées par `legacySave`, que Goofy ne déclare pas ; la clé `route-infinie-v17` reste donc dans le navigateur et `importV17` la relit au rechargement (`v17-import.js:6, 9-10` : il n'importe que si `progress` est absent, ce qui est le cas juste après l'effacement). L'argent, les achats et le Léviathan de la v17 reviennent, contre `DIRECTION.md:25` (« Effacer la partie réinitialise complètement le jeu »). Voir aussi N1.
- **Demande** : [`9-6-reprise-v17`](requests/9-6-reprise-v17.md) → mission 6 (Goofy)

### M7 · Goofy : la touche « Entrée » de l'écran d'accueil est illisible
- **Où** : `games/goofy/ui/style.css:47` · `games/goofy/index.html:43`
- **Constat** : le `<kbd>` hérite du `text-shadow` noir de `#playhint`.
- **Demande** : [`9-6-entree-illisible`](requests/9-6-entree-illisible.md) → mission 6 (Goofy)

### M8 · Arcade : le sous-titre « ROAD WORLD » est dédoublé
- **Où** : `games/arcade/screens/arcade.css:4, 5`
- **Constat** : le `<small>` rouge hérite du gros contour noir du logo.
- **Demande** : [`9-7-titre-illisible`](requests/9-7-titre-illisible.md) → mission 7 (Arcade)

## Design différent d'un jeu à l'autre

### D1 · Goofy : polices hors projet sur les canvas
- **Où** : `games/goofy/world/23-structures.js:60` · `games/goofy/police/66-police.js:72` · `games/goofy/bosses/61-entities.js:19`
- **Constat** : RI Num / RI Txt / Impact / Arial, Barlow Condensed, system-ui.
- **Demande** : [`9-6-polices-canvas`](requests/9-6-polices-canvas.md) → mission 6 (Goofy)

### D2 · Libre : garage hors du design commun
- **Où** : `games/libre/hud/index.js:62, 63, 69, 76`
- **Constat** : styles écrits en ligne, émoji 🔒 illisible, couleurs `#111` et `#555` en dur. (Le garage va servir aux améliorations de la voiture : `PLAN.md`.)
- **Demande** : [`9-5-garage-style`](requests/9-5-garage-style.md) → mission 5 (Libre, Agent 1)

## Incohérent avec le contrat ou les demandes

### C1 · Arcade : le bouton « Menu » du titre ne mène pas à la racine
- **Où** : `games/arcade/game.js:143` · `games/arcade/screens/index.js:22`
- **Constat** : il ouvre `../../menu/index.html` (la source) au lieu de la racine.
- **Demande** : [`9-7-bouton-menu`](requests/9-7-bouton-menu.md) → mission 7 (Arcade)

### C2 · Arcade : second WebGLRenderer et requestAnimationFrame
- **Où** : `games/arcade/garage/stage.js:10` · `games/arcade/garage/index.js:9, 10`
- **Constat** : contraire à `ARCHITECTURE.md:45` (un seul renderer, boucle du noyau).
- **Demande** : [`9-7-second-renderer`](requests/9-7-second-renderer.md) → mission 7 (Arcade)

### C3 · Arcade : actions aux noms non standard
- **Où** : `games/arcade/game.js:35`
- **Constat** : `hand` au lieu de `handbrake` ; `slot2` et `missions` s'affichent bruts dans l'écran Commandes.
- **Demande** : [`9-7-action-frein-a-main`](requests/9-7-action-frein-a-main.md) → mission 7 (Arcade)

### C5 · Goofy : requestAnimationFrame dans un effet
- **Où** : `games/goofy/fx/goofy-stuff.js:103`
- **Demande** : [`9-6-raf`](requests/9-6-raf.md) → mission 6 (Goofy)

### C6 · Goofy : le screamer est toujours là
- **Où** : `games/goofy/fx/goofy-stuff.js:36, 116` · `games/goofy/cheats.html:66` · `games/goofy/ui/style.css:62` · `docs/BACKLOG.md:61`
- **Constat** : Noé a demandé de le retirer (les effets de couleurs restent).
- **Demande** : [`9-6-screamer`](requests/9-6-screamer.md) → mission 6 (Goofy)

### C7 · Goofy : entrée discrète des réglages jamais branchée
- **Où** : `common/ui/index.js:36` · `games/goofy/index.html:45` · `docs/requests/6-2-bouton-discret.md:18`
- **Constat** : la réponse à la demande 6-2 dit que Goofy appelle `addHiddenEntry` ; aucun appel dans `games/`.
- **Demande** : [`9-6-entree-reglages`](requests/9-6-entree-reglages.md) → mission 6 (Goofy)

### C8 · Goofy : cheats.html importe un fichier interne du noyau
- **Où** : `games/goofy/cheats.html:64`
- **Constat** : `common/core/save.js` au lieu de `common/core/index.js` (qui exporte `createSave` depuis `common/core/index.js:7`). `check-imports` le signale.
- **Demande** : [`9-6-import-interne`](requests/9-6-import-interne.md) → mission 6 (Goofy)

### C10 · Goofy : paliers de performance, manifest.js et START_MONEY
- **Où** : `games/goofy/manifest.js:2` · `games/goofy/config.js:8`
- **Constat** : Goofy ne lit jamais `ctx.perf.tier` ; `manifest.js` est une liste de scripts (le nom est réservé aux ressources) ; `START_MONEY` n'est lu nulle part. Le testeur mesure 409 appels de rendu (budget 350 : `8-6-goofy-poids-rendu`).
- **Demande** : [`9-6-noyau-ignore`](requests/9-6-noyau-ignore.md) → mission 6 (Goofy)

### C12 · Monde commun : pas d'origine flottante
- **Où** : `common/world/index.js:60, 74` (aucun appel à `ctx.origin` ni à `world:rebase` dans `common/world/` ni `games/libre/`) · `docs/ARCHITECTURE.md:42`
- **Constat** : loin du départ, la précision des positions se dégrade. Le monde étant maintenant celui de Goofy aussi, le problème concernera les deux jeux.
- **Demande** : [`9-5-origine-flottante`](requests/9-5-origine-flottante.md) → mission 5 (Monde commun)

### C13 · Arcade : coordonnées absolues, sans origine flottante
- **Où** : `games/arcade/world/index.js:2`
- **Constat** : choix documenté (« le noyau ne reçoit jamais update() »), contraire à la règle commune.
- **Demande** : [`9-7-origine-flottante`](requests/9-7-origine-flottante.md) → mission 7 (Arcade)

### C14 · Libre : la pause n'est que sur Échap
- **Où** : `games/libre/game.js:75`
- **Constat** : les autres jeux proposent Échap et P ; ici P ouvre le mode photo.
- **Demande** : [`9-5-pause-p`](requests/9-5-pause-p.md) → mission 5 (Libre)

### N1 · Goofy reprend encore la partie de la v17, contre la décision du 6 décembre
- **Où** : `games/goofy/game.js:5, 16` · `games/goofy/save/v17-import.js:1-12` · `docs/DIRECTION.md:23`
- **Constat** : Noé a décidé que Goofy repart de zéro. Le code lit encore les clés `route-infinie-v17` et `gabriel-img`. À retirer (pas à porter sur `legacySave`) : cela règle M2.
- **Demande** : [`9-6-reprise-v17`](requests/9-6-reprise-v17.md) → mission 6 (Goofy)

### N2 · Monde commun : ressources déclarées dans le code, pas dans `manifest.js`
- **Où** : `common/world/models/index.js:8, 17-19` · `common/world/models/catalog.js:1, 3` · `docs/CONTRACT.md:96`
- **Constat** : le contrat réserve `manifest.js` à la liste des fichiers chargés par un module ; `common/world/` n'en a pas. Les commentaires parlent encore de « Libre ».
- **Demande** : [`9-5-monde-manifest`](requests/9-5-monde-manifest.md) → mission 5 (Monde commun)

### N3 · Monde commun : `AGENT.md` à compléter
- **Où** : `common/world/AGENT.md:3` · `common/world/index.js:19-24`
- **Constat** : « Propriétaire : agent 5 » (c'est l'Agent 1 ; Agent 5 est le relecteur) ; douze exports (`QUALITY, WARP, biomeAt, fbm, halfWidth, hash2, noise2, normalAt, rng, roadFeatures, settlementWeight, template`) ne sont cités que dans `CONTRACT.md` ; la demande `docs/requests/5-monde-commun.md` n'a toujours pas de réponse du chef.
- **Demande** : [`9-5-monde-doc`](requests/9-5-monde-doc.md) → mission 5 (Monde commun)

## En double

### DB1 · Goofy : véhicules, personnages et effets en double de common/
- **Où** : `games/goofy/player/40-player-car.js` · `games/goofy/player/42-damage.js:11` · `games/goofy/people/43-people.js` · `games/goofy/fx/51-particles.js`
- **Constat** : Goofy n'importe rien de `common/vehicles`, `people`, `fx`, `world`. C'est la vague B du plan (`PLAN.md`).
- **Demande** : [`9-6-doublons-communs`](requests/9-6-doublons-communs.md) → mission 6 (Goofy)

### DB2 · Arcade : deux doublons et un fichier mort
- **Où** : `games/arcade/gfx/models.js:1-4` (190 lignes, `buildModel` n'est appelé nulle part ; `precache.json:495`) · `games/arcade/gfx/people.js:6` et `games/arcade/people/ped.js:2`
- **Demande** : [`9-7-doublons-communs`](requests/9-7-doublons-communs.md) → mission 7 (Arcade)

### DB3 · Libre : anciens feux toujours présents
- **Où** : `games/libre/drive/lights.js:4` · `precache.json:570`
- **Constat** : plus aucun fichier ne l'importe.
- **Demande** : [`9-5-fichiers-morts`](requests/9-5-fichiers-morts.md) → mission 5 (Libre)

## Documentation et rangement

### T3 · common/vehicles : manifeste et doc périmés
- **Où** : `common/vehicles/manifest.js:1-4` · `common/vehicles/AGENT.md:87`
- **Constat** : ils disent les GLB absents (« n'étaient pas dans `inputs/` ») ; ils sont dans `assets/models/vehicles*/`. Le format `{glb, textures, audio}` n'est pas celui du contrat § 9. Aucun jeu ne charge ces modèles : le module construit ses 28 véhicules en code.
- **Demande** : [`9-4-manifeste-modeles`](requests/9-4-manifeste-modeles.md) → mission 4 (Véhicules, Agent 8)

### T10 · Documents du chef : deux restes
- **Où** : `docs/DIRECTION.md:22` · `docs/BACKLOG.md:3`
- **Constat** : `DIRECTION.md:22` annonce comme « prochaine étape » le portage des biomes de Goofy, fait depuis ; `BACKLOG.md` est daté du 2 décembre.
- **Demande** : [`9-chef-docs-perimes-7dec`](requests/9-chef-docs-perimes-7dec.md) → chef

### R1 · Remarque : `tools/smoke.py` fait 611 lignes
- **Où** : `tools/smoke.py` (règle de `AGENTS.md` : environ 600 lignes)
- **Constat** : à peine au-dessus ; à découper au prochain ajout. Pas de demande.

## Bilan
**27 points ouverts** (2 bloquants, 3 gênants, 2 de design, 14 d'incohérence, 3 doublons, 2 de documentation, 1 remarque) ; **15 points clos** depuis la revue précédente. Les défauts nouveaux de cette revue : R1 (`tools/smoke.py`) ; la dérive de `CONTRACT.md` sur la 1.2.0 est corrigée dans la livraison.
Ordre conseillé pour Noé : B2 (Goofy est le jeu à finir en premier), N1 + M2 (même chantier : retirer la reprise de la v17, ce qui rend aussi « Effacer la partie » efficace dans Goofy), B3, puis C12 **avant** que Goofy adopte le monde commun. Une passe navigateur du testeur sur `4012f4c` est à faire avant la suite.
