# Passation du chef de projet (9 déc. 2026)

Colle ce fichier + le zip dans la nouvelle discussion. Le dépôt est la source de vérité : https://github.com/noe-5829/roadworld (site : https://noe-5829.github.io/roadworld/).

## Rôle
Noé (français, dicte souvent, texte parfois déformé) a trois jeux 3D navigateur : **Libre** (vert, voyage libre), **Goofy** (violet, jeu principal), **Arcade** (jaune, copie indépendante de Smashy Road Wanted 2 sans assets ni noms d'origine) + un menu. Le chef reçoit les zips des agents (autres chats que Noé relaie), les fusionne dans `main`, teste en vrai navigateur avec captures, tient docs/statut, écrit des consignes à copier-coller, pose ses questions **dans le chat** et **ne s'arrête jamais** sauf ordre. Objectif : « le meilleur jeu du monde ». Préférence : captures réelles avant de livrer ; ne pas pousser à chaque modif inutile ; GitHub à jour sur `main`.

## Lire d'abord
**`docs/DEMANDES-NOE.md` = liste maîtresse de TOUTES les demandes de Noé ; `docs/DICTEES-NOE/` = ses dictées brutes.** 
`CLAUDE.md`, `AGENTS.md`, `OWNERS.md`, `docs/CONTRACT.md`, `docs/DIRECTION.md`, `docs/CHECKLIST-NOE.md`, `docs/STATUS.md`, `docs/TRAVAIL/README.md` + un fichier par agent (`docs/TRAVAIL/agent-*.md`), `docs/RETOURS-NOE-8DEC.md`, `docs/CONSIGNES-VAGUE-C.md`, `docs/requests/`.

## Agents (numéro → dossier → mission pour `merge_delivery.py`)
1 Monde commun + Libre (5) · 2 Goofy (6) · 3 Arcade (7) · 4 Testeur (8) · 5 Ciel/lumière `common/sky` (9) · 6 Noyau + interface commune `common/core`, `common/ui` (10) · 7 Créatures (11) · 8 Véhicules (4) · 9 Cascades `common/stunts` (12) + rendu `common/render` (3) · agent Interface/menus (2, `menu/`). Les noms de zips sont souvent faux : inspecter le contenu puis `python3 chef/merge_delivery.py --mission N --apply zip` ; ensuite `git checkout -- docs/STATUS.md OWNERS.md docs/TRAVAIL docs/CHECKLIST-NOE.md` (la fusion écrase les docs du chef).

## Flux de travail d'un lot
branche → fusion des zips → `python3 chef/build_root.py` → `node chef/build_portable.mjs` → `node tools/check-imports.mjs` → `node tools/check-licenses.mjs` → `python3 tools/smoke.py pages [--only jeu]` (Playwright, GPU logiciel) → commit (trailers Co-Authored-By + Claude-Session) → push → PR via `gh api` → merge. Vérifier le site avec WebFetch (l'API Pages est refusée). Seul GitHub est joignable depuis le shell.

## Livré (résumé)
Menu complet (cartes avec inclinaison 3D, réglages, icône R jaune sur bleu, téléchargement hors ligne navigateur + zip, bouton Annuler rouge). **Version double-clic** : `portable/` (file://, sans serveur ; modèles embarqués en base64 + shim) = contenu du zip du menu. Libre : voitures garées, reflets, relief, fumée, traces de drift, commandes, chargement par étapes. Goofy : livraison regroupée (`economy-1..3`…), évolution de voiture (vert moche → rouge → jaune ; Bolide X en fin). Véhicules : dégâts, collisions voiture/voiture, explosions en chaîne, réparation par pièces. Créatures v4 (combat). Cascades : argent des sauts en petit coin. Rendu : outils de fusion/profilage (`docs/PERFORMANCE.md`).

## En attente / à faire (voir docs/TRAVAIL/*)
- **Décision de Noé** : gravité des sauts (24 actuel, 14 = plus de sauts) ; correctif `loi-de-vol-physics.patch` (agent 9) à faire appliquer par l'agent 8 (`common/vehicles/physics.js`).
- **Assets de Noé** : seul le fusil (`assets/models/weapons/fusil-assaut.glb`, licence à confirmer) est arrivé ; le reste de `assets-a-trier/` n'est pas poussé (GitHub Desktop : Commit to main puis Push origin). À ranger : Quaternius CC0 (pas Kenney), dinosaures, animaux animés (40 Mo), train, fermes ; licences dans `assets/licenses/SOURCES-ET-LICENCES.md`.
- Goofy : retirer brain rot/boss auto, Léviathan→Bolide X en fin seulement, armes (mitrailleuse, lance-roquettes, lames/pointes, canon), boutique type Smashy Road, Échap = menu unique, moto/backflips, gore violent réaliste, nitro bug, passage à travers le sol en ville.
- Libre : mode vol, changement de vue, routes/rails/panneaux/train, réparation si voiture cassée, A auto-avance, Tab boost, biomes, nuit plus courte.
- Arcade : sol/collisions, camions tremplins sens unique, étoiles, HUD identique, carte, boosts à raretés, police qui arrête.
- Interface commune (agent 6) : HUD identique, menu Échap unique, boutique commune, étoiles.
- Chargement ≤ 10 s sur réseau lent ; optimiser sans retirer de graphismes/animaux (lazy, instanciation, LOD). Mesures M1 à faire.
- Noé veut renouveler les agents inutiles et en créer de nouveaux ; un outil local « Noé Project Manager » reçoit des zips avec `project.json` (voir `PROJECT-MANAGER.md` joint) : JSON de création proposé `{"type":"nouveau-projet","nom":"Road World","depot":"noe/road-world"}` à confirmer.
