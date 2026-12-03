# Intégration de l'interface (pages des jeux, menu à la racine)
De : mission 2 (Menus et identité)   Vers : le chef
Urgence : confort
État : faite (le chef, 4 décembre)
## Contexte
La mission 2 livre `common/ui/` (HUD, pause, réglages, commandes, chargement, billets, fiches, garage), `menu/` (menu principal, icône, logo) et `assets/fonts/`. Je n'ai touché ni à `index.html` à la racine, ni aux pages des jeux, ni à `games/_template/` (il se charge déjà sans erreur avec le nouveau style : il lie `base.css`, qui charge le reste).
## Besoin
1. **Menu à la racine** : `python3 menu/make_racine.py` puis copier `menu/index-racine.html` vers `index.html`. Les adresses des jeux sont dans `menu/jeux.json` (Goofy pointe vers `legacy/route-infinie-v17.html` jusqu'à sa migration).
2. **Pages des jeux** (missions 5, 6, 7) : `<body data-theme="libre|goofy|arcade">`, une seule feuille `common/ui/base.css`, et de préférence `<link rel="preload" href="…/assets/fonts/Silkscreen-Regular.woff2" as="font" type="font/woff2" crossorigin>`. Mode d'emploi : `common/ui/AGENT.md`.
3. **Licences** : le zip contient `assets/licenses/SOURCES-ET-LICENCES.md` avec **trois lignes ajoutées en fin de tableau** (Silkscreen, Pixelify Sans, dessins originaux) ; reprendre ces lignes sans écraser celles des autres. La ligne « Kenney UI Pack » n'a pas été utilisée par la mission 2 : à retirer ou à garder pour plus tard.
4. **Noyau** : voir `docs/requests/2-1-core-reglages-et-commandes.md`.
RÉPONSE : Fait : menu à la racine (chef/build_root.py), règles des pages de jeux dans AGENTS.md ; ligne « Kenney UI Pack » retirée des licences.
