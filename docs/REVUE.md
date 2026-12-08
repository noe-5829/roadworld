# Revue de cohérence — 7 décembre 2026 (lots 5 à 7)
Relecteur : Agent 5 (ancienne mission 9). Version examinée : `main`, commit `96cedc5` (fusion de la PR #44). Revue précédente fusionnée : commit `05e816e`. Elle répond à la consigne « Agent 5 » de `docs/CONSIGNES-VAGUE-C.md`. Les numéros de ligne valent pour `9260937` ; pour `docs/`, ils désignent la version d'avant les corrections de cette revue.
**Ce qui a changé depuis `05e816e`** : le code de Libre (lot 6, Agent 1 : train décor, créatures, cascades, boutique), `common/world` (`surface`), l'écran-titre `size: 'large'` (lot 8, `common/ui/title.js`), la version de l'API (1.3.0), les résultats du testeur et les documents du chef. **Goofy et Arcade n'ont pas bougé** (les agents 2 et 3 n'ont pas livré) : tout ce qui les concerne est identique à la revue précédente.

## Les règles, jeu par jeu
| Règle | Libre | Goofy | Arcade |
|---|---|---|---|
| Aucun son | oui | oui | oui |
| Aucun CDN ni fichier distant | oui | oui | oui |
| Aucune triche (permise dans Goofy) | oui (la boutique se paie avec l'argent gagné) | sans objet | oui |
| Z Q S D + flèches | oui (`game.js:72`, à pied aussi) | oui, mais non déclarées dans `bindings` (C15) | oui (`game.js:36`) |
| Licence MIT (dépôt) | oui | oui | oui |
| Une sauvegarde par jeu via `ctx.save` | oui (7 clés : `color eggs hour money pos upgrades vehicle`) | oui | oui |
| Licences à jour | oui | oui | oui |
| Jouable hors connexion | oui (627 fichiers, version d'empreinte à jour) | idem | idem |

## Comment c'est vérifié
- Dépôt cloné à jour. Relus : `docs/STATUS.md`, `docs/CONTRACT-CHANGELOG.md`, `games/libre/LIVRAISON.md`, `tools/results/notes.md`, les 21 demandes ouvertes, et les différences de code et de documents depuis `05e816e`.
- `node tools/check-imports.mjs` : **OK**. `node tools/check-licenses.mjs` : **OK (374 fichiers)**. `API_VERSION` : **1.3.0** (`common/core/api-version.js:5`).
- `grep` sur le son, les adresses distantes, le stockage, les touches, la triche, `requestAnimationFrame`, `WebGLRenderer`, `ctx.origin`, `pagehide` pour tout le dépôt. Aucun fichier de plus de 600 lignes dans `common/`, `games/`, `menu/` ; `tools/smoke.py` en a 623 (R1).
- Graphe des imports de tous les fichiers JS (210 fichiers, depuis les `game.js`, `manifest.js`, modules `common/*/index.js`, pages HTML et la liste de scripts de Goofy) : **3 fichiers jamais atteints** (DB2, DB3).
- `python3 chef/build_root.py` sur une copie : `precache.json` ressort **identique** (627 fichiers, version `567a86233e7d`). La version périmée trouvée sur `9260937` (`api-version.js` modifié après la reconstruction) a été corrigée par le lot 8.
- **Navigateur** : pas de lancement de mon côté (Chromium absent). Le rapport détaillé du testeur (`tools/results/notes.md`) date de `05e816e` : zéro erreur sur 11 pages, chargement sous 3,4 s, hors connexion complet, budgets de rendu tenus. Ses mesures plus récentes (`tools/results/pages-*.json`, 7 décembre 18 h 56, après les lots 6 et 8) donnent **zéro erreur sur les 11 pages** ; Libre est prêt en 1,6 s avec 59 à 64 appels de rendu et 78 000 triangles. C'est un chargement de 6 s sans jouer : **aucune séance de jeu ne couvre Libre avec animaux, cascades et boutique** ; son auteur écrit lui-même n'avoir pas testé un vrai saut de rampe ni les animaux de près (`games/libre/LIVRAISON.md`).

## Les cinq sujets à relire
**1. Créatures dans Libre : conforme.** `games/libre/wildlife/index.js:1, 69` importe `common/creatures/index.js` (seul fichier public), crée des animaux `lowpoly` choisis par biome ; jamais de monstre ni d'araignée (voulu : `DIRECTION.md`). Pas de son, pas de réseau. Coût : le testeur a mesuré 59 à 64 appels de rendu au démarrage de Libre (budget 350), sans compter les animaux de près.
**2. Cascades : conformes au contrat, non vues en jeu.** `games/libre/drive/car.js:6, 52-55` crée le tracker (préréglage `libre`, `events: ctx.events`), l'aide en l'air et l'affichage ; l'argent passe par l'événement `money` (`car.js:55`) et l'ancien calcul `earn` a disparu. Les événements décrits au § 10 quinquies sont bien émis (`common/stunts/tracker.js:32-35`, préfixe `stunts:`). Aucune touche nouvelle : l'aide en l'air lit les commandes standard.
**3. Contrat 1.3.0 : cohérent après correction.** `api-version.js:5`, `CONTRACT-CHANGELOG.md:17-19` et `CONTRACT.md` disent la même version. Deux retards corrigés ici : le § 10 quinquies annonçait encore « API_VERSION à décider » et « aucun jeu ne les branche », et `world.surface()` (ajouté au monde commun pour Libre) manquait au § 10 ter.
**4. Fichiers morts : rien n'a été supprimé.** Trois fichiers ne sont importés nulle part et sont copiés hors connexion : `games/libre/drive/lights.js` (32 lignes), `games/arcade/gfx/models.js` (190 lignes), `games/arcade/world/city.js` (61 lignes ; nouveau dans cette revue). Goofy n'en a aucun. `STATUS.md:46` annonce un nettoyage « Goofy/Arcade » : il vise donc des fichiers que Goofy n'a pas, et oublie celui de Libre.
**5. Effacement complet de la partie : conforme.** `common/core/save.js:123-132` : `clear()` supprime la sauvegarde, sa copie de secours, les anciennes clés déclarées, vide l'état en mémoire (donc rien n'est réécrit à la fermeture de page) et marque la reprise comme faite ; `common/ui/settings.js:67` appelle `clear()` puis `location.reload()` ; Goofy a sa confirmation propre (`games/goofy/ui/81-menu.js:54-58`). Les 7 clés de Libre passent toutes par `ctx.save` (`game.js:47, 56, 64, 224`, `eggs/index.js:112`) et aucun jeu n'écrit à `pagehide`. Les réglages ne sont pas effacés (voulu). Risque théorique, non reproduit : Libre écrit `pos` toutes les 4 s (`game.js:224`) ; une écriture tombant dans la fraction de seconde entre `clear()` et le rechargement la rétablirait.

## Les 21 demandes ouvertes, triées
| Demande | Pour | Verdict | Preuve |
|---|---|---|---|
| `2-1-core-reglages-et-commandes` | mission 1 | **close** | `createSettings` exporté (`common/core/index.js:6`), `fpsCap` (`common/core/settings.js:13`, `boot.js:136`), `ctx.input.describe()` (`common/core/input.js:117`) |
| `chef-6-cheats-createsave` | mission 6 | **close** | `games/goofy/cheats.html` redirige vers Goofy, `games/goofy/save/v17-import.js` supprimé, `check-imports` OK |
| `4-jeux-integration-vehicules` | chef | **à clore par le chef** | recette appliquée par Libre et Arcade (Goofy : vague B) ; corriger d'abord le point 7 « Sons » (`:16`), qui invite à brancher `ctx.audio` alors que le projet n'a aucun son (N6) |
| `10-libre-design` | mission 5 | ouverte, réduite | l'émoji 🔒 et le « $ 0 » sont partis ; restent les styles en ligne du garage et de la boutique (`games/libre/hud/index.js:63, 66, 78, 90, 104`), du journal (`eggs/index.js:123, 126, 132`) et le bandeau de touches (`game.js:20`) |
| `10-goofy-design` | mission 6 | ouverte | Goofy inchangé (accueil, boutique, onglets, touche H) |
| `10-arcade-design` | mission 7 | ouverte | Arcade inchangé (bouton vert, sous-titre dédoublé) |
| `8-7-arcade-hub-petite-fenetre` | mission 7 | ouverte | Arcade inchangé ; 45 px coupés à 800×450 |
| `9-4-manifeste-modeles` | mission 4 | ouverte | `common/vehicles/manifest.js:2`, `AGENT.md:87` inchangés |
| `9-5-fichiers-morts` | mission 5 | ouverte | `games/libre/drive/lights.js` toujours là |
| `9-5-garage-style` | mission 5 | ouverte | mêmes styles en ligne, plus la boutique (D2) |
| `9-5-monde-doc` | mission 5 | ouverte, réduite | seul reste `common/world/AGENT.md:3` (« agent 5 ») ; le chef a validé l'API (`5-monde-commun.md:54`) |
| `9-5-origine-flottante` | mission 5 | ouverte | aucun `ctx.origin` dans `common/world/` |
| `9-5-pause-p` | mission 5 | ouverte | `games/libre/game.js:74` (Échap seul) |
| `9-6-doublons-communs` | mission 6 | ouverte | Goofy inchangé |
| `9-6-noyau-ignore` | mission 6 | ouverte | idem |
| `9-6-polices-canvas` | mission 6 | ouverte | `games/goofy/world/23-structures.js:60, 77` |
| `9-6-touches-zqsd` | mission 6 | ouverte | `games/goofy/game.js:13` |
| `9-7-doublons-communs` | mission 7 | ouverte, élargie | s'ajoute `games/arcade/world/city.js` (mort) |
| `9-7-origine-flottante` | mission 7 | ouverte | `games/arcade/world/index.js:2` |
| `9-7-second-renderer` | mission 7 | ouverte | `games/arcade/garage/stage.js:29` |
| `9-7-titre-illisible` | mission 7 | ouverte | `games/arcade/screens/arcade.css:4, 5` |
Deux demandes de l'Agent 1 n'ont pas de ligne « État » : `5-9-argent-et-sauts` est **close** en fait (sa propre réponse dit « fait », et `earn` a bien disparu de Libre) ; `5-chef-vitesse-voiture` est **ouverte** : `common/vehicles` n'a pas de préréglage `explore` et Libre règle toujours `veh.P` à la main (`games/libre/drive/car.js:42`). **Bilan : 2 closes, 1 à clore, 18 ouvertes.**

## Les trois documents sont-ils d'accord ? (`CONTRACT.md`, `ARCHITECTURE.md`, `DIRECTION.md`)
| Point | Constat | Suite |
|---|---|---|
| Version et modules | 1.3.0 partout ; `ARCHITECTURE.md:24` et `CONTRACT.md:150-151` disaient les cascades non branchées | **corrigé** |
| `world.surface()` | dans le journal (`CONTRACT-CHANGELOG.md:19`) et dans le code (`common/world/index.js`), absent du contrat | **corrigé** (§ 10 ter) |
| Train de Libre | `DIRECTION.md:21, 23` (« train oui ») et `:52` (« décor uniquement ») ; le code est un décor (`games/libre/trains/index.js`) | cohérent |
| Reprise de la v17, monde de départ, chargement en 10 s, touche d'interaction, thème | d'accord entre eux et avec le code | cohérent |
| Origine flottante | exigée par `ARCHITECTURE.md:42` et `CONTRACT.md:153` ; non appliquée par le monde commun ni Arcade | code : C12, C13 |
| État du projet | `STATUS.md:6, 14, 15, 18-21, 23` : le tableau des missions date du 6 décembre (demandes du noyau et ligature « fi » encore listées comme défauts, « Goofy à corriger : Z Q S D », « Arcade v2… reste : vérifier la progression », « 41 points ouverts », « premier train… pas encore montable », « hors connexion vérifié le 5 décembre ») ; les sections datées en bas, elles, sont à jour | T10 |

## Cassé — gênant

### M8 · Arcade : le sous-titre « ROAD WORLD » est dédoublé
- **Où** : `games/arcade/screens/arcade.css:4, 5`
- **Demande** : [`9-7-titre-illisible`](requests/9-7-titre-illisible.md) → mission 7 (Arcade, Agent 3)

## Design différent d'un jeu à l'autre

### D1 · Goofy : une police hors projet sur un canvas
- **Où** : `games/goofy/world/23-structures.js:60, 77`
- **Demande** : [`9-6-polices-canvas`](requests/9-6-polices-canvas.md) → mission 6 (Goofy, Agent 2)

### D2 · Libre : garage, boutique et journal hors du design commun
- **Où** : `games/libre/hud/index.js:63, 66, 78, 90, 104` · `games/libre/eggs/index.js:123, 126, 132` · `games/libre/game.js:20`
- **Constat** : styles écrits en ligne (la boutique du lot 6 en ajoute), couleurs en dur (`#111`, `#5fc58a`, `#777`), bandeau de touches long qui défile en bas. `ui.garage.show` et les composants communs existent (`CONTRACT.md:68`).
- **Demande** : [`9-5-garage-style`](requests/9-5-garage-style.md) → mission 5 (Libre, Agent 1) ; voir aussi `10-libre-design`

## Incohérent avec le contrat ou les demandes

### C2 · Arcade : second WebGLRenderer dans le garage
- **Où** : `games/arcade/garage/stage.js:29` (contraire à `ARCHITECTURE.md:45`)
- **Demande** : [`9-7-second-renderer`](requests/9-7-second-renderer.md) → mission 7

### C10 · Goofy : paliers de performance et manifest.js
- **Où** : `games/goofy/manifest.js:2` · aucune lecture de `ctx.perf` dans `games/goofy/`
- **Demande** : [`9-6-noyau-ignore`](requests/9-6-noyau-ignore.md) → mission 6

### C12 · Monde commun : pas d'origine flottante
- **Où** : `common/world/index.js` (aucun appel à `ctx.origin` ni `world:rebase`) · `docs/ARCHITECTURE.md:42`
- **Constat** : Goofy a la sienne (`games/goofy/player/vehicle.js:203`), les cascades suivent `world:rebase` (`common/stunts/tracker.js:238`) ; il manque le monde, qui sert maintenant à Libre et servira à Goofy.
- **Demande** : [`9-5-origine-flottante`](requests/9-5-origine-flottante.md) → mission 5

### C13 · Arcade : coordonnées absolues, sans origine flottante
- **Où** : `games/arcade/world/index.js:2`
- **Demande** : [`9-7-origine-flottante`](requests/9-7-origine-flottante.md) → mission 7

### C14 · Libre : la pause n'est que sur Échap
- **Où** : `games/libre/game.js:74` (P ouvre le mode photo)
- **Demande** : [`9-5-pause-p`](requests/9-5-pause-p.md) → mission 5

### C15 · Goofy : touches de conduite non déclarées dans `bindings`
- **Où** : `games/goofy/game.js:13` · `games/goofy/player/30-state.js:80-85`
- **Constat** : pas de manette, pas de réassignation, écran Commandes vide pour la conduite (`CONTRACT.md:46`). Le testeur le note aussi.
- **Demande** : [`9-6-touches-zqsd`](requests/9-6-touches-zqsd.md) → mission 6

### N3 · Monde commun : en-tête de `AGENT.md`
- **Où** : `common/world/AGENT.md:3`
- **Constat** : « Propriétaire : agent 5 » ; c'est l'Agent 1 (mission 5). Le reste est réglé : le chef a validé l'API (`docs/requests/5-monde-commun.md:54`).
- **Demande** : [`9-5-monde-doc`](requests/9-5-monde-doc.md) → mission 5

## En double

### DB1 · Goofy : personnages et monde en double de common/
- **Où** : `games/goofy/people/43-people.js` · `games/goofy/world/`
- **Demande** : [`9-6-doublons-communs`](requests/9-6-doublons-communs.md) → mission 6

### DB2 · Arcade : deux fichiers morts et des doublons de personnages
- **Où** : `games/arcade/gfx/models.js` (190 lignes, `buildModel` jamais appelé) · `games/arcade/world/city.js` (61 lignes, jamais importé) · `games/arcade/gfx/people.js` et `games/arcade/people/ped.js` (géométrie des personnages à côté de `createPerson`)
- **Demande** : [`9-7-doublons-communs`](requests/9-7-doublons-communs.md) → mission 7

### DB3 · Libre : anciens feux toujours présents
- **Où** : `games/libre/drive/lights.js` (32 lignes, jamais importé ; les phares passent par `veh.setHeadlights`, `drive/car.js:77`)
- **Demande** : [`9-5-fichiers-morts`](requests/9-5-fichiers-morts.md) → mission 5

## Documentation et rangement

### T3 · common/vehicles : manifeste et doc périmés
- **Où** : `common/vehicles/manifest.js:2` · `common/vehicles/AGENT.md:87`
- **Demande** : [`9-4-manifeste-modeles`](requests/9-4-manifeste-modeles.md) → mission 4 (Véhicules, Agent 8)

### T10 · STATUS.md : tableau des missions du 6 décembre
- **Où** : `docs/STATUS.md:6, 14, 15, 18, 19, 20, 21, 23`
- **Constat** : voir le tableau des trois documents. Les trois autres restes de la revue précédente (`DIRECTION.md:22`, `BACKLOG.md:3`, version du contrat) sont réglés.
- **Demande** : [`9-chef-status-precache`](requests/9-chef-status-precache.md) → chef

### N6 · Recette d'intégration : elle invite à brancher le son
- **Où** : `docs/requests/4-jeux-integration-vehicules.md:16`
- **Constat** : « Brancher `ctx.audio` sur `vehicle:crash`… » ; le projet n'a aucun son (`STATUS.md`, règles du projet) et `ctx.audio` est muet. Un agent qui suit la recette ajouterait du code inutile, voire de vrais sons.
- **Demande** : [`9-chef-status-precache`](requests/9-chef-status-precache.md) → chef (mission 4 propriétaire de la recette)

### R1 · Remarque : `tools/smoke.py` fait 623 lignes
- **Où** : `tools/smoke.py` (règle de `AGENTS.md` : environ 600 lignes ; 611 à la revue précédente)
- **Constat** : à découper au prochain ajout. Pas de demande.

## Bilan
**17 points ouverts** (0 bloquant, 1 gênant, 2 de design, 7 d'incohérence, 3 doublons, 3 de documentation, 1 remarque) ; aucun des 16 points de la revue précédente n'est clos (Goofy et Arcade n'ont pas bougé ; `T10` est réduit de quatre restes à un) ; 1 nouveau (N6) ; le défaut de précache trouvé en cours de route (N5) est réglé. **Demandes : 2 closes, 1 à clore, 18 ouvertes** (tableau plus haut).
Dans l'ordre : C12 puis D2 (avant que Goofy n'adopte le monde et qu'on étende la boutique), une séance de jeu du testeur sur Libre (la vague C la prévoit), puis la livraison des agents 2 et 3. Revue à refaire à ce moment.
